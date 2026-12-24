import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { getAdminDb } from "@/lib/firebase/admin";
import { nowIso, serializeDoc } from "@/lib/firebase/firestore";
import {
  clinicSubcollection,
  ensureClinicSchedulingSeeded,
} from "@/lib/repositories/scheduling";
import {
  assertCanAccessAppointment,
  mapAuthRoleToUserRole,
} from "@/lib/scheduling/auth";
import {
  buildDeterministicSlotKey,
  computeSlotsForDate,
  isLockBlockingInterval,
} from "@/lib/scheduling/availability";
import { dispatchReschedulingNotifications } from "@/lib/scheduling/notification-dispatch";
import {
  buildReschedulingPlan,
  buildUnavailabilityIdempotencyKey,
  formatUnavailabilityReason,
  type UnavailabilityWindowInput,
} from "@/lib/scheduling/smart-reschedule";
import {
  canRescheduleStatus,
  SchedulingStateError,
} from "@/lib/scheduling/state-machine";
import {
  DEFAULT_CLINIC_TIMEZONE,
  formatDateInTz,
  formatTime12InTz,
} from "@/lib/scheduling/timezone";
import type {
  AppNotification,
  AppointmentHistoryEntry,
  AppointmentRecord,
  AppointmentTypeConfig,
  BookingLock,
  ClinicBranch,
  DoctorAvailability,
  DoctorLeave,
  NotificationDeliveryLog,
  PatientRecord,
  ReschedulingBatch,
  ReschedulingProposal,
  SchedulingActor,
  SchedulingDoctor,
} from "@/types/scheduling";

function stripUndefined<T extends object>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v !== undefined) clean[k] = v;
  }
  return clean as T;
}

export const UnavailabilityActionSchema = z.object({
  doctorId: z.string().min(1),
  branchId: z.string().optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  allDay: z.boolean().default(true),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  reasonCategory: z.enum([
    "medical_emergency",
    "personal_emergency",
    "planned_leave",
    "clinic_closure",
    "other",
  ]),
  internalNote: z.string().max(400).optional(),
  isEmergency: z.boolean().default(false),
  idempotencyKey: z.string().min(6).max(200).optional(),
});

export const RespondProposalSchema = z.object({
  proposalId: z.string().min(1),
  decision: z.enum(["accept", "reject", "choose_another"]),
  selectedStartAtUtc: z.string().optional(),
  note: z.string().max(400).optional(),
});

export const ReceptionistProposeSchema = z.object({
  proposalId: z.string().min(1),
  proposedStartAtUtc: z.string().min(1),
  note: z.string().max(400).optional(),
});

export const ReceptionistResolveSchema = z.object({
  proposalId: z.string().min(1),
  outcome: z.enum(["rescheduled", "contacted", "cancelled"]),
  resolvedStartAtUtc: z.string().optional(),
  contactNote: z.string().max(400).optional(),
});

async function getAuthorizedPatientIds(actor: SchedulingActor): Promise<string[]> {
  const ids = new Set<string>();
  if (actor.patientId) ids.add(actor.patientId);
  if (actor.uid) ids.add(actor.uid);

  const patientsCol = clinicSubcollection(actor.clinicId, "patients");
  const queries: Promise<FirebaseFirestore.QuerySnapshot>[] = [
    patientsCol.where("userId", "==", actor.uid).get(),
  ];
  const emailLower = actor.email?.trim().toLowerCase();
  if (emailLower) {
    queries.push(patientsCol.where("email", "==", emailLower).get());
  }
  const snaps = await Promise.all(queries);
  for (const snap of snaps) {
    for (const d of snap.docs) {
      ids.add(d.id);
    }
  }
  return Array.from(ids);
}

function assertDoctorOrStaffOwnership(actor: SchedulingActor, doctorId: string) {
  const role = mapAuthRoleToUserRole(actor.role);
  if (role === "patient") {
    throw new SchedulingStateError(
      "FORBIDDEN",
      "Patients cannot manage doctor availability or trigger rescheduling.",
      403
    );
  }
  if (role === "dermatologist" && actor.doctorId && actor.doctorId !== doctorId) {
    throw new SchedulingStateError(
      "FORBIDDEN",
      "Doctors may only manage their own availability and appointments.",
      403
    );
  }
}

async function loadPlanningContext(
  clinicId: string,
  doctorId: string,
  branchId?: string
) {
  const docRef = clinicSubcollection(clinicId, "doctors").doc(doctorId);
  const [
    doctorSnap,
    branchesSnap,
    typesSnap,
    availSnap,
    leavesSnap,
    aptsSnap,
    locksSnap,
  ] = await Promise.all([
    docRef.get(),
    clinicSubcollection(clinicId, "branches").get(),
    clinicSubcollection(clinicId, "appointmentTypes").get(),
    docRef.collection("availability").get(),
    docRef.collection("leave").where("active", "==", true).get(),
    clinicSubcollection(clinicId, "appointments")
      .where("doctorId", "==", doctorId)
      .get(),
    clinicSubcollection(clinicId, "bookingLocks")
      .where("doctorId", "==", doctorId)
      .get(),
  ]);

  if (!doctorSnap.exists) {
    throw new SchedulingStateError("DOCTOR_NOT_FOUND", "Doctor record not found.", 404);
  }

  const doctor = serializeDoc<SchedulingDoctor>(doctorSnap.id, doctorSnap.data() ?? {});
  const branchesById = new Map<string, ClinicBranch>();
  for (const d of branchesSnap.docs) {
    branchesById.set(d.id, serializeDoc<ClinicBranch>(d.id, d.data()));
  }
  const appointmentTypesById = new Map<string, AppointmentTypeConfig>();
  for (const d of typesSnap.docs) {
    appointmentTypesById.set(d.id, serializeDoc<AppointmentTypeConfig>(d.id, d.data()));
  }
  const availabilitiesByBranch = new Map<string, DoctorAvailability>();
  for (const d of availSnap.docs) {
    const av = serializeDoc<DoctorAvailability>(d.id, d.data());
    availabilitiesByBranch.set(av.branchId, av);
  }
  const existingLeaves = leavesSnap.docs.map((d) =>
    serializeDoc<DoctorLeave>(d.id, d.data())
  );
  const appointments = aptsSnap.docs
    .map((d) => serializeDoc<AppointmentRecord>(d.id, d.data()))
    .filter((a) => !branchId || a.branchId === branchId);
  const activeLocks = locksSnap.docs
    .map((d) => serializeDoc<BookingLock>(d.id, d.data()))
    .filter((l) => l.status !== "released");

  return {
    doctor,
    branchesById,
    appointmentTypesById,
    availabilitiesByBranch,
    existingLeaves,
    appointments,
    activeLocks,
  };
}

function validateWindowDates(input: z.infer<typeof UnavailabilityActionSchema>) {
  if (input.endDate < input.startDate) {
    throw new SchedulingStateError(
      "INVALID_DATE_RANGE",
      "End date cannot be earlier than start date.",
      400
    );
  }
  if (!input.allDay) {
    if (!input.startTime || !input.endTime) {
      throw new SchedulingStateError(
        "TIME_RANGE_REQUIRED",
        "Select both start time and end time when blocking specific hours.",
        400
      );
    }
    if (input.endTime <= input.startTime) {
      throw new SchedulingStateError(
        "INVALID_TIME_RANGE",
        "End time must be after start time.",
        400
      );
    }
  }
}

