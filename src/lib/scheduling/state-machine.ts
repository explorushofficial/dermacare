import type { AppointmentStatus } from "@/types/scheduling";

export const VALID_APPOINTMENT_TRANSITIONS: Record<
  AppointmentStatus,
  readonly AppointmentStatus[]
> = {
  Pending: [
    "Confirmed",
    "Cancelled",
    "Affected by Doctor Unavailability",
    "Rescheduling Pending",
    "Awaiting Patient Confirmation",
  ],
  Confirmed: [
    "Checked In",
    "Cancelled",
    "No Show",
    "Affected by Doctor Unavailability",
    "Rescheduling Pending",
    "Awaiting Patient Confirmation",
  ],
  "Checked In": ["In Consultation", "Cancelled", "No Show"],
  "In Consultation": ["Completed"],
  "Affected by Doctor Unavailability": [
    "Rescheduling Pending",
    "Awaiting Patient Confirmation",
    "Rescheduled",
    "Confirmed",
    "Cancelled",
  ],
  "Rescheduling Pending": [
    "Awaiting Patient Confirmation",
    "Rescheduled",
    "Confirmed",
    "Cancelled",
  ],
  "Awaiting Patient Confirmation": [
    "Rescheduled",
    "Confirmed",
    "Rescheduling Pending",
    "Cancelled",
  ],
  Rescheduled: [
    "Confirmed",
    "Checked In",
    "Cancelled",
    "No Show",
    "Affected by Doctor Unavailability",
    "Rescheduling Pending",
    "Awaiting Patient Confirmation",
  ],
  Completed: [],
  Cancelled: [],
  "No Show": [],
};

export function isValidAppointmentTransition(
  fromStatus: AppointmentStatus,
  toStatus: AppointmentStatus
): boolean {
  const allowed = VALID_APPOINTMENT_TRANSITIONS[fromStatus] ?? [];
  return allowed.includes(toStatus);
}

export function assertValidAppointmentTransition(
  fromStatus: AppointmentStatus,
  toStatus: AppointmentStatus
): void {
  if (fromStatus === toStatus) {
    throw new SchedulingStateError(
      "NO_OP_TRANSITION",
      `Appointment is already in '${toStatus}' status.`,
      409
    );
  }
  if (!isValidAppointmentTransition(fromStatus, toStatus)) {
    throw new SchedulingStateError(
      "INVALID_STATUS_TRANSITION",
      `Transition from '${fromStatus}' to '${toStatus}' is not permitted.`,
      409
    );
  }
}

export function isSlotLockReleasedStatus(status: AppointmentStatus): boolean {
  return status === "Cancelled" || status === "No Show";
}

export function canRescheduleStatus(status: AppointmentStatus): boolean {
  return (
    status === "Pending" ||
    status === "Confirmed" ||
    status === "Checked In" ||
    status === "Affected by Doctor Unavailability" ||
    status === "Rescheduling Pending" ||
    status === "Awaiting Patient Confirmation" ||
    status === "Rescheduled"
  );
}

export function canCancelStatus(status: AppointmentStatus): boolean {
  return (
    status === "Pending" ||
    status === "Confirmed" ||
    status === "Checked In" ||
    status === "Affected by Doctor Unavailability" ||
    status === "Rescheduling Pending" ||
    status === "Awaiting Patient Confirmation" ||
    status === "Rescheduled"
  );
}

export function isAffectedByUnavailabilityStatus(
  status: AppointmentStatus
): boolean {
  return (
    status === "Affected by Doctor Unavailability" ||
    status === "Rescheduling Pending" ||
    status === "Awaiting Patient Confirmation"
  );
}

export class SchedulingStateError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "SchedulingStateError";
  }
}
