import {
  computeSlotsForDate,
  intervalsOverlap,
} from "@/lib/scheduling/availability";
import {
  addDaysToYmd,
  DEFAULT_CLINIC_TIMEZONE,
  formatDateInTz,
  formatTime12InTz,
  zonedDateTimeToUtc,
} from "@/lib/scheduling/timezone";
import type {
  AppointmentRecord,
  AppointmentTypeConfig,
  BookingLock,
  ClinicBranch,
  DoctorAvailability,
  DoctorLeave,
  ProposedSlotOption,
  UnavailabilityReasonCategory,
} from "@/types/scheduling";

export const UNAVAILABILITY_REASON_LABELS: Record<
  UnavailabilityReasonCategory,
  string
> = {
  medical_emergency: "Medical emergency",
  personal_emergency: "Personal emergency",
  planned_leave: "Planned leave",
  clinic_closure: "Clinic closure",
  other: "Other",
};

export interface UnavailabilityWindowInput {
  clinicId: string;
  doctorId: string;
  branchId?: string;
  startDate: string; // YYYY-MM-DD in clinic timezone
  endDate: string; // YYYY-MM-DD in clinic timezone
  allDay: boolean;
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  reasonCategory: UnavailabilityReasonCategory;
  internalNote?: string;
  isEmergency: boolean;
}

export function formatUnavailabilityReason(
  category: UnavailabilityReasonCategory,
  internalNote?: string
): string {
  const base = UNAVAILABILITY_REASON_LABELS[category] ?? "Doctor unavailability";
  const note = internalNote?.trim();
  return note ? `${base} — ${note}` : base;
}

export function buildUnavailabilityIdempotencyKey(params: {
  clinicId: string;
  doctorId: string;
  branchId?: string;
  startDate: string;
  endDate: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
  reasonCategory: UnavailabilityReasonCategory;
}): string {
  const scope = params.branchId || "all";
  const hrs = params.allDay
    ? "allday"
    : `${params.startTime || "00:00"}-${params.endTime || "23:59"}`;
  return `unavail__${params.clinicId}__${params.doctorId}__${scope}__${params.startDate}__${params.endDate}__${hrs}__${params.reasonCategory}`;
}

export function isAppointmentEligibleForUnavailability(
  apt: AppointmentRecord
): boolean {
  return (
    apt.status !== "Completed" &&
    apt.status !== "Cancelled" &&
    apt.status !== "No Show" &&
    apt.status !== "In Consultation"
  );
}

/**
 * Identifies all appointments for a doctor that overlap an unavailability period.
 * Excludes Completed, Cancelled, No Show, In Consultation, and unrelated doctors/branches.
 */
export function identifyAffectedAppointments(params: {
  appointments: AppointmentRecord[];
  window: UnavailabilityWindowInput;
  timezone?: string;
}): AppointmentRecord[] {
  const { appointments, window } = params;
  const tz = params.timezone || DEFAULT_CLINIC_TIMEZONE;

  const affected = appointments.filter((apt) => {
    if (apt.clinicId !== window.clinicId) return false;
    if (apt.doctorId !== window.doctorId) return false;
    if (window.branchId && apt.branchId !== window.branchId) return false;
    if (!isAppointmentEligibleForUnavailability(apt)) return false;

    if (apt.localDate < window.startDate || apt.localDate > window.endDate) {
      return false;
    }

    if (window.allDay) {
      return true;
    }

    if (!window.startTime || !window.endTime) {
      return true;
    }

    const aptTz = apt.clinicTimezone || tz;
    const blockStartMs = zonedDateTimeToUtc(
      apt.localDate,
      window.startTime,
      aptTz
    ).getTime();
    const blockEndMs = zonedDateTimeToUtc(
      apt.localDate,
      window.endTime,
      aptTz
    ).getTime();
    const aptStartMs = new Date(apt.startAt).getTime();
    const aptEndMs = new Date(apt.endAt).getTime();
    return intervalsOverlap(aptStartMs, aptEndMs, blockStartMs, blockEndMs);
  });

  // Sort chronologically so earlier appointments get the earliest alternative slots
  return affected.sort((a, b) => a.startAt.localeCompare(b.startAt));
}

