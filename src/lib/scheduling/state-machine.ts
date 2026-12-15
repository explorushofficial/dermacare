import type { AppointmentStatus } from "@/types/scheduling";

export const VALID_APPOINTMENT_TRANSITIONS: Record<
  AppointmentStatus,
  readonly AppointmentStatus[]
> = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Checked In", "Cancelled", "No Show"],
  "Checked In": ["In Consultation", "Cancelled", "No Show"],
  "In Consultation": ["Completed"],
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
  return status === "Pending" || status === "Confirmed" || status === "Checked In";
}

export function canCancelStatus(status: AppointmentStatus): boolean {
  return status === "Pending" || status === "Confirmed" || status === "Checked In";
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
