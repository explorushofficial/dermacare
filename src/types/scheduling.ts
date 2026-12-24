import type { UserRole } from "@/config/permissions";
import type { AuthRole } from "@/lib/clinic-roles";

export type TimestampIso = string;

export type AppointmentStatus =
  | "Pending"
  | "Confirmed"
  | "Checked In"
  | "In Consultation"
  | "Completed"
  | "Cancelled"
  | "No Show"
  | "Affected by Doctor Unavailability"
  | "Rescheduling Pending"
  | "Rescheduled"
  | "Awaiting Patient Confirmation";

export type UnavailabilityReasonCategory =
  | "medical_emergency"
  | "personal_emergency"
  | "planned_leave"
  | "clinic_closure"
  | "other";

export type NotificationChannel = "in_app" | "email" | "sms" | "whatsapp";

export type NotificationDeliveryStatus =
  | "delivered"
  | "queued_pending_provider"
  | "unavailable"
  | "failed";

export interface NotificationChannelOutcome {
  channel: NotificationChannel;
  status: NotificationDeliveryStatus;
  detail: string;
  attemptedAt: TimestampIso;
}

export type ReschedulingProposalStatus =
  | "pending_patient_confirmation"
  | "accepted"
  | "rejected"
  | "choose_another"
  | "needs_receptionist"
  | "manually_resolved"
  | "availability_restored";

export interface ProposedSlotOption {
  startAtUtc: TimestampIso;
  endAtUtc: TimestampIso;
  bufferedEndAtUtc: TimestampIso;
  localDate: string;
  localTimeLabel: string;
  slotKey: string;
  branchId: string;
  branchName: string;
}

export interface ReschedulingProposal {
  id: string;
  clinicId: string;
  batchId: string;
  leaveId: string;
  appointmentId: string;
  bookingReference: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  patientMobile: string;
  patientEmail?: string;
  doctorId: string;
  doctorName: string;
  branchId: string;
  branchName: string;
  clinicTimezone: string;
  appointmentTypeId: string;
  appointmentTypeName: string;
  durationMin: number;
  bufferAfterMin: number;
  originalStartAt: TimestampIso;
  originalEndAt: TimestampIso;
  originalLocalDate: string;
  originalLocalTimeLabel: string;
  originalFeePaise?: number;
  unavailabilityReasonCategory: UnavailabilityReasonCategory;
  unavailabilityReason: string;
  isEmergency: boolean;
  proposedSlot?: ProposedSlotOption | null;
  alternativeSlots: ProposedSlotOption[];
  substituteDoctorId?: string;
  proposalStatus: ReschedulingProposalStatus;
  patientActionNote?: string;
  patientRespondedAt?: TimestampIso;
  receptionistNote?: string;
  resolvedById?: string;
  resolvedByName?: string;
  resolvedAt?: TimestampIso;
  finalStartAt?: TimestampIso;
  finalLocalDate?: string;
  finalLocalTimeLabel?: string;
  channelStatuses: NotificationChannelOutcome[];
  createdById: string;
  createdByName: string;
  createdByRole: string;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
}

export interface ReschedulingBatch {
  id: string;
  clinicId: string;
  leaveId: string;
  doctorId: string;
  doctorName: string;
  branchId?: string;
  idempotencyKey: string;
  startDate: string;
  endDate: string;
  startTime?: string;
  endTime?: string;
  reasonCategory: UnavailabilityReasonCategory;
  reason: string;
  internalNote?: string;
  isEmergency: boolean;
  affectedAppointmentIds: string[];
  proposedCount: number;
  needsInterventionCount: number;
  status: "active" | "restored";
  createdById: string;
  createdByName: string;
  createdByRole: string;
  createdAt: TimestampIso;
  restoredAt?: TimestampIso;
}

export interface NotificationDeliveryLog {
  id: string;
  clinicId: string;
  proposalId?: string;
  appointmentId: string;
  bookingReference: string;
  patientId: string;
  recipientType: "patient" | "doctor" | "clinic";
  eventType: string;
  channelStatuses: NotificationChannelOutcome[];
  summary: string;
  createdAt: TimestampIso;
}

export type ConsultationMode = "In-clinic" | "Online" | "Walk-In";

export interface ClinicBranch {
  id: string;
  clinicId: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  timezone: string; // e.g. "Asia/Kolkata"
  operatingHours: {
    start: string; // "09:30"
    end: string; // "19:30"
    openDays: number[]; // 0 (Sun) - 6 (Sat)
  };
  rooms: string[];
  active: boolean;
}