export interface BatchCandidateReservation {
  branchId: string;
  doctorId: string;
  startAt: string;
  endAt: string;
  bufferedEndAt: string;
}

/**
 * Finds earliest suitable replacement slots for a single affected appointment,
 * respecting doctor availability, clinic hours, buffer times, existing bookings,
 * active leaves (including the newly requested block), and slots already reserved
 * for earlier appointments in the same rescheduling batch.
 *
 * Never assigns to another doctor unless explicitly opted in.
 */
export function findAlternativeSlotsForAppointment(params: {
  clinicId: string;
  appointment: AppointmentRecord;
  branch: ClinicBranch;
  availability: DoctorAvailability;
  appointmentType?: AppointmentTypeConfig;
  existingLeaves: DoctorLeave[];
  proposedLeave: DoctorLeave;
  activeLocks: Array<{
    startAt: string;
    endAt: string;
    bufferedEndAt?: string;
    roomId?: string;
    status?: string;
    appointmentId?: string;
  }>;
  batchReservations?: BatchCandidateReservation[];
  searchFromDate?: string;
  maxSearchDays?: number;
  maxAlternatives?: number;
  nowUtc?: Date;
  allowDoctorSubstitution?: boolean;
}): {
  proposedSlot: ProposedSlotOption | null;
  alternativeSlots: ProposedSlotOption[];
  needsReceptionist: boolean;
} {
  const tz = params.branch.timezone || params.appointment.clinicTimezone || DEFAULT_CLINIC_TIMEZONE;
  const now = params.nowUtc ?? new Date();
  const todayInTz = formatDateInTz(now, tz);
  const maxDays = Math.min(
    params.maxSearchDays ?? 21,
    Math.max(1, params.availability.advanceBookingDays || 45)
  );
  const maxAlts = Math.max(1, params.maxAlternatives ?? 6);

  const startSearch =
    params.searchFromDate && params.searchFromDate >= todayInTz
      ? params.searchFromDate
      : params.proposedLeave.startDate >= todayInTz
        ? params.proposedLeave.startDate
        : todayInTz;

  const typeConfig: AppointmentTypeConfig = params.appointmentType ?? {
    id: params.appointment.appointmentTypeId,
    clinicId: params.clinicId,
    name: params.appointment.appointmentTypeName,
    description: "",
    durationMin: params.appointment.durationMin || params.availability.defaultDurationMin || 30,
    bufferAfterMin: params.appointment.bufferAfterMin ?? params.availability.bufferMin ?? 0,
    consultationModes: ["In-clinic", "Online"],
    eligibleDoctorIds: [params.appointment.doctorId],
    branchIds: [params.branch.id],
    active: true,
    updatedAt: now.toISOString(),
  };

  const allLeaves = [
    ...params.existingLeaves.filter((l) => l.active),
    params.proposedLeave,
  ];

  const batchLocks = (params.batchReservations ?? [])
    .filter(
      (r) =>
        r.doctorId === params.appointment.doctorId &&
        r.branchId === params.branch.id
    )
    .map((r) => ({
      startAt: r.startAt,
      endAt: r.endAt,
      bufferedEndAt: r.bufferedEndAt,
      status: "active",
    }));

  const blockingIntervals = [
    ...params.activeLocks.filter(
      (l) =>
        l.status !== "released" &&
        l.appointmentId !== params.appointment.id
    ),
    ...batchLocks,
  ];

  const candidates: ProposedSlotOption[] = [];

  for (let offset = 0; offset < maxDays && candidates.length < maxAlts; offset++) {
    const dateYmd = addDaysToYmd(startSearch, offset);
    const computed = computeSlotsForDate({
      clinicId: params.clinicId,
      branch: params.branch,
      doctorId: params.appointment.doctorId,
      availability: params.availability,
      appointmentType: typeConfig,
      leaves: allLeaves,
      activeLocksOrAppointments: blockingIntervals,
      dateYmd,
      nowUtc: now,
      roomId: params.appointment.roomId,
    });

    for (const slot of computed.slots) {
      if (!slot.available) continue;
      // Avoid proposing the exact original slot being vacated
      if (slot.startAtUtc === params.appointment.startAt) continue;

      const startDt = new Date(slot.startAtUtc);
      candidates.push({
        startAtUtc: slot.startAtUtc,
        endAtUtc: slot.endAtUtc,
        bufferedEndAtUtc: slot.bufferedEndAtUtc,
        localDate: formatDateInTz(startDt, tz),
        localTimeLabel: formatTime12InTz(startDt, tz),
        slotKey: slot.slotKey,
        branchId: params.branch.id,
        branchName: params.branch.name,
      });

      if (candidates.length >= maxAlts) break;
    }
  }

  return {
    proposedSlot: candidates[0] ?? null,
    alternativeSlots: candidates,
    needsReceptionist: candidates.length === 0,
  };
}