async function writeClinicNotification(
  input: Omit<AppNotification, "id" | "read" | "createdAt">
): Promise<AppNotification> {
  const ref = clinicSubcollection(input.clinicId, "notifications").doc();
  const doc: AppNotification = {
    ...input,
    id: ref.id,
    read: false,
    createdAt: nowIso(),
  };
  await ref.set(doc);
  return doc;
}

// ==========================================
// 1. Preview Unavailability Impact (Dry-Run)
// ==========================================

export async function previewUnavailabilityImpact(
  actor: SchedulingActor,
  rawInput: z.input<typeof UnavailabilityActionSchema>
) {
  const input = UnavailabilityActionSchema.parse(rawInput);
  validateWindowDates(input);
  await ensureClinicSchedulingSeeded(actor.clinicId);
  assertDoctorOrStaffOwnership(actor, input.doctorId);

  const ctx = await loadPlanningContext(actor.clinicId, input.doctorId, input.branchId);
  const reasonText = formatUnavailabilityReason(
    input.reasonCategory,
    input.internalNote
  );
  const now = nowIso();

  const window: UnavailabilityWindowInput = {
    clinicId: actor.clinicId,
    doctorId: input.doctorId,
    branchId: input.branchId,
    startDate: input.startDate,
    endDate: input.endDate,
    allDay: input.allDay,
    startTime: input.allDay ? undefined : input.startTime,
    endTime: input.allDay ? undefined : input.endTime,
    reasonCategory: input.reasonCategory,
    internalNote: input.internalNote,
    isEmergency: input.isEmergency,
  };

  const leavePreview: DoctorLeave = {
    id: "preview_leave",
    clinicId: actor.clinicId,
    doctorId: input.doctorId,
    branchId: input.branchId,
    type: input.isEmergency
      ? "emergency"
      : input.allDay
        ? input.endDate > input.startDate
          ? "vacation"
          : "full_day"
        : "partial_day",
    startDate: input.startDate,
    endDate: input.endDate,
    startTime: window.startTime,
    endTime: window.endTime,
    reason: reasonText,
    reasonCategory: input.reasonCategory,
    internalNote: input.internalNote,
    isEmergency: input.isEmergency,
    createdById: actor.uid,
    createdAt: now,
    active: true,
  };

  const plan = buildReschedulingPlan({
    clinicId: actor.clinicId,
    window,
    leavePreview,
    appointments: ctx.appointments,
    branchesById: ctx.branchesById,
    availabilitiesByBranch: ctx.availabilitiesByBranch,
    appointmentTypesById: ctx.appointmentTypesById,
    existingLeaves: ctx.existingLeaves,
    activeLocks: ctx.activeLocks,
    nowUtc: new Date(),
  });

  const idempotencyKey =
    input.idempotencyKey ||
    buildUnavailabilityIdempotencyKey({
      clinicId: actor.clinicId,
      doctorId: input.doctorId,
      branchId: input.branchId,
      startDate: input.startDate,
      endDate: input.endDate,
      allDay: input.allDay,
      startTime: window.startTime,
      endTime: window.endTime,
      reasonCategory: input.reasonCategory,
    });

  const existingBatchSnap = await clinicSubcollection(
    actor.clinicId,
    "reschedulingBatches"
  )
    .where("idempotencyKey", "==", idempotencyKey)
    .get();
  const duplicateActive = existingBatchSnap.docs.some(
    (d) => d.data().status === "active"
  );

  return {
    doctorId: ctx.doctor.id,
    doctorName: ctx.doctor.displayName,
    reasonText,
    idempotencyKey,
    alreadyApplied: duplicateActive,
    affectedCount: plan.affectedCount,
    proposedCount: plan.proposedCount,
    needsInterventionCount: plan.needsInterventionCount,
    items: plan.items.map((item) => ({
      appointmentId: item.appointment.id,
      bookingReference: item.appointment.bookingReference,
      patientId: item.appointment.patientId,
      patientName: item.appointment.patientName,
      patientCode: item.appointment.patientCode,
      appointmentTypeName: item.appointment.appointmentTypeName,
      branchName: item.appointment.branchName,
      originalDate: item.appointment.localDate,
      originalTimeLabel: item.appointment.localTimeLabel,
      status: item.appointment.status,
      feePaise: item.appointment.feePaise,
      proposedSlot: item.proposedSlot,
      alternativeSlots: item.alternativeSlots,
      needsReceptionist: item.needsReceptionist,
    })),
  };
}

// ==========================================
// 2. Confirm Unavailability & Generate Proposals (Idempotent)
// ==========================================