export interface SchedulingDoctor {
  id: string;
  clinicId: string;
  slug: string;
  userId?: string;
  displayName: string;
  initials: string;
  qualifications: string[];
  specializations: string[];
  registrationNo?: string;
  verificationStatus: "verified" | "pending";
  branchIds: string[];
  consultationModes: ("In-clinic" | "Online")[];
  feePaise?: number;
  photoUrl?: string;
  active: boolean;
}

export interface AppointmentTypeConfig {
  id: string;
  clinicId: string;
  name: string;
  description: string;
  durationMin: number;
  bufferAfterMin: number;
  consultationModes: ("In-clinic" | "Online")[];
  pricePaise?: number;
  preparationInstructions?: string;
  requiresRoom?: boolean;
  eligibleDoctorIds: string[];
  branchIds: string[];
  active: boolean;
  updatedAt: TimestampIso;
}

export interface ShiftWindow {
  start: string; // "09:00"
  end: string; // "13:00"
}

export interface DayAvailabilityRule {
  dayOfWeek: number; // 0 (Sun) - 6 (Sat)
  enabled: boolean;
  branchId: string;
  shifts: ShiftWindow[];
  breaks: Array<{ label: string; start: string; end: string }>;
}

export interface DoctorAvailability {
  id: string; // `${doctorId}__${branchId}` or `${doctorId}`
  clinicId: string;
  doctorId: string;
  branchId: string;
  slotIntervalMin: number;
  defaultDurationMin: number;
  bufferMin: number;
  advanceBookingDays: number;
  minBookingNoticeMin: number;
  maxDailyAppointments: number;
  weeklyRules: DayAvailabilityRule[];
  updatedAt: TimestampIso;
  updatedById: string;
}

export type DoctorLeaveType =
  | "full_day"
  | "partial_day"
  | "vacation"
  | "emergency"
  | "blocked_slot";

export interface DoctorLeave {
  id: string;
  clinicId: string;
  doctorId: string;
  branchId?: string;
  type: DoctorLeaveType;
  startDate: string; // YYYY-MM-DD in clinic TZ
  endDate: string; // YYYY-MM-DD in clinic TZ
  startTime?: string; // "14:00" for partial_day / blocked_slot
  endTime?: string; // "16:00"
  reason: string;
  reasonCategory?: UnavailabilityReasonCategory;
  internalNote?: string;
  isEmergency?: boolean;
  idempotencyKey?: string;
  reschedulingBatchId?: string;
  createdById: string;
  createdAt: TimestampIso;
  active: boolean;
  restoredAt?: TimestampIso;
}

export interface PatientRecord {
  id: string;
  clinicId: string;
  patientCode: string;
  fullName: string;
  mobile: string;
  normalizedMobile: string;
  email?: string;
  dob?: string;
  gender?: "Female" | "Male" | "Other" | "Prefer not to say";
  assignedDoctorId?: string;
  assignedDoctorName?: string;
  allergies: string[];
  medicalHistorySummary?: string;
  communicationConsent: boolean;
  userId?: string;
  status: "Active" | "Inactive";
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
}

export interface AppointmentRecord {
  id: string;
  clinicId: string;
  branchId: string;
  branchName: string;
  clinicTimezone: string;
  bookingReference: string;
  patientId: string;
  patientCode: string;
  patientName: string;
  patientMobile: string;
  doctorId: string;
  doctorName: string;
  appointmentTypeId: string;
  appointmentTypeName: string;
  consultationMode: ConsultationMode;
  roomId?: string;
  startAt: TimestampIso; // UTC ISO
  endAt: TimestampIso; // UTC ISO
  durationMin: number;
  bufferAfterMin: number;
  localDate: string; // YYYY-MM-DD in clinic TZ
  localTimeLabel: string; // e.g. "10:30 AM"
  feePaise?: number;
  status: AppointmentStatus;
  tokenNo?: string;
  isWalkIn: boolean;
  overrideReason?: string;
  bookingNotes?: string;
  policyAcceptedAt?: TimestampIso;
  lockId: string;
  idempotencyKey?: string;
  rescheduleCount: number;
  reschedulingProposalId?: string;
  originalStartAt?: TimestampIso;
  originalLocalDate?: string;
  originalLocalTimeLabel?: string;
  unavailabilityReasonCategory?: UnavailabilityReasonCategory;
  unavailabilityReason?: string;
  patientConfirmationStatus?: "pending" | "accepted" | "rejected" | "choose_another";
  consultationStartedAt?: TimestampIso;
  completedAt?: TimestampIso;
  cancelledAt?: TimestampIso;
  cancelledById?: string;
  cancellationReason?: string;
  createdById: string;
  createdByRole: string;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
}