/**
 * Generates conflict preview & smart replacement proposals across all affected appointments
 * in chronological order without double-proposing the same slot.
 */
export function buildReschedulingPlan(params: {
  clinicId: string;
  window: UnavailabilityWindowInput;
  leavePreview: DoctorLeave;
  appointments: AppointmentRecord[];
  branchesById: Map<string, ClinicBranch>;
  availabilitiesByBranch: Map<string, DoctorAvailability>;
  appointmentTypesById: Map<string, AppointmentTypeConfig>;
  existingLeaves: DoctorLeave[];
  activeLocks: BookingLock[];
  maxSearchDays?: number;
  nowUtc?: Date;
}) {
  const affected = identifyAffectedAppointments({
    appointments: params.appointments,
    window: params.window,
  });

  const batchReservations: BatchCandidateReservation[] = [];

  const items = affected.map((apt) => {
    const branch = params.branchesById.get(apt.branchId);
    const availability = params.availabilitiesByBranch.get(apt.branchId);
    const aptType = params.appointmentTypesById.get(apt.appointmentTypeId);

    if (!branch || !availability) {
      return {
        appointment: apt,
        proposedSlot: null,
        alternativeSlots: [] as ProposedSlotOption[],
        needsReceptionist: true,
      };
    }

    const branchLocks = params.activeLocks.filter((l) => l.branchId === branch.id);
    const result = findAlternativeSlotsForAppointment({
      clinicId: params.clinicId,
      appointment: apt,
      branch,
      availability,
      appointmentType: aptType,
      existingLeaves: params.existingLeaves,
      proposedLeave: params.leavePreview,
      activeLocks: branchLocks,
      batchReservations,
      maxSearchDays: params.maxSearchDays,
      nowUtc: params.nowUtc,
      allowDoctorSubstitution: false,
    });

    if (result.proposedSlot) {
      batchReservations.push({
        branchId: result.proposedSlot.branchId,
        doctorId: apt.doctorId,
        startAt: result.proposedSlot.startAtUtc,
        endAt: result.proposedSlot.endAtUtc,
        bufferedEndAt: result.proposedSlot.bufferedEndAtUtc,
      });
    }

    return {
      appointment: apt,
      proposedSlot: result.proposedSlot,
      alternativeSlots: result.alternativeSlots,
      needsReceptionist: result.needsReceptionist,
    };
  });

  return {
    affectedCount: items.length,
    proposedCount: items.filter((i) => i.proposedSlot !== null).length,
    needsInterventionCount: items.filter((i) => i.needsReceptionist).length,
    items,
  };
}
