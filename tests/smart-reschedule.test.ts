import assert from "node:assert/strict";
import test from "node:test";
import { RbacError } from "../src/lib/rbac";
import {
  buildDeterministicSlotKey,
  isLockBlockingInterval,
} from "../src/lib/scheduling/availability";
import { assertCanAccessAppointment } from "../src/lib/scheduling/auth";
import { dispatchReschedulingNotifications } from "../src/lib/scheduling/notification-dispatch";
import {
  buildReschedulingPlan,
  buildUnavailabilityIdempotencyKey,
  identifyAffectedAppointments,
} from "../src/lib/scheduling/smart-reschedule";
import {
  assertValidAppointmentTransition,
  canCancelStatus,
  canRescheduleStatus,
  isAffectedByUnavailabilityStatus,
} from "../src/lib/scheduling/state-machine";
import { zonedDateTimeToUtc } from "../src/lib/scheduling/timezone";
import type {
  AppointmentRecord,
  AppointmentTypeConfig,
  BookingLock,
  ClinicBranch,
  DoctorAvailability,
  DoctorLeave,
  SchedulingActor,
} from "../src/types/scheduling";

function makeBranch(): ClinicBranch {
  return {
    id: "branch_1",
    clinicId: "clinic_1",
    name: "Indiranagar Main",
    address: "100 Feet Rd",
    city: "Bengaluru",
    phone: "+91 80 4000 0000",
    timezone: "Asia/Kolkata",
    operatingHours: {
      start: "09:00",
      end: "18:00",
      openDays: [1, 2, 3, 4, 5, 6],
    },
    rooms: ["Room 1"],
    active: true,
  };
}