export async function confirmUnavailabilityAndReschedule(
  actor: SchedulingActor,
  rawInput: z.input<typeof UnavailabilityActionSchema>
) {
  const input = UnavailabilityActionSchema.parse(rawInput);
  validateWindowDates(input);
  await ensureClinicSchedulingSeeded(actor.clinicId);
  assertDoctorOrStaffOwnership(actor, input.doctorId);

  const idempotencyKey =
    input.idempotencyKey ||
    buildUnavailabilityIdempotencyKey({
      clinicId: actor.clinicId,
      doctorId: input.doctorId,
      branchId: input.branchId,
      startDate: input.startDate,
      endDate: input.endDate,
      allDay: input.allDay,
      startTime: input.allDay ? undefined : input.startTime,
      endTime: input.allDay ? undefined : input.endTime,
      reasonCategory: input.reasonCategory,
    });

  // Duplicate / repeated emergency guard
  const dupSnap = await clinicSubcollection(
    actor.clinicId,
    "reschedulingBatches"
  )
    .where("idempotencyKey", "==", idempotencyKey)
    .get();
  const activeDup = dupSnap.docs.find((d) => d.data().status === "active");
  if (activeDup) {
    const existingBatch = serializeDoc<ReschedulingBatch>(
      activeDup.id,
      activeDup.data()
    );
    const propsSnap = await clinicSubcollection(
      actor.clinicId,
      "reschedulingProposals"
    )
      .where("batchId", "==", existingBatch.id)
      .get();
    return {
      deduplicated: true,
      batch: existingBatch,
      proposals: propsSnap.docs.map((d) =>
        serializeDoc<ReschedulingProposal>(d.id, d.data())
      ),
    };
  }

  const ctx = await loadPlanningContext(actor.clinicId, input.doctorId, input.branchId);
  const now = nowIso();
  const reasonText = formatUnavailabilityReason(
    input.reasonCategory,
    input.internalNote
  );

  const leaveRef = clinicSubcollection(actor.clinicId, "doctors")
    .doc(input.doctorId)
    .collection("leave")
    .doc();
  const batchRef = clinicSubcollection(
    actor.clinicId,
    "reschedulingBatches"
  ).doc();

  const window: UnavailabilityWindowInput = {
    clinicId: actor.clinicId,
    doctorId: input.doctorId,
    branchId: input.branchId,
    startDate: input.startDate,
    endDate: input.endDate,
    allDay: input.allDay,
    startTime: input.allDay ? undefined : input.startTime,
    endTime: input.allDay ? undefined : input.endTime,
    reasonCategory: input.reasonCategory,
    internalNote: input.internalNote,
    isEmergency: input.isEmergency,
  };

  const leaveDoc: DoctorLeave = stripUndefined({
    id: leaveRef.id,
    clinicId: actor.clinicId,
    doctorId: input.doctorId,
    branchId: input.branchId,
    type: input.isEmergency
      ? input.allDay
        ? "emergency"
        : "partial_day"
      : input.allDay
        ? input.endDate > input.startDate
          ? "vacation"
          : "full_day"
        : "partial_day",
    startDate: input.startDate,
    endDate: input.endDate,
    startTime: window.startTime,
    endTime: window.endTime,
    reason: reasonText,
    reasonCategory: input.reasonCategory,
    internalNote: input.internalNote?.trim() || undefined,
    isEmergency: input.isEmergency,
    idempotencyKey,
    reschedulingBatchId: batchRef.id,
    createdById: actor.uid,
    createdAt: now,
    active: true,
  });

  const plan = buildReschedulingPlan({
    clinicId: actor.clinicId,
    window,
    leavePreview: leaveDoc,
    appointments: ctx.appointments,
    branchesById: ctx.branchesById,
    availabilitiesByBranch: ctx.availabilitiesByBranch,
    appointmentTypesById: ctx.appointmentTypesById,
    existingLeaves: ctx.existingLeaves,
    activeLocks: ctx.activeLocks,
    nowUtc: new Date(),
  });

  // Lookup patient emails for notification channel honesty
  const patientEmails = new Map<string, string>();
  await Promise.all(
    Array.from(new Set(plan.items.map((i) => i.appointment.patientId))).map(
      async (pid) => {
        const snap = await clinicSubcollection(actor.clinicId, "patients")
          .doc(pid)
          .get();
        if (snap.exists) {
          const pat = serializeDoc<PatientRecord>(snap.id, snap.data() ?? {});
          if (pat.email) patientEmails.set(pid, pat.email);
        }
      }
    )
  );

  // Dispatch notifications for each affected appointment and collect honest statuses
  const proposalPayloads: ReschedulingProposal[] = [];
  for (const item of plan.items) {
    const apt = item.appointment;
    const propRef = clinicSubcollection(
      actor.clinicId,
      "reschedulingProposals"
    ).doc();
    const email = patientEmails.get(apt.patientId);
    const messageBody = item.proposedSlot
      ? `Your appointment (${apt.bookingReference}) with ${apt.doctorName} on ${apt.localDate} at ${apt.localTimeLabel} is affected (${reasonText}). Proposed new time: ${item.proposedSlot.localDate} at ${item.proposedSlot.localTimeLabel}. Please accept or choose another slot in your Patient Dashboard / Skin Passport.`
      : `Your appointment (${apt.bookingReference}) with ${apt.doctorName} on ${apt.localDate} at ${apt.localTimeLabel} is affected (${reasonText}). Our reception desk will contact you shortly with alternative times.`;

    const channelStatuses = await dispatchReschedulingNotifications({
      recipientEmail: email,
      recipientMobile: apt.patientMobile,
      subject: `Appointment Update Required (${apt.bookingReference})`,
      message: messageBody,
      nowIso: now,
      hooks: {
        writeInApp: async () => {
          await writeClinicNotification({
            clinicId: actor.clinicId,
            recipientType: "patient",
            recipientId: apt.patientId,
            appointmentId: apt.id,
            bookingReference: apt.bookingReference,
            title: item.proposedSlot
              ? "Action Required: Proposed Replacement Slot"
              : "Appointment Affected by Doctor Unavailability",
            message: messageBody,
            eventType: item.proposedSlot
              ? "reschedule_proposed"
              : "unavailability_notice",
          });
        },
      },
    });

    const proposal: ReschedulingProposal = stripUndefined({
      id: propRef.id,
      clinicId: actor.clinicId,
      batchId: batchRef.id,
      leaveId: leaveRef.id,
      appointmentId: apt.id,
      bookingReference: apt.bookingReference,
      patientId: apt.patientId,
      patientCode: apt.patientCode,
      patientName: apt.patientName,
      patientMobile: apt.patientMobile,
      patientEmail: email,
      doctorId: apt.doctorId,
      doctorName: apt.doctorName,
      branchId: apt.branchId,
      branchName: apt.branchName,
      clinicTimezone: apt.clinicTimezone || DEFAULT_CLINIC_TIMEZONE,
      appointmentTypeId: apt.appointmentTypeId,
      appointmentTypeName: apt.appointmentTypeName,
      durationMin: apt.durationMin,
      bufferAfterMin: apt.bufferAfterMin,
      originalStartAt: apt.startAt,
      originalEndAt: apt.endAt,
      originalLocalDate: apt.localDate,
      originalLocalTimeLabel: apt.localTimeLabel,
      originalFeePaise: apt.feePaise,
      unavailabilityReasonCategory: input.reasonCategory,
      unavailabilityReason: reasonText,
      isEmergency: input.isEmergency,
      proposedSlot: item.proposedSlot,
      alternativeSlots: item.alternativeSlots,
      proposalStatus: item.proposedSlot
        ? "pending_patient_confirmation"
        : "needs_receptionist",
      channelStatuses,
      createdById: actor.uid,
      createdByName: actor.displayName,
      createdByRole: actor.role,
      createdAt: now,
      updatedAt: now,
    });
    proposalPayloads.push(proposal);
  }

  const batchDoc: ReschedulingBatch = stripUndefined({
    id: batchRef.id,
    clinicId: actor.clinicId,
    leaveId: leaveRef.id,
    doctorId: input.doctorId,
    doctorName: ctx.doctor.displayName,
    branchId: input.branchId,
    idempotencyKey,
    startDate: input.startDate,
    endDate: input.endDate,
    startTime: window.startTime,
    endTime: window.endTime,
    reasonCategory: input.reasonCategory,
    reason: reasonText,
    internalNote: input.internalNote?.trim() || undefined,
    isEmergency: input.isEmergency,
    affectedAppointmentIds: plan.items.map((i) => i.appointment.id),
    proposedCount: plan.proposedCount,
    needsInterventionCount: plan.needsInterventionCount,
    status: "active",
    createdById: actor.uid,
    createdByName: actor.displayName,
    createdByRole: actor.role,
    createdAt: now,
  });

  // Persist atomically in Firestore transaction/batch
  const db = getAdminDb();
  const wb = db.batch();
  wb.set(leaveRef, leaveDoc);
  wb.set(batchRef, batchDoc);

  for (const proposal of proposalPayloads) {
    const propRef = clinicSubcollection(
      actor.clinicId,
      "reschedulingProposals"
    ).doc(proposal.id);
    wb.set(propRef, proposal);

    const aptRef = clinicSubcollection(actor.clinicId, "appointments").doc(
      proposal.appointmentId
    );
    const nextStatus = proposal.proposedSlot
      ? "Awaiting Patient Confirmation"
      : "Rescheduling Pending";

    // Explicitly do NOT alter feePaise / billing metadata
    wb.update(
      aptRef,
      stripUndefined({
        status: nextStatus,
        reschedulingProposalId: proposal.id,
        originalStartAt: proposal.originalStartAt,
        originalLocalDate: proposal.originalLocalDate,
        originalLocalTimeLabel: proposal.originalLocalTimeLabel,
        unavailabilityReasonCategory: input.reasonCategory,
        unavailabilityReason: reasonText,
        patientConfirmationStatus: "pending",
        updatedAt: now,
      })
    );

    const histRef = clinicSubcollection(
      actor.clinicId,
      "appointmentHistory"
    ).doc();
    const matchedApt = plan.items.find(
      (i) => i.appointment.id === proposal.appointmentId
    )?.appointment;
    wb.set(
      histRef,
      stripUndefined({
        id: histRef.id,
        clinicId: actor.clinicId,
        appointmentId: proposal.appointmentId,
        previousStatus: matchedApt?.status ?? "Confirmed",
        newStatus: nextStatus,
        action: proposal.proposedSlot
          ? "reschedule_proposed"
          : "marked_unavailable",
        actorId: actor.uid,
        actorName: actor.displayName,
        actorRole: actor.role,
        reason: reasonText,
        previousStartAt: proposal.originalStartAt,
        newStartAt: proposal.proposedSlot?.startAtUtc,
        at: now,
      } satisfies AppointmentHistoryEntry)
    );

    const logRef = clinicSubcollection(actor.clinicId, "notificationLogs").doc();
    wb.set(
      logRef,
      stripUndefined({
        id: logRef.id,
        clinicId: actor.clinicId,
        proposalId: proposal.id,
        appointmentId: proposal.appointmentId,
        bookingReference: proposal.bookingReference,
        patientId: proposal.patientId,
        recipientType: "patient",
        eventType: proposal.proposedSlot
          ? "reschedule_proposed"
          : "needs_receptionist",
        channelStatuses: proposal.channelStatuses,
        summary: proposal.proposedSlot
          ? `Proposed ${proposal.proposedSlot.localDate} ${proposal.proposedSlot.localTimeLabel}`
          : "Flagged for receptionist intervention",
        createdAt: now,
      } satisfies NotificationDeliveryLog)
    );
  }

  await wb.commit();

  // Notify clinic desk when receptionist intervention is needed
  if (plan.needsInterventionCount > 0 || plan.affectedCount > 0) {
    await writeClinicNotification({
      clinicId: actor.clinicId,
      recipientType: "clinic",
      recipientId: "reception_desk",
      appointmentId: proposalPayloads[0]?.appointmentId ?? leaveRef.id,
      bookingReference: batchDoc.id.slice(0, 8).toUpperCase(),
      title: input.isEmergency
        ? `Emergency Unavailability: ${ctx.doctor.displayName}`
        : `Doctor Unavailability Logged: ${ctx.doctor.displayName}`,
      message: `${plan.affectedCount} appointment(s) affected (${plan.proposedCount} proposed, ${plan.needsInterventionCount} need receptionist intervention) for ${input.startDate}${input.endDate !== input.startDate ? `–${input.endDate}` : ""}.`,
      eventType:
        plan.needsInterventionCount > 0
          ? "needs_receptionist"
          : "unavailability_notice",
    });
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.uid,
    actorName: actor.displayName,
    role: mapAuthRoleToUserRole(actor.role),
    action: input.isEmergency
      ? "doctor_unavailability.emergency_confirmed"
      : "doctor_unavailability.confirmed",
    entityType: "ReschedulingBatch",
    entityId: batchRef.id,
    reason: reasonText,
    summary: `${ctx.doctor.displayName} unavailable ${input.startDate}–${input.endDate}: ${plan.affectedCount} affected, ${plan.proposedCount} proposed, ${plan.needsInterventionCount} need intervention`,
  });

  return {
    deduplicated: false,
    batch: batchDoc,
    leave: leaveDoc,
    proposals: proposalPayloads,
  };
}