export interface BookingLock {
  id: string; // Deterministic slot key
  clinicId: string;
  branchId: string;
  doctorId: string;
  roomId?: string;
  appointmentId: string;
  startAt: TimestampIso;
  endAt: TimestampIso;
  bufferedEndAt: TimestampIso;
  status: "active" | "hold" | "released";
  expiresAt?: TimestampIso;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
}

export interface AppointmentHistoryEntry {
  id: string;
  clinicId: string;
  appointmentId: string;
  previousStatus: AppointmentStatus | "None";
  newStatus: AppointmentStatus;
  action:
    | "booked"
    | "confirmed"
    | "checked_in"
    | "started_consultation"
    | "completed"
    | "cancelled"
    | "marked_no_show"
    | "rescheduled"
    | "walkin_created"
    | "marked_unavailable"
    | "reschedule_proposed"
    | "reschedule_accepted"
    | "reschedule_rejected"
    | "reschedule_slot_chosen"
    | "receptionist_manual_reschedule"
    | "doctor_availability_restored";
  actorId: string;
  actorName: string;
  actorRole: string;
  reason?: string;
  previousStartAt?: TimestampIso;
  newStartAt?: TimestampIso;
  at: TimestampIso;
}

export interface QueueEntry {
  id: string;
  clinicId: string;
  branchId: string;
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  doctorId: string;
  doctorName: string;
  localDate: string;
  tokenNo: string;
  roomId?: string;
  status: "Waiting" | "Checked In" | "In Consultation" | "Completed" | "Removed";
  priority: "Normal" | "Urgent" | "Walk-In";
  checkedInAt: TimestampIso;
  calledAt?: TimestampIso;
  completedAt?: TimestampIso;
  removeReason?: string;
}

export interface ReminderJob {
  id: string;
  clinicId: string;
  appointmentId: string;
  patientId: string;
  channel: "in_app" | "email" | "sms" | "whatsapp";
  intervalLabel: "24h_before" | "2h_before" | "custom";
  scheduledFor: TimestampIso;
  status:
    | "scheduled"
    | "queued_pending_provider"
    | "blocked_no_consent"
    | "cancelled"
    | "sent";
  consentVerified: boolean;
  idempotencyKey: string;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
}

export interface WaitlistEntry {
  id: string;
  clinicId: string;
  branchId: string;
  doctorId: string;
  appointmentTypeId: string;
  preferredDate: string; // YYYY-MM-DD
  patientId: string;
  patientName: string;
  patientMobile: string;
  status: "waiting" | "notified_slot_open" | "booked" | "cancelled";
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
}

export interface SchedulingSettings {
  id: "config";
  clinicId: string;
  cancellationWindowHours: number;
  rescheduleWindowHours: number;
  advanceBookingDays: number;
  minBookingNoticeMin: number;
  allowWalkInOverride: boolean;
  queueTokenPrefix: string;
  reminderIntervals: Array<"24h_before" | "2h_before">;
  rooms: Array<{ id: string; name: string; branchId: string; active: boolean }>;
  updatedAt: TimestampIso;
  updatedById: string;
}

export interface SchedulingActor {
  uid: string;
  clinicId: string;
  role: UserRole | AuthRole;
  displayName: string;
  email: string;
  patientId?: string;
  doctorId?: string;
  branchIds?: string[];
}

export interface AppNotification {
  id: string;
  clinicId: string;
  recipientType: "doctor" | "patient" | "clinic";
  recipientId: string;
  appointmentId: string;
  bookingReference: string;
  title: string;
  message: string;
  eventType:
    | "booked"
    | "confirmed"
    | "rejected"
    | "cancelled"
    | "rescheduled"
    | "completed"
    | "unavailability_notice"
    | "reschedule_proposed"
    | "reschedule_accepted"
    | "reschedule_rejected"
    | "needs_receptionist"
    | "availability_restored";
  read: boolean;
  createdAt: TimestampIso;
}