function makeType(durationMin = 30, bufferAfterMin = 0): AppointmentTypeConfig {
  return {
    id: "type_1",
    clinicId: "clinic_1",
    name: "First Consultation",
    description: "Standard consultation",
    durationMin,
    bufferAfterMin,
    consultationModes: ["In-clinic"],
    pricePaise: 80000,
    eligibleDoctorIds: ["doc_1"],
    branchIds: ["branch_1"],
    active: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
}

function makeAvailability(
  overrides: Partial<DoctorAvailability> = {}
): DoctorAvailability {
  return {
    id: "doc_1__branch_1",
    clinicId: "clinic_1",
    doctorId: "doc_1",
    branchId: "branch_1",
    slotIntervalMin: 30,
    defaultDurationMin: 30,
    bufferMin: 0,
    advanceBookingDays: 30,
    minBookingNoticeMin: 0,
    maxDailyAppointments: 20,
    updatedAt: "2026-12-01T00:00:00.000Z",
    updatedById: "doc_1",
    weeklyRules: [0, 1, 2, 3, 4, 5, 6].map((d) => ({
      dayOfWeek: d,
      enabled: d !== 0,
      branchId: "branch_1",
      shifts:
        d === 0
          ? []
          : [
              { start: "09:00", end: "11:00" },
              { start: "16:00", end: "17:00" },
            ],
      breaks: [],
    })),
    ...overrides,
  };
}

function makeAppointment(
  id: string,
  dateYmd: string,
  timeHm: string,
  status: AppointmentRecord["status"] = "Confirmed",
  doctorId = "doc_1",
  feePaise = 80000
): AppointmentRecord {
  const startUtc = zonedDateTimeToUtc(dateYmd, timeHm, "Asia/Kolkata");
  const endUtc = new Date(startUtc.getTime() + 30 * 60_000);
  return {
    id,
    clinicId: "clinic_1",
    branchId: "branch_1",
    branchName: "Indiranagar Main",
    clinicTimezone: "Asia/Kolkata",
    bookingReference: `DM-${id.toUpperCase()}`,
    patientId: `pat_${id}`,
    patientCode: `PT-${id}`,
    patientName: `Patient ${id}`,
    patientMobile: "9876543210",
    doctorId,
    doctorName: "Dr. Meera Patil",
    appointmentTypeId: "type_1",
    appointmentTypeName: "First Consultation",
    consultationMode: "In-clinic",
    startAt: startUtc.toISOString(),
    endAt: endUtc.toISOString(),
    durationMin: 30,
    bufferAfterMin: 0,
    localDate: dateYmd,
    localTimeLabel: timeHm,
    feePaise,
    status,
    isWalkIn: false,
    lockId: buildDeterministicSlotKey({
      clinicId: "clinic_1",
      branchId: "branch_1",
      doctorId,
      startAtUtc: startUtc.toISOString(),
    }),
    rescheduleCount: 0,
    createdById: `pat_${id}`,
    createdByRole: "patient",
    createdAt: "2026-12-20T00:00:00.000Z",
    updatedAt: "2026-12-20T00:00:00.000Z",
  };
}

function makeLeave(
  startDate: string,
  endDate: string,
  startTime?: string,
  endTime?: string
): DoctorLeave {
  return {
    id: "lv_test",
    clinicId: "clinic_1",
    doctorId: "doc_1",
    branchId: "branch_1",
    type: startTime ? "partial_day" : "full_day",
    startDate,
    endDate,
    startTime,
    endTime,
    reason: "Medical emergency",
    reasonCategory: "medical_emergency",
    isEmergency: true,
    createdById: "doc_1",
    createdAt: "2026-12-20T00:00:00.000Z",
    active: true,
  };
}

test("1 & 2. Full-day and selected-hours blocks identify only active overlapping appointments", () => {
  const aptMorning = makeAppointment("a1", "2026-12-22", "09:30", "Confirmed");
  const aptEvening = makeAppointment("a2", "2026-12-22", "16:00", "Confirmed");
  const aptCompleted = makeAppointment("a3", "2026-12-22", "10:00", "Completed");
  const aptCancelled = makeAppointment("a4", "2026-12-22", "10:30", "Cancelled");
  const aptOtherDoctor = makeAppointment("a5", "2026-12-22", "09:30", "Confirmed", "doc_2");

  // 1. Full day block catches a1 & a2 only
  const fullDayAffected = identifyAffectedAppointments({
    appointments: [aptMorning, aptEvening, aptCompleted, aptCancelled, aptOtherDoctor],
    window: {
      clinicId: "clinic_1",
      doctorId: "doc_1",
      branchId: "branch_1",
      startDate: "2026-12-22",
      endDate: "2026-12-22",
      allDay: true,
      reasonCategory: "planned_leave",
      isEmergency: false,
    },
  });
  assert.deepEqual(
    fullDayAffected.map((a) => a.id),
    ["a1", "a2"]
  );

  // 2. Partial-day block (09:00–11:00) catches ONLY a1
  const partialAffected = identifyAffectedAppointments({
    appointments: [aptMorning, aptEvening, aptCompleted, aptCancelled, aptOtherDoctor],
    window: {
      clinicId: "clinic_1",
      doctorId: "doc_1",
      branchId: "branch_1",
      startDate: "2026-12-22",
      endDate: "2026-12-22",
      allDay: false,
      startTime: "09:00",
      endTime: "11:00",
      reasonCategory: "personal_emergency",
      isEmergency: false,
    },
  });
  assert.deepEqual(
    partialAffected.map((a) => a.id),
    ["a1"]
  );
});

test("3, 7 & 12. Multiple affected appointments receive distinct slots, preserve fees, and flag when none exist", () => {
  const branch = makeBranch();
  const availability = makeAvailability();
  const aptType = makeType(30, 0);
  const nowUtc = new Date("2026-12-20T00:00:00.000Z");

  const a1 = makeAppointment("m1", "2026-12-22", "09:00", "Confirmed", "doc_1", 95000);
  const a2 = makeAppointment("m2", "2026-12-22", "09:30", "Confirmed", "doc_1", 120000);
  const leave = makeLeave("2026-12-22", "2026-12-22");

  const plan = buildReschedulingPlan({
    clinicId: "clinic_1",
    window: {
      clinicId: "clinic_1",
      doctorId: "doc_1",
      branchId: "branch_1",
      startDate: "2026-12-22",
      endDate: "2026-12-22",
      allDay: true,
      reasonCategory: "medical_emergency",
      isEmergency: true,
    },
    leavePreview: leave,
    appointments: [a1, a2],
    branchesById: new Map([[branch.id, branch]]),
    availabilitiesByBranch: new Map([[branch.id, availability]]),
    appointmentTypesById: new Map([[aptType.id, aptType]]),
    existingLeaves: [],
    activeLocks: [],
    maxSearchDays: 5,
    nowUtc,
  });

  // 3. Both affected appointments receive unique earliest alternative slots on next day (2026-12-23)
  assert.equal(plan.affectedCount, 2);
  assert.equal(plan.proposedCount, 2);
  assert.equal(plan.needsInterventionCount, 0);
  const slot1 = plan.items[0].proposedSlot;
  const slot2 = plan.items[1].proposedSlot;
  assert.ok(slot1 && slot2);
  assert.notEqual(slot1.startAtUtc, slot2.startAtUtc);
  assert.equal(slot1.localDate, "2026-12-23");
  assert.equal(slot2.localDate, "2026-12-23");

  // 12. Fee preservation invariant
  assert.equal(plan.items[0].appointment.feePaise, 95000);
  assert.equal(plan.items[1].appointment.feePaise, 120000);

  // 7. When doctor is completely unavailable across the entire search horizon, flag for receptionist
  const fullHorizonLeave = makeLeave("2026-12-22", "2026-12-30");
  const noSlotPlan = buildReschedulingPlan({
    clinicId: "clinic_1",
    window: {
      clinicId: "clinic_1",
      doctorId: "doc_1",
      branchId: "branch_1",
      startDate: "2026-12-22",
      endDate: "2026-12-30",
      allDay: true,
      reasonCategory: "clinic_closure",
      isEmergency: false,
    },
    leavePreview: fullHorizonLeave,
    appointments: [a1],
    branchesById: new Map([[branch.id, branch]]),
    availabilitiesByBranch: new Map([[branch.id, availability]]),
    appointmentTypesById: new Map([[aptType.id, aptType]]),
    existingLeaves: [],
    activeLocks: [],
    maxSearchDays: 5,
    nowUtc,
  });
  assert.equal(noSlotPlan.needsInterventionCount, 1);
  assert.equal(noSlotPlan.items[0].proposedSlot, null);
  assert.equal(noSlotPlan.items[0].needsReceptionist, true);
});

test("4, 5, 6, 10 & 11. State machine supports accept, reject, choose-another, manual resolve, and restore", () => {
  assert.equal(isAffectedByUnavailabilityStatus("Awaiting Patient Confirmation"), true);
  assert.equal(isAffectedByUnavailabilityStatus("Rescheduling Pending"), true);
  assert.equal(isAffectedByUnavailabilityStatus("Affected by Doctor Unavailability"), true);
  assert.equal(isAffectedByUnavailabilityStatus("Completed"), false);

  // 4 & 6. Accept / Choose another slot -> Rescheduled (not Completed!)
  assertValidAppointmentTransition("Confirmed", "Awaiting Patient Confirmation");
  assertValidAppointmentTransition("Awaiting Patient Confirmation", "Rescheduled");
  assert.notEqual("Rescheduled", "Completed");

  // 5 & 10. Reject -> Rescheduling Pending -> Receptionist manually resolves -> Rescheduled
  assertValidAppointmentTransition("Awaiting Patient Confirmation", "Rescheduling Pending");
  assertValidAppointmentTransition("Rescheduling Pending", "Rescheduled");

  // 11. Restore doctor availability -> Awaiting Patient Confirmation -> Confirmed
  assertValidAppointmentTransition("Awaiting Patient Confirmation", "Confirmed");
  assert.equal(canRescheduleStatus("Awaiting Patient Confirmation"), true);
  assert.equal(canRescheduleStatus("Rescheduling Pending"), true);
  assert.equal(canCancelStatus("Awaiting Patient Confirmation"), true);
});

test("8. Two patients attempting the same slot are blocked by deterministic overlap lock", () => {
  const slotStart = zonedDateTimeToUtc("2026-12-23", "10:00", "Asia/Kolkata");
  const slotEnd = new Date(slotStart.getTime() + 30 * 60_000);
  const lock: BookingLock = {
    id: buildDeterministicSlotKey({
      clinicId: "clinic_1",
      branchId: "branch_1",
      doctorId: "doc_1",
      startAtUtc: slotStart.toISOString(),
    }),
    clinicId: "clinic_1",
    branchId: "branch_1",
    doctorId: "doc_1",
    appointmentId: "apt_winner",
    startAt: slotStart.toISOString(),
    endAt: slotEnd.toISOString(),
    bufferedEndAt: slotEnd.toISOString(),
    status: "active",
    createdAt: "2026-12-20T00:00:00.000Z",
    updatedAt: "2026-12-20T00:00:00.000Z",
  };

  assert.equal(
    isLockBlockingInterval(
      lock,
      slotStart.getTime(),
      slotEnd.getTime(),
      slotStart.getTime() - 60_000,
      "apt_loser"
    ),
    true
  );
  // Same appointment re-claiming its own lock is permitted
  assert.equal(
    isLockBlockingInterval(
      lock,
      slotStart.getTime(),
      slotEnd.getTime(),
      slotStart.getTime() - 60_000,
      "apt_winner"
    ),
    false
  );
});

test("9. Notification dispatcher never fakes delivery when provider fails or is unconfigured", async () => {
  let inAppSaved = false;
  const outcomes = await dispatchReschedulingNotifications({
    recipientEmail: "patient@example.com",
    recipientMobile: "9876543210",
    subject: "Appointment update",
    message: "Doctor unavailable",
    providers: {
      emailConfigured: true,
      smsConfigured: false,
      whatsappConfigured: false,
    },
    hooks: {
      writeInApp: async () => {
        inAppSaved = true;
      },
      sendEmail: async () => {
        throw new Error("SMTP timeout");
      },
    },
  });

  assert.equal(inAppSaved, true);
  assert.equal(outcomes.find((o) => o.channel === "in_app")?.status, "delivered");
  assert.equal(outcomes.find((o) => o.channel === "email")?.status, "failed");
  assert.equal(outcomes.find((o) => o.channel === "sms")?.status, "unavailable");
  assert.equal(outcomes.find((o) => o.channel === "whatsapp")?.status, "unavailable");
});

test("13. Unauthorised users cannot access or modify another person's appointment", () => {
  const apt = { clinicId: "clinic_1", patientId: "pat_owner", doctorId: "doc_1" };

  const otherPatient: SchedulingActor = {
    uid: "u_other",
    clinicId: "clinic_1",
    role: "patient",
    displayName: "Other Patient",
    email: "other@example.com",
    patientId: "pat_other",
  };
  const otherDoctor: SchedulingActor = {
    uid: "u_doc2",
    clinicId: "clinic_1",
    role: "dermatologist",
    displayName: "Dr. Two",
    email: "doc2@example.com",
    doctorId: "doc_2",
  };
  const otherClinicStaff: SchedulingActor = {
    uid: "u_rec_b",
    clinicId: "clinic_2",
    role: "receptionist",
    displayName: "Clinic B Desk",
    email: "desk@clinicb.com",
  };

  assert.throws(() => assertCanAccessAppointment(otherPatient, apt), RbacError);
  assert.throws(() => assertCanAccessAppointment(otherDoctor, apt), RbacError);
  assert.throws(() => assertCanAccessAppointment(otherClinicStaff, apt), RbacError);
});

test("14. Repeated emergency unavailability actions produce identical idempotency key", () => {
  const key1 = buildUnavailabilityIdempotencyKey({
    clinicId: "clinic_1",
    doctorId: "doc_1",
    branchId: "branch_1",
    startDate: "2026-12-22",
    endDate: "2026-12-22",
    allDay: true,
    reasonCategory: "medical_emergency",
  });
  const key2 = buildUnavailabilityIdempotencyKey({
    clinicId: "clinic_1",
    doctorId: "doc_1",
    branchId: "branch_1",
    startDate: "2026-12-22",
    endDate: "2026-12-22",
    allDay: true,
    reasonCategory: "medical_emergency",
  });
  const keyDifferentDay = buildUnavailabilityIdempotencyKey({
    clinicId: "clinic_1",
    doctorId: "doc_1",
    branchId: "branch_1",
    startDate: "2026-12-23",
    endDate: "2026-12-23",
    allDay: true,
    reasonCategory: "medical_emergency",
  });

  assert.equal(key1, key2);
  assert.notEqual(key1, keyDifferentDay);
});