// ==========================================
// 3. Restore Doctor Availability
// ==========================================

export async function restoreDoctorAvailability(
  actor: SchedulingActor,
  doctorId: string,
  leaveId: string
) {
  await ensureClinicSchedulingSeeded(actor.clinicId);
  assertDoctorOrStaffOwnership(actor, doctorId);

  const leaveRef = clinicSubcollection(actor.clinicId, "doctors")
    .doc(doctorId)
    .collection("leave")
    .doc(leaveId);
  const leaveSnap = await leaveRef.get();
  if (!leaveSnap.exists) {
    throw new SchedulingStateError("LEAVE_NOT_FOUND", "Unavailability block not found.", 404);
  }
  const now = nowIso();
  const leaveData = serializeDoc<DoctorLeave>(leaveSnap.id, leaveSnap.data() ?? {});

  await leaveRef.update({ active: false, restoredAt: now });

  if (leaveData.reschedulingBatchId) {
    await clinicSubcollection(actor.clinicId, "reschedulingBatches")
      .doc(leaveData.reschedulingBatchId)
      .set({ status: "restored", restoredAt: now }, { merge: true });
  }

  const pendingPropsSnap = await clinicSubcollection(
    actor.clinicId,
    "reschedulingProposals"
  )
    .where("leaveId", "==", leaveId)
    .get();

  let notifiedCount = 0;
  for (const d of pendingPropsSnap.docs) {
    const prop = serializeDoc<ReschedulingProposal>(d.id, d.data());
    if (
      prop.proposalStatus === "pending_patient_confirmation" ||
      prop.proposalStatus === "needs_receptionist" ||
      prop.proposalStatus === "rejected"
    ) {
      await d.ref.update({
        proposalStatus: "availability_restored",
        updatedAt: now,
      });

      const aptRef = clinicSubcollection(actor.clinicId, "appointments").doc(
        prop.appointmentId
      );
      const aptSnap = await aptRef.get();
      if (aptSnap.exists) {
        const apt = serializeDoc<AppointmentRecord>(aptSnap.id, aptSnap.data() ?? {});
        if (
          apt.status === "Awaiting Patient Confirmation" ||
          apt.status === "Rescheduling Pending" ||
          apt.status === "Affected by Doctor Unavailability"
        ) {
          await aptRef.update({
            status: "Confirmed",
            patientConfirmationStatus: "accepted",
            updatedAt: now,
          });
          await clinicSubcollection(actor.clinicId, "appointmentHistory")
            .doc()
            .set({
              clinicId: actor.clinicId,
              appointmentId: apt.id,
              previousStatus: apt.status,
              newStatus: "Confirmed",
              action: "doctor_availability_restored",
              actorId: actor.uid,
              actorName: actor.displayName,
              actorRole: actor.role,
              reason: "Doctor marked available again",
              previousStartAt: apt.startAt,
              newStartAt: apt.startAt,
              at: now,
            });
        }
      }

      await writeClinicNotification({
        clinicId: actor.clinicId,
        recipientType: "patient",
        recipientId: prop.patientId,
        appointmentId: prop.appointmentId,
        bookingReference: prop.bookingReference,
        title: "Doctor Available Again",
        message: `${prop.doctorName} is now available again for ${prop.originalLocalDate} at ${prop.originalLocalTimeLabel} (${prop.bookingReference}). Your original slot remains confirmed unless you prefer to reschedule.`,
        eventType: "availability_restored",
      });
      notifiedCount += 1;
    }
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.uid,
    actorName: actor.displayName,
    role: mapAuthRoleToUserRole(actor.role),
    action: "doctor_availability.restored",
    entityType: "DoctorLeave",
    entityId: leaveId,
    summary: `Restored doctor availability for ${doctorId} (${notifiedCount} open proposal(s) restored to original slot)`,
  });

  return { restored: true, notifiedCount };
}

// ==========================================
// 4. List Proposals, Batches & Alternative Slots (Role-Scoped)
// ==========================================

