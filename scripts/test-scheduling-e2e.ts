import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getAdminDb } from "../src/lib/firebase/admin";
import { nowIso } from "../src/lib/firebase/firestore";
import {
  clinicSubcollection,
  computeLiveAvailability,
  createAtomicBooking,
  ensureClinicSchedulingSeeded,
  getAppointmentDetailsForActor,
  getLiveQueueBoard,
  listNotificationsForActor,
  markNotificationReadForActor,
  rescheduleAppointment,
  transitionAppointmentStatus,
} from "../src/lib/repositories/scheduling";
import {
  addDaysToYmd,
  formatDateInTz,
  getDayOfWeekFromYmd,
} from "../src/lib/scheduling/timezone";
import type { SchedulingActor, WaitlistEntry } from "../src/types/scheduling";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function cleanupTestClinic(clinicId: string) {
  const db = getAdminDb();
  const root = db.collection("clinics").doc(clinicId);
  const subs = await root.listCollections();
  for (const col of subs) {
    const docs = await col.listDocuments();
    for (const d of docs) {
      const nested = await d.listCollections();
      for (const ncol of nested) {
        const ndocs = await ncol.listDocuments();
        for (const nd of ndocs) await nd.delete();
      }
      await d.delete();
    }
  }
  await root.delete();

  const auditSnap = await db
    .collection("auditLogs")
    .where("clinicId", "==", clinicId)
    .get();
  for (const doc of auditSnap.docs) {
    await doc.ref.delete();
  }
}