export async function listReschedulingDataForActor(actor: SchedulingActor) {
  await ensureClinicSchedulingSeeded(actor.clinicId);
  const role = mapAuthRoleToUserRole(actor.role);

  const propsCol = clinicSubcollection(actor.clinicId, "reschedulingProposals");
  const batchesCol = clinicSubcollection(actor.clinicId, "reschedulingBatches");
  const logsCol = clinicSubcollection(actor.clinicId, "notificationLogs");

  let proposals: ReschedulingProposal[] = [];
  let batches: ReschedulingBatch[] = [];
  let notificationLogs: NotificationDeliveryLog[] = [];

  if (role === "patient") {
    const patientIds = await getAuthorizedPatientIds(actor);
    if (patientIds.length === 1) {
      const snap = await propsCol.where("patientId", "==", patientIds[0]!).get();
      proposals = snap.docs.map((d) =>
        serializeDoc<ReschedulingProposal>(d.id, d.data())
      );
    } else if (patientIds.length > 1) {
      const snap = await propsCol
        .where("patientId", "in", patientIds.slice(0, 10))
        .get();
      proposals = snap.docs.map((d) =>
        serializeDoc<ReschedulingProposal>(d.id, d.data())
      );
    }
  } else if (role === "dermatologist" && actor.doctorId) {
    const [pSnap, bSnap] = await Promise.all([
      propsCol.where("doctorId", "==", actor.doctorId).get(),
      batchesCol.where("doctorId", "==", actor.doctorId).get(),
    ]);
    proposals = pSnap.docs.map((d) =>
      serializeDoc<ReschedulingProposal>(d.id, d.data())
    );
    batches = bSnap.docs.map((d) =>
      serializeDoc<ReschedulingBatch>(d.id, d.data())
    );
  } else {
    const [pSnap, bSnap, lSnap] = await Promise.all([
      propsCol.get(),
      batchesCol.get(),
      logsCol.get(),
    ]);
    proposals = pSnap.docs.map((d) =>
      serializeDoc<ReschedulingProposal>(d.id, d.data())
    );
    batches = bSnap.docs.map((d) =>
      serializeDoc<ReschedulingBatch>(d.id, d.data())
    );
    notificationLogs = lSnap.docs
      .map((d) => serializeDoc<NotificationDeliveryLog>(d.id, d.data()))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50);
  }

  proposals.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  batches.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    proposals,
    batches,
    notificationLogs,
    summary: {
      totalAffected: proposals.length,
      pendingConfirmation: proposals.filter(
        (p) => p.proposalStatus === "pending_patient_confirmation"
      ).length,
      rejectedCount: proposals.filter((p) => p.proposalStatus === "rejected")
        .length,
      needsIntervention: proposals.filter(
        (p) => p.proposalStatus === "needs_receptionist"
      ).length,
      unresolvedCount: proposals.filter(
        (p) =>
          p.proposalStatus === "pending_patient_confirmation" ||
          p.proposalStatus === "rejected" ||
          p.proposalStatus === "choose_another" ||
          p.proposalStatus === "needs_receptionist"
      ).length,
    },
  };
}

export async function getAvailableAlternativeSlotsForProposal(
  actor: SchedulingActor,
  proposalId: string,
  dateYmd: string
) {
  await ensureClinicSchedulingSeeded(actor.clinicId);
  const propSnap = await clinicSubcollection(
    actor.clinicId,
    "reschedulingProposals"
  )
    .doc(proposalId)
    .get();
  if (!propSnap.exists) {
    throw new SchedulingStateError("PROPOSAL_NOT_FOUND", "Proposal not found.", 404);
  }
  const proposal = serializeDoc<ReschedulingProposal>(
    propSnap.id,
    propSnap.data() ?? {}
  );
  const extraIds =
    mapAuthRoleToUserRole(actor.role) === "patient"
      ? await getAuthorizedPatientIds(actor)
      : [];
  assertCanAccessAppointment(
    actor,
    {
      clinicId: proposal.clinicId,
      patientId: proposal.patientId,
      doctorId: proposal.doctorId,
    },
    extraIds
  );

  const [branchSnap, availSnap, leavesSnap, locksSnap] = await Promise.all([
    clinicSubcollection(actor.clinicId, "branches").doc(proposal.branchId).get(),
    clinicSubcollection(actor.clinicId, "doctors")
      .doc(proposal.doctorId)
      .collection("availability")
      .doc(`${proposal.doctorId}__${proposal.branchId}`)
      .get(),
    clinicSubcollection(actor.clinicId, "doctors")
      .doc(proposal.doctorId)
      .collection("leave")
      .where("active", "==", true)
      .get(),
    clinicSubcollection(actor.clinicId, "bookingLocks")
      .where("doctorId", "==", proposal.doctorId)
      .get(),
  ]);

  if (!branchSnap.exists || !availSnap.exists) {
    return { dateYmd, slots: [] };
  }

  const branch = serializeDoc<ClinicBranch>(branchSnap.id, branchSnap.data() ?? {});
  const availability = serializeDoc<DoctorAvailability>(
    availSnap.id,
    availSnap.data() ?? {}
  );
  const leaves = leavesSnap.docs.map((d) =>
    serializeDoc<DoctorLeave>(d.id, d.data())
  );
  const locks = locksSnap.docs
    .map((d) => serializeDoc<BookingLock>(d.id, d.data()))
    .filter(
      (l) =>
        l.branchId === proposal.branchId &&
        l.appointmentId !== proposal.appointmentId
    );

  const aptType: AppointmentTypeConfig = {
    id: proposal.appointmentTypeId,
    clinicId: actor.clinicId,
    name: proposal.appointmentTypeName,
    description: "",
    durationMin: proposal.durationMin,
    bufferAfterMin: proposal.bufferAfterMin,
    consultationModes: ["In-clinic", "Online"],
    eligibleDoctorIds: [proposal.doctorId],
    branchIds: [proposal.branchId],
    active: true,
    updatedAt: nowIso(),
  };

  const result = computeSlotsForDate({
    clinicId: actor.clinicId,
    branch,
    doctorId: proposal.doctorId,
    availability,
    appointmentType: aptType,
    leaves,
    activeLocksOrAppointments: locks,
    dateYmd,
    nowUtc: new Date(),
  });

  return {
    dateYmd,
    dayStatus: result.dayStatus,
    slots: result.slots.filter((s) => s.available),
  };
}

// ==========================================
// 5. Patient / Staff Response (Transactional Double-Book Guard)
// ==========================================

async function commitSlotMoveTransaction(params: {
  actor: SchedulingActor;
  proposalId: string;
  targetStartAtUtc: string;
  historyAction: AppointmentHistoryEntry["action"];
  newProposalStatus: ReschedulingProposal["proposalStatus"];
  note?: string;
  isReceptionistResolution?: boolean;
}) {
  const startDt = new Date(params.targetStartAtUtc);
  if (Number.isNaN(startDt.getTime()) || startDt.getTime() < Date.now() - 60_000) {
    throw new SchedulingStateError(
      "INVALID_SLOT",
      "Please select a valid future date and time slot.",
      400
    );
  }
  const normalizedStart = startDt.toISOString();
  const extraIds =
    mapAuthRoleToUserRole(params.actor.role) === "patient"
      ? await getAuthorizedPatientIds(params.actor)
      : [];

  const db = getAdminDb();
  const propRef = clinicSubcollection(
    params.actor.clinicId,
    "reschedulingProposals"
  ).doc(params.proposalId);

  const txResult = await db.runTransaction(async (tx) => {
    const propSnap = await tx.get(propRef);
    if (!propSnap.exists) {
      throw new SchedulingStateError("PROPOSAL_NOT_FOUND", "Rescheduling proposal not found.", 404);
    }
    const proposal = serializeDoc<ReschedulingProposal>(
      propSnap.id,
      propSnap.data() ?? {}
    );
    assertCanAccessAppointment(
      params.actor,
      {
        clinicId: proposal.clinicId,
        patientId: proposal.patientId,
        doctorId: proposal.doctorId,
      },
      extraIds
    );

    const aptRef = clinicSubcollection(
      params.actor.clinicId,
      "appointments"
    ).doc(proposal.appointmentId);
    const [aptSnap, branchSnap, availSnap, leavesSnap, locksSnap] =
      await Promise.all([
        tx.get(aptRef),
        tx.get(
          clinicSubcollection(params.actor.clinicId, "branches").doc(
            proposal.branchId
          )
        ),
        tx.get(
          clinicSubcollection(params.actor.clinicId, "doctors")
            .doc(proposal.doctorId)
            .collection("availability")
            .doc(`${proposal.doctorId}__${proposal.branchId}`)
        ),
        tx.get(
          clinicSubcollection(params.actor.clinicId, "doctors")
            .doc(proposal.doctorId)
            .collection("leave")
            .where("active", "==", true)
        ),
        tx.get(
          clinicSubcollection(params.actor.clinicId, "bookingLocks").where(
            "doctorId",
            "==",
            proposal.doctorId
          )
        ),
      ]);

    if (!aptSnap.exists) {
      throw new SchedulingStateError("APPOINTMENT_NOT_FOUND", "Appointment not found.", 404);
    }
    const apt = serializeDoc<AppointmentRecord>(aptSnap.id, aptSnap.data() ?? {});
    if (!canRescheduleStatus(apt.status)) {
      throw new SchedulingStateError(
        "INVALID_STATUS_TRANSITION",
        `Cannot reschedule an appointment in '${apt.status}' state.`,
        409
      );
    }

    const branch = serializeDoc<ClinicBranch>(
      branchSnap.id,
      branchSnap.data() ?? {}
    );
    const tz = branch.timezone || DEFAULT_CLINIC_TIMEZONE;
    const endAt = new Date(
      startDt.getTime() + apt.durationMin * 60_000
    ).toISOString();
    const bufferedEndAt = new Date(
      startDt.getTime() + (apt.durationMin + apt.bufferAfterMin) * 60_000
    ).toISOString();

    const activeLocks = locksSnap.docs
      .map((d) => serializeDoc<BookingLock>(d.id, d.data()))
      .filter((l) => l.branchId === apt.branchId);
    const nowMs = Date.now();
    const conflict = activeLocks.some((l) =>
      isLockBlockingInterval(
        l,
        startDt.getTime(),
        new Date(bufferedEndAt).getTime(),
        nowMs,
        apt.id
      )
    );
    if (conflict) {
      throw new SchedulingStateError(
        "SLOT_UNAVAILABLE",
        "This slot is no longer available. Please choose another open time.",
        409
      );
    }

    const newLocalDate = formatDateInTz(startDt, tz);
    const newLocalTimeLabel = formatTime12InTz(startDt, tz);
    const leaves = leavesSnap.docs.map((d) =>
      serializeDoc<DoctorLeave>(d.id, d.data())
    );
    if (availSnap.exists) {
      const availability = serializeDoc<DoctorAvailability>(
        availSnap.id,
        availSnap.data() ?? {}
      );
      const aptType: AppointmentTypeConfig = {
        id: apt.appointmentTypeId,
        clinicId: params.actor.clinicId,
        name: apt.appointmentTypeName,
        description: "",
        durationMin: apt.durationMin,
        bufferAfterMin: apt.bufferAfterMin,
        consultationModes: ["In-clinic", "Online"],
        eligibleDoctorIds: [apt.doctorId],
        branchIds: [apt.branchId],
        active: true,
        updatedAt: nowIso(),
      };
      const check = computeSlotsForDate({
        clinicId: params.actor.clinicId,
        branch,
        doctorId: apt.doctorId,
        availability,
        appointmentType: aptType,
        leaves,
        activeLocksOrAppointments: activeLocks.filter(
          (l) => l.appointmentId !== apt.id
        ),
        dateYmd: newLocalDate,
        nowUtc: new Date(nowMs),
      });
      const match = check.slots.find((s) => s.startAtUtc === normalizedStart);
      if (!match || !match.available) {
        throw new SchedulingStateError(
          "SLOT_UNAVAILABLE",
          "Doctor is unavailable or slot is blocked at the selected time.",
          409
        );
      }
    }

    const now = nowIso();
    const newLockId = buildDeterministicSlotKey({
      clinicId: params.actor.clinicId,
      branchId: apt.branchId,
      doctorId: apt.doctorId,
      startAtUtc: normalizedStart,
    });
    const newLockRef = clinicSubcollection(
      params.actor.clinicId,
      "bookingLocks"
    ).doc(newLockId);
    const existingNewLock = await tx.get(newLockRef);
    if (
      existingNewLock.exists &&
      existingNewLock.data()?.status === "active" &&
      existingNewLock.data()?.appointmentId !== apt.id
    ) {
      throw new SchedulingStateError(
        "SLOT_UNAVAILABLE",
        "Concurrent booking detected — please choose another slot.",
        409
      );
    }

    // Release old lock & reserve new deterministic lock
    if (apt.lockId !== newLockId) {
      tx.set(
        clinicSubcollection(params.actor.clinicId, "bookingLocks").doc(
          apt.lockId
        ),
        { status: "released", updatedAt: now },
        { merge: true }
      );
    }
    tx.set(
      newLockRef,
      stripUndefined({
        id: newLockId,
        clinicId: params.actor.clinicId,
        branchId: apt.branchId,
        doctorId: apt.doctorId,
        roomId: apt.roomId,
        appointmentId: apt.id,
        startAt: normalizedStart,
        endAt,
        bufferedEndAt,
        status: "active",
        createdAt: now,
        updatedAt: now,
      } satisfies BookingLock)
    );

    // Explicitly preserve original feePaise and originalStartAt history
    const aptPatch: Partial<AppointmentRecord> = stripUndefined({
      startAt: normalizedStart,
      endAt,
      localDate: newLocalDate,
      localTimeLabel: newLocalTimeLabel,
      lockId: newLockId,
      status: "Rescheduled",
      patientConfirmationStatus: "accepted",
      originalStartAt: apt.originalStartAt ?? apt.startAt,
      originalLocalDate: apt.originalLocalDate ?? apt.localDate,
      originalLocalTimeLabel: apt.originalLocalTimeLabel ?? apt.localTimeLabel,
      rescheduleCount: (apt.rescheduleCount ?? 0) + 1,
      updatedAt: now,
    });
    tx.update(aptRef, aptPatch);

    const propPatch: Partial<ReschedulingProposal> = stripUndefined({
      proposalStatus: params.newProposalStatus,
      finalStartAt: normalizedStart,
      finalLocalDate: newLocalDate,
      finalLocalTimeLabel: newLocalTimeLabel,
      patientRespondedAt: params.isReceptionistResolution
        ? proposal.patientRespondedAt
        : now,
      patientActionNote: params.isReceptionistResolution
        ? proposal.patientActionNote
        : params.note,
      receptionistNote: params.isReceptionistResolution
        ? params.note
        : proposal.receptionistNote,
      resolvedById: params.isReceptionistResolution
        ? params.actor.uid
        : proposal.resolvedById,
      resolvedByName: params.isReceptionistResolution
        ? params.actor.displayName
        : proposal.resolvedByName,
      resolvedAt: params.isReceptionistResolution ? now : proposal.resolvedAt,
      updatedAt: now,
    });
    tx.update(propRef, propPatch);

    const histRef = clinicSubcollection(
      params.actor.clinicId,
      "appointmentHistory"
    ).doc();
    tx.set(
      histRef,
      stripUndefined({
        id: histRef.id,
        clinicId: params.actor.clinicId,
        appointmentId: apt.id,
        previousStatus: apt.status,
        newStatus: "Rescheduled",
        action: params.historyAction,
        actorId: params.actor.uid,
        actorName: params.actor.displayName,
        actorRole: params.actor.role,
        reason: params.note || "Rescheduled with patient confirmation",
        previousStartAt: apt.startAt,
        newStartAt: normalizedStart,
        at: now,
      } satisfies AppointmentHistoryEntry)
    );

    return {
      appointment: { ...apt, ...aptPatch },
      proposal: { ...proposal, ...propPatch },
    };
  });

  await Promise.all([
    writeClinicNotification({
      clinicId: params.actor.clinicId,
      recipientType: "patient",
      recipientId: txResult.appointment.patientId,
      appointmentId: txResult.appointment.id,
      bookingReference: txResult.appointment.bookingReference,
      title: "Appointment Rescheduled & Confirmed",
      message: `Your appointment ${txResult.appointment.bookingReference} with ${txResult.appointment.doctorName} is confirmed for ${txResult.appointment.localDate} at ${txResult.appointment.localTimeLabel}. Your consultation fee remains unchanged.`,
      eventType: "reschedule_accepted",
    }),
    writeClinicNotification({
      clinicId: params.actor.clinicId,
      recipientType: "doctor",
      recipientId: txResult.appointment.doctorId,
      appointmentId: txResult.appointment.id,
      bookingReference: txResult.appointment.bookingReference,
      title: "Rescheduled Slot Confirmed",
      message: `${txResult.appointment.patientName} (${txResult.appointment.bookingReference}) confirmed ${txResult.appointment.localDate} at ${txResult.appointment.localTimeLabel}.`,
      eventType: "reschedule_accepted",
    }),
    writeAuditLog({
      clinicId: params.actor.clinicId,
      actorId: params.actor.uid,
      actorName: params.actor.displayName,
      role: mapAuthRoleToUserRole(params.actor.role),
      action: `rescheduling.${params.historyAction}`,
      entityType: "Appointment",
      entityId: txResult.appointment.id,
      patientId: txResult.appointment.patientId,
      reason: params.note,
      summary: `Confirmed rescheduled slot ${txResult.appointment.localDate} ${txResult.appointment.localTimeLabel} for ${txResult.appointment.bookingReference} (fee preserved)`,
    }),
  ]);

  return txResult;
}