async function run() {
  loadEnvLocal();
  const testClinicId = `clinic_e2e_sched_${Date.now()}`;
  console.log(`Running live Firestore scheduling E2E against ${testClinicId}...`);

  try {
    await ensureClinicSchedulingSeeded(testClinicId);

    // Pick next non-Sunday working day (+3/+4 days) in Asia/Kolkata
    let targetYmd = addDaysToYmd(formatDateInTz(new Date(), "Asia/Kolkata"), 3);
    if (getDayOfWeekFromYmd(targetYmd) === 0) {
      targetYmd = addDaysToYmd(targetYmd, 1);
    }

    const avail = await computeLiveAvailability({
      clinicId: testClinicId,
      branchId: "branch_indiranagar",
      doctorId: "doc_meera",
      appointmentTypeId: "type_first_consult",
      dateYmd: targetYmd,
      days: 1,
    });
    const openSlots = avail.days[0].slots.filter((s) => s.available);
    assert.ok(openSlots.length >= 7, "Expected at least 7 open slots on working day");

    const slotA = openSlots[0];
    const slotB = openSlots[2];
    const slotOverlapSource = openSlots[4];
    const slotD = openSlots[6];

    const patientActorA: SchedulingActor = {
      uid: "e2e_pat_a",
      role: "patient",
      clinicId: testClinicId,
      displayName: "E2E Patient A",
      email: "e2ea@example.com",
    };
    const patientActorB: SchedulingActor = {
      uid: "e2e_pat_b",
      role: "patient",
      clinicId: testClinicId,
      displayName: "E2E Patient B",
      email: "e2eb@example.com",
    };
    const receptionist: SchedulingActor = {
      uid: "e2e_recep",
      role: "receptionist",
      clinicId: testClinicId,
      displayName: "E2E Receptionist",
      email: "recep@example.com",
    };
    const doctor: SchedulingActor = {
      uid: "e2e_doc",
      role: "dermatologist",
      clinicId: testClinicId,
      displayName: "Dr. Meera Patil",
      email: "doc@example.com",
      doctorId: "doc_meera",
    };

    // 1. Concurrency test: simultaneous atomic bookings on slotA
    const ts = Date.now();
    const [r1, r2] = await Promise.allSettled([
      createAtomicBooking(
        {
          clinicId: testClinicId,
          branchId: "branch_indiranagar",
          doctorId: "doc_meera",
          appointmentTypeId: "type_first_consult",
          startAtUtc: slotA.startAtUtc,
          consultationMode: "In-clinic",
          isWalkIn: false,
          overrideConflict: false,
          idempotencyKey: `idem_a_${ts}`,
          fullName: "E2E Concurrent One",
          mobile: "+919800000001",
          communicationConsent: true,
          policyAccepted: true,
        },
        patientActorA
      ),
      createAtomicBooking(
        {
          clinicId: testClinicId,
          branchId: "branch_indiranagar",
          doctorId: "doc_meera",
          appointmentTypeId: "type_first_consult",
          startAtUtc: slotA.startAtUtc,
          consultationMode: "In-clinic",
          isWalkIn: false,
          overrideConflict: false,
          idempotencyKey: `idem_b_${ts}`,
          fullName: "E2E Concurrent Two",
          mobile: "+919800000002",
          communicationConsent: false,
          policyAccepted: true,
        },
        patientActorB
      ),
    ]);

    const fulfilled = [r1, r2].filter((r) => r.status === "fulfilled");
    const rejected = [r1, r2].filter((r) => r.status === "rejected");
    console.log("Rejected reasons:", rejected.map((r) => (r as PromiseRejectedResult).reason));
    assert.equal(fulfilled.length, 1, "Exactly 1 concurrent booking must win");
    assert.equal(rejected.length, 1, "Exactly 1 concurrent booking must be rejected");
    console.log("PASS 1/5: Atomic concurrent double-booking prevention verified.");

    const winningBooking = (
      fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof createAtomicBooking>>>
    ).value;

    // 2. Idempotency replay check + Walk-in creation
    const idemKey = `idem_replay_${Date.now()}`;
    const first = await createAtomicBooking(
      {
        clinicId: testClinicId,
        branchId: "branch_indiranagar",
        doctorId: "doc_meera",
        appointmentTypeId: "type_skin_treatment",
        startAtUtc: slotOverlapSource.startAtUtc,
        consultationMode: "In-clinic",
        isWalkIn: true,
        overrideConflict: false,
        idempotencyKey: idemKey,
        fullName: "E2E Procedure Patient",
        mobile: "+919800000003",
        communicationConsent: true,
        policyAccepted: true,
      },
      receptionist
    );
    const replay = await createAtomicBooking(
      {
        clinicId: testClinicId,
        branchId: "branch_indiranagar",
        doctorId: "doc_meera",
        appointmentTypeId: "type_skin_treatment",
        startAtUtc: slotOverlapSource.startAtUtc,
        consultationMode: "In-clinic",
        isWalkIn: true,
        overrideConflict: false,
        idempotencyKey: idemKey,
        fullName: "E2E Procedure Patient",
        mobile: "+919800000003",
        communicationConsent: true,
        policyAccepted: true,
      },
      receptionist
    );
    assert.equal(first.deduplicated, false);
    assert.equal(replay.deduplicated, true);
    assert.equal(replay.appointment.id, first.appointment.id);
    console.log("PASS 2/5: Idempotency replay verified.");

    // 3. Cancel winningBooking + verify waitlist notification & lock release
    const waitRef = clinicSubcollection(testClinicId, "waitlist").doc();
    const waitEntry: WaitlistEntry = {
      id: waitRef.id,
      clinicId: testClinicId,
      branchId: "branch_indiranagar",
      doctorId: "doc_meera",
      appointmentTypeId: "type_first_consult",
      preferredDate: targetYmd,
      patientId: "pat_wait_1",
      patientName: "Waitlist Patient",
      patientMobile: "+919800000009",
      status: "waiting",
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    await waitRef.set(waitEntry);

    const cancelled = await transitionAppointmentStatus(receptionist, {
      appointmentId: winningBooking.appointment.id,
      nextStatus: "Cancelled",
      reason: "E2E cancel release test",
    });
    assert.equal(cancelled.status, "Cancelled");

    const afterCancelAvail = await computeLiveAvailability({
      clinicId: testClinicId,
      branchId: "branch_indiranagar",
      doctorId: "doc_meera",
      appointmentTypeId: "type_first_consult",
      dateYmd: targetYmd,
      days: 1,
    });
    const reOpened = afterCancelAvail.days[0].slots.find((s) => s.startAtUtc === slotA.startAtUtc);
    assert.equal(reOpened?.available, true, "Cancelled appointment must release slot lock");

    const updatedWaitSnap = await waitRef.get();
    assert.equal(updatedWaitSnap.data()?.status, "notified_slot_open");
    console.log("PASS 3/5: Cancellation lock release & waitlist notification verified.");

    // 4. Atomic reschedule swap (slotOverlapSource -> slotB) + clinical lifecycle
    // Note: first was created as isWalkIn=true so its status is already 'Checked In'
    const rescheduled = await rescheduleAppointment(receptionist, {
      appointmentId: first.appointment.id,
      newStartAtUtc: slotB.startAtUtc,
      reason: "Move earlier",
    });
    assert.equal(rescheduled.startAt, slotB.startAtUtc);
    assert.equal(rescheduled.rescheduleCount, 1);
    assert.equal(rescheduled.status, "Checked In");

    const queue = await getLiveQueueBoard(receptionist, targetYmd, "branch_indiranagar");
    assert.ok(queue.summary.checkedInCount >= 1);

    await transitionAppointmentStatus(doctor, {
      appointmentId: first.appointment.id,
      nextStatus: "In Consultation",
    });
    const completed = await transitionAppointmentStatus(doctor, {
      appointmentId: first.appointment.id,
      nextStatus: "Completed",
      reason: "E2E consultation finished",
    });
    assert.equal(completed.status, "Completed");

    // Also test full online lifecycle on clean slotD: Pending -> Confirmed -> Checked In -> In Consultation -> Completed
    const onlineApt = await createAtomicBooking(
      {
        clinicId: testClinicId,
        branchId: "branch_indiranagar",
        doctorId: "doc_meera",
        appointmentTypeId: "type_first_consult",
        startAtUtc: slotD.startAtUtc,
        consultationMode: "In-clinic",
        isWalkIn: false,
        overrideConflict: false,
        idempotencyKey: `idem_online_full_${Date.now()}`,
        fullName: "E2E Full Lifecycle Patient",
        mobile: "+919800000004",
        communicationConsent: true,
        policyAccepted: true,
      },
      patientActorA
    );
    assert.equal(onlineApt.appointment.status, "Pending");
    await transitionAppointmentStatus(receptionist, {
      appointmentId: onlineApt.appointment.id,
      nextStatus: "Confirmed",
    });
    await transitionAppointmentStatus(receptionist, {
      appointmentId: onlineApt.appointment.id,
      nextStatus: "Checked In",
    });
    await transitionAppointmentStatus(doctor, {
      appointmentId: onlineApt.appointment.id,
      nextStatus: "In Consultation",
    });
    const onlineDone = await transitionAppointmentStatus(doctor, {
      appointmentId: onlineApt.appointment.id,
      nextStatus: "Completed",
    });
    assert.equal(onlineDone.status, "Completed");

    const fullDetail = await getAppointmentDetailsForActor(
      doctor,
      onlineApt.appointment.id
    );
    assert.ok(fullDetail.history.length >= 5);
    console.log("PASS 4/5: Atomic reschedule + complete clinical lifecycle verified.");

    // 5. Verify honest reminder status persisted
    const remSnap = await clinicSubcollection(testClinicId, "reminderJobs").get();
    assert.ok(remSnap.size > 0);
    const statuses = remSnap.docs.map((d) => d.data().status);
    assert.ok(
      statuses.every(
        (s) =>
          s === "queued_pending_provider" ||
          s === "blocked_no_consent" ||
          s === "cancelled" ||
          s === "scheduled"
      )
    );
    console.log("PASS 5/6: Consent-aware honest reminder jobs verified.");

    // 6. Verify real-time doctor & patient notifications synchronization
    const docNotifs = await listNotificationsForActor(doctor);
    assert.ok(
      docNotifs.some((n) => n.eventType === "booked"),
      "Doctor must receive booking notification"
    );
    await markNotificationReadForActor(doctor, docNotifs[0]?.id);
    const afterDocRead = await listNotificationsForActor(doctor);
    assert.equal(afterDocRead.find((n) => n.id === docNotifs[0]?.id)?.read, true);

    const patNotifs = await listNotificationsForActor({
      ...patientActorA,
      patientId: onlineApt.patient.id,
    });
    assert.ok(
      patNotifs.some((n) => n.eventType === "confirmed") &&
        patNotifs.some((n) => n.eventType === "completed"),
      "Patient must receive confirmation and completion notifications"
    );
    console.log("PASS 6/6: Doctor & Patient in-app notifications synchronized.");
    console.log("ALL LIVE FIRESTORE SCHEDULING E2E CHECKS PASSED.");
  } finally {
    await cleanupTestClinic(testClinicId);
    console.log(`Cleaned up test clinic ${testClinicId}.`);
  }
}

run().catch((err) => {
  console.error("E2E TEST FAILED:", err);
  process.exit(1);
});