export async function respondToReschedulingProposal(
  actor: SchedulingActor,
  rawInput: z.input<typeof RespondProposalSchema>
) {
  const input = RespondProposalSchema.parse(rawInput);
  await ensureClinicSchedulingSeeded(actor.clinicId);

  const propSnap = await clinicSubcollection(
    actor.clinicId,
    "reschedulingProposals"
  )
    .doc(input.proposalId)
    .get();
  if (!propSnap.exists) {
    throw new SchedulingStateError("PROPOSAL_NOT_FOUND", "Proposal not found.", 404);
  }
  const proposal = serializeDoc<ReschedulingProposal>(
    propSnap.id,
    propSnap.data() ?? {}
  );
  const extraIds =
    mapAuthRoleToUserRole(actor.role) === "patient"
      ? await getAuthorizedPatientIds(actor)
      : [];
  assertCanAccessAppointment(
    actor,
    {
      clinicId: proposal.clinicId,
      patientId: proposal.patientId,
      doctorId: proposal.doctorId,
    },
    extraIds
  );

  if (input.decision === "accept") {
    if (!proposal.proposedSlot) {
      throw new SchedulingStateError(
        "NO_PROPOSED_SLOT",
        "No proposed replacement slot is available. Please choose another slot or contact reception.",
        400
      );
    }
    return commitSlotMoveTransaction({
      actor,
      proposalId: input.proposalId,
      targetStartAtUtc: proposal.proposedSlot.startAtUtc,
      historyAction: "reschedule_accepted",
      newProposalStatus: "accepted",
      note: input.note || "Patient accepted proposed replacement slot",
    });
  }

  if (input.decision === "choose_another") {
    if (!input.selectedStartAtUtc) {
      throw new SchedulingStateError(
        "SLOT_REQUIRED",
        "Please select an available time slot.",
        400
      );
    }
    return commitSlotMoveTransaction({
      actor,
      proposalId: input.proposalId,
      targetStartAtUtc: input.selectedStartAtUtc,
      historyAction: "reschedule_slot_chosen",
      newProposalStatus: "accepted",
      note: input.note || "Patient chose another available slot",
    });
  }

  // Reject proposed slot -> flag for receptionist intervention
  const now = nowIso();
  const aptRef = clinicSubcollection(actor.clinicId, "appointments").doc(
    proposal.appointmentId
  );
  const db = getAdminDb();
  const wb = db.batch();
  wb.update(
    propSnap.ref,
    stripUndefined({
      proposalStatus: "rejected",
      patientActionNote: input.note?.trim() || "Patient rejected proposed slot",
      patientRespondedAt: now,
      updatedAt: now,
    })
  );
  wb.update(aptRef, {
    status: "Rescheduling Pending",
    patientConfirmationStatus: "rejected",
    updatedAt: now,
  });
  const histRef = clinicSubcollection(actor.clinicId, "appointmentHistory").doc();
  wb.set(histRef, {
    id: histRef.id,
    clinicId: actor.clinicId,
    appointmentId: proposal.appointmentId,
    previousStatus: "Awaiting Patient Confirmation",
    newStatus: "Rescheduling Pending",
    action: "reschedule_rejected",
    actorId: actor.uid,
    actorName: actor.displayName,
    actorRole: actor.role,
    reason: input.note?.trim() || "Patient rejected proposed slot",
    previousStartAt: proposal.originalStartAt,
    at: now,
  });
  await wb.commit();

  await Promise.all([
    writeClinicNotification({
      clinicId: actor.clinicId,
      recipientType: "clinic",
      recipientId: "reception_desk",
      appointmentId: proposal.appointmentId,
      bookingReference: proposal.bookingReference,
      title: "Patient Rejected Proposed Slot",
      message: `${proposal.patientName} declined the proposed slot for ${proposal.bookingReference}. Receptionist follow-up required.`,
      eventType: "reschedule_rejected",
    }),
    writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.uid,
      actorName: actor.displayName,
      role: mapAuthRoleToUserRole(actor.role),
      action: "rescheduling.rejected",
      entityType: "Appointment",
      entityId: proposal.appointmentId,
      patientId: proposal.patientId,
      reason: input.note,
      summary: `Patient rejected proposed slot for ${proposal.bookingReference}`,
    }),
  ]);

  return {
    rejected: true,
    proposal: {
      ...proposal,
      proposalStatus: "rejected" as const,
      patientActionNote: input.note?.trim() || "Patient rejected proposed slot",
      patientRespondedAt: now,
      updatedAt: now,
    },
  };
}

// ==========================================
// 6. Receptionist Manual Propose & Resolve
// ==========================================

export async function receptionistProposeNewSlot(
  actor: SchedulingActor,
  rawInput: z.input<typeof ReceptionistProposeSchema>
) {
  const input = ReceptionistProposeSchema.parse(rawInput);
  await ensureClinicSchedulingSeeded(actor.clinicId);
  const role = mapAuthRoleToUserRole(actor.role);
  if (role === "patient") {
    throw new SchedulingStateError("FORBIDDEN", "Staff authorization required.", 403);
  }

  const propSnap = await clinicSubcollection(
    actor.clinicId,
    "reschedulingProposals"
  )
    .doc(input.proposalId)
    .get();
  if (!propSnap.exists) {
    throw new SchedulingStateError("PROPOSAL_NOT_FOUND", "Proposal not found.", 404);
  }
  const proposal = serializeDoc<ReschedulingProposal>(
    propSnap.id,
    propSnap.data() ?? {}
  );
  assertDoctorOrStaffOwnership(actor, proposal.doctorId);

  const startDt = new Date(input.proposedStartAtUtc);
  if (Number.isNaN(startDt.getTime())) {
    throw new SchedulingStateError("INVALID_SLOT", "Invalid slot timestamp.", 400);
  }
  const tz = proposal.clinicTimezone || DEFAULT_CLINIC_TIMEZONE;
  const endAt = new Date(
    startDt.getTime() + proposal.durationMin * 60_000
  ).toISOString();
  const bufferedEndAt = new Date(
    startDt.getTime() + (proposal.durationMin + proposal.bufferAfterMin) * 60_000
  ).toISOString();
  const localDate = formatDateInTz(startDt, tz);
  const localTimeLabel = formatTime12InTz(startDt, tz);
  const slotKey = buildDeterministicSlotKey({
    clinicId: actor.clinicId,
    branchId: proposal.branchId,
    doctorId: proposal.doctorId,
    startAtUtc: startDt.toISOString(),
  });
  const now = nowIso();

  const proposedSlot = {
    startAtUtc: startDt.toISOString(),
    endAtUtc: endAt,
    bufferedEndAtUtc: bufferedEndAt,
    localDate,
    localTimeLabel,
    slotKey,
    branchId: proposal.branchId,
    branchName: proposal.branchName,
  };

  const message = `Reception proposed a new slot for ${proposal.bookingReference} with ${proposal.doctorName}: ${localDate} at ${localTimeLabel}. Please review and accept or pick another slot.`;
  const channelStatuses = await dispatchReschedulingNotifications({
    recipientEmail: proposal.patientEmail,
    recipientMobile: proposal.patientMobile,
    subject: `New Appointment Time Proposed (${proposal.bookingReference})`,
    message,
    nowIso: now,
    hooks: {
      writeInApp: async () => {
        await writeClinicNotification({
          clinicId: actor.clinicId,
          recipientType: "patient",
          recipientId: proposal.patientId,
          appointmentId: proposal.appointmentId,
          bookingReference: proposal.bookingReference,
          title: "New Replacement Slot Proposed",
          message,
          eventType: "reschedule_proposed",
        });
      },
    },
  });

  await propSnap.ref.update(
    stripUndefined({
      proposedSlot,
      proposalStatus: "pending_patient_confirmation",
      receptionistNote: input.note?.trim() || "Manually proposed by reception",
      channelStatuses,
      updatedAt: now,
    })
  );
  await clinicSubcollection(actor.clinicId, "appointments")
    .doc(proposal.appointmentId)
    .update({
      status: "Awaiting Patient Confirmation",
      patientConfirmationStatus: "pending",
      updatedAt: now,
    });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.uid,
    actorName: actor.displayName,
    role,
    action: "rescheduling.manual_slot_proposed",
    entityType: "ReschedulingProposal",
    entityId: proposal.id,
    patientId: proposal.patientId,
    reason: input.note,
    summary: `Reception proposed ${localDate} ${localTimeLabel} for ${proposal.bookingReference}`,
  });

  return {
    proposal: {
      ...proposal,
      proposedSlot,
      proposalStatus: "pending_patient_confirmation" as const,
      channelStatuses,
      updatedAt: now,
    },
  };
}

export async function receptionistResolveProposal(
  actor: SchedulingActor,
  rawInput: z.input<typeof ReceptionistResolveSchema>
) {
  const input = ReceptionistResolveSchema.parse(rawInput);
  await ensureClinicSchedulingSeeded(actor.clinicId);
  const role = mapAuthRoleToUserRole(actor.role);
  if (role === "patient") {
    throw new SchedulingStateError("FORBIDDEN", "Staff authorization required.", 403);
  }

  if (input.outcome === "rescheduled") {
    if (!input.resolvedStartAtUtc) {
      throw new SchedulingStateError(
        "SLOT_REQUIRED",
        "Select a confirmed replacement slot to resolve as rescheduled.",
        400
      );
    }
    return commitSlotMoveTransaction({
      actor,
      proposalId: input.proposalId,
      targetStartAtUtc: input.resolvedStartAtUtc,
      historyAction: "receptionist_manual_reschedule",
      newProposalStatus: "manually_resolved",
      note: input.contactNote || "Manually resolved by reception with patient consent",
      isReceptionistResolution: true,
    });
  }

  const propSnap = await clinicSubcollection(
    actor.clinicId,
    "reschedulingProposals"
  )
    .doc(input.proposalId)
    .get();
  if (!propSnap.exists) {
    throw new SchedulingStateError("PROPOSAL_NOT_FOUND", "Proposal not found.", 404);
  }
  const proposal = serializeDoc<ReschedulingProposal>(
    propSnap.id,
    propSnap.data() ?? {}
  );
  assertDoctorOrStaffOwnership(actor, proposal.doctorId);

  const now = nowIso();
  if (input.outcome === "contacted") {
    await propSnap.ref.update(
      stripUndefined({
        receptionistNote: input.contactNote?.trim() || "Patient contacted by reception",
        updatedAt: now,
      })
    );
    return { updated: true };
  }

  // outcome === "cancelled"
  const db = getAdminDb();
  const wb = db.batch();
  wb.update(
    propSnap.ref,
    stripUndefined({
      proposalStatus: "manually_resolved",
      receptionistNote: input.contactNote?.trim() || "Cancelled by reception during rescheduling",
      resolvedById: actor.uid,
      resolvedByName: actor.displayName,
      resolvedAt: now,
      updatedAt: now,
    })
  );
  const aptRef = clinicSubcollection(actor.clinicId, "appointments").doc(
    proposal.appointmentId
  );
  const aptSnap = await aptRef.get();
  if (aptSnap.exists) {
    const apt = serializeDoc<AppointmentRecord>(aptSnap.id, aptSnap.data() ?? {});
    wb.update(aptRef, {
      status: "Cancelled",
      cancelledAt: now,
      cancelledById: actor.uid,
      cancellationReason: input.contactNote?.trim() || proposal.unavailabilityReason,
      updatedAt: now,
    });
    wb.set(
      clinicSubcollection(actor.clinicId, "bookingLocks").doc(apt.lockId),
      { status: "released", updatedAt: now },
      { merge: true }
    );
    const histRef = clinicSubcollection(actor.clinicId, "appointmentHistory").doc();
    wb.set(histRef, {
      id: histRef.id,
      clinicId: actor.clinicId,
      appointmentId: apt.id,
      previousStatus: apt.status,
      newStatus: "Cancelled",
      action: "cancelled",
      actorId: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      reason: input.contactNote?.trim() || proposal.unavailabilityReason,
      at: now,
    });
  }
  await wb.commit();
  return { updated: true, cancelled: true };
}
