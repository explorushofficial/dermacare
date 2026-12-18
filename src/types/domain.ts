import type { Permission, UserRole } from "@/config/permissions";

export type TimestampIso = string;

export interface Clinic {
  id: string;
  name: string;
  slug: string;
  phone: string;
  email: string;
  gstin?: string;
  timezone: string;
  status: "active" | "suspended";
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface Branch {
  id: string;
  clinicId: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  workingHours: string;
  isPrimary: boolean;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface ClinicMembership {
  id: string;
  userId: string;
  clinicId: string;
  branchIds: string[];
  role: UserRole;
  displayName: string;
  email: string;
  patientId?: string;
  doctorId?: string;
  permissionsOverride?: Permission[];
  status: "active" | "invited" | "suspended";
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface UserProfile {
  id: string; // Firebase Auth UID
  email: string;
  displayName: string;
  role?: "patient" | "doctor" | UserRole;
  staffRole?: UserRole;
  defaultClinicId: string;
  phone?: string;
  status: "active" | "disabled";
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface Doctor {
  id: string;
  clinicId: string;
  userId?: string;
  slug: string;
  displayName: string;
  qualifications: string[];
  specializations: string[];
  registrationNo?: string;
  verificationStatus: "verified" | "pending";
  feePaise: number;
  branchIds: string[];
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface Patient {
  id: string;
  clinicId: string;
  branchId: string;
  patientCode: string;
  fullName: string;
  dob?: string;
  age?: number;
  gender: "Female" | "Male" | "Other";
  mobile: string;
  email?: string;
  assignedDoctorId: string;
  assignedDoctorName: string;
  primaryConcern?: string;
  allergies: string[];
  triggers: string[];
  medicalHistorySummary?: string;
  fitzpatrickType?: "I" | "II" | "III" | "IV" | "V" | "VI";
  communicationConsent: boolean;
  marketingConsent: boolean;
  userId?: string;
  status: "Active" | "Inactive";
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export type AppointmentStatus =
  | "Pending"
  | "Confirmed"
  | "Checked In"
  | "In Consultation"
  | "Completed"
  | "Cancelled"
  | "No Show";

export interface Appointment {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  doctorId: string;
  doctorName: string;
  startAt: TimestampIso;
  durationMin: number;
  serviceName: string;
  visitType: "In-Clinic" | "Walk-In" | "Follow-up";
  tokenNo?: string;
  status: AppointmentStatus;
  operationalNote?: string;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface Consultation {
  id: string;
  clinicId: string;
  branchId: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  chiefComplaint: string;
  visitDate: TimestampIso;
  hpiNotes?: string;
  assessment?: string;
  recommendedTreatmentPlan?: string;
  recommendedFollowUpDays?: number;
  status: "draft" | "completed";
  completedAt?: TimestampIso;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface AuditLog {
  id: string;
  clinicId: string;
  actorId: string;
  actorName: string;
  role: UserRole;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  patientId?: string;
  reason?: string;
  metadata?: Record<string, unknown>;
  at: TimestampIso;
}

// ==========================================
// Feature 01 — Visual Skin Journey & Proof Engine
// ==========================================

export type ConsentPurpose =
  | "clinical_photography"
  | "marketing_publication"
  | "patient_communication";

export interface ConsentRecord {
  id: string;
  clinicId: string;
  patientId: string;
  purpose: ConsentPurpose;
  version: string;
  wording: string;
  signerName: string;
  signerRelation: "self" | "guardian";
  evidenceType: "digital_signature" | "signed_form_upload" | "in_clinic_witness";
  evidenceData?: string;
  grantedAt: TimestampIso;
  recordedById: string;
  recordedByName: string;
  status: "active" | "revoked";
  revokedAt?: TimestampIso;
  revokedById?: string;
  revocationReason?: string;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export type BodyAreaCategory = "face" | "body" | "hair";

export interface PhotoViewOption {
  id: string;
  area: BodyAreaCategory;
  key: string;
  label: string;
  active: boolean;
}

export interface ClinicPhotoViewConfig {
  id: string;
  clinicId: string;
  views: PhotoViewOption[];
  updatedAt: TimestampIso;
  updatedById: string;
}

export type PhotoApprovalStatus = "pending_approval" | "approved" | "rejected";

export interface ClinicalPhoto {
  id: string;
  clinicId: string;
  patientId: string;
  consultationId?: string;
  treatmentPlanId?: string;
  bodyArea: BodyAreaCategory;
  anatomicalView: string;
  captureDate: TimestampIso;
  uploaderId: string;
  uploaderName: string;
  photographerId: string;
  photographerName: string;
  consentRecordId: string;
  storageKey: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
  width?: number;
  height?: number;
  approvalStatus: PhotoApprovalStatus;
  approvedById?: string;
  approvedAt?: TimestampIso;
  sharedWithPatient: boolean;
  sharedAt?: TimestampIso;
  description?: string;
  archivedAt?: TimestampIso;
  archivedById?: string;
  archiveReason?: string;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export type ObservationCondition =
  | "Acne"
  | "Hyperpigmentation"
  | "Melasma"
  | "Scarring"
  | "Erythema"
  | "Dryness"
  | "Hair Thinning"
  | "Other";

export type ObservationSeverity = "Mild" | "Moderate" | "Severe";

export type AnatomicalMapType = "face" | "body";
export type AnatomicalMapView =
  | "front"
  | "left_profile"
  | "right_profile"
  | "back";

export interface ClinicalObservation {
  id: string;
  clinicId: string;
  patientId: string;
  consultationId?: string;
  treatmentPlanId?: string;
  linkedPhotoId?: string;
  mapType: AnatomicalMapType;
  mapView: AnatomicalMapView;
  regionKey: string;
  regionLabel: string;
  pinX: number; // 0..100 percentage coordinate
  pinY: number; // 0..100 percentage coordinate
  condition: ObservationCondition;
  severity: ObservationSeverity;
  description: string;
  patientNote?: string;
  sharedWithPatient?: boolean;
  observedAt: TimestampIso;
  doctorId: string;
  doctorName: string;
  version: number;
  status: "active" | "removed";
  removedReason?: string;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface AnatomicalMapRecord {
  id: string;
  clinicId: string;
  patientId: string;
  observationId: string;
  version: number;
  mapType: AnatomicalMapType;
  mapView: AnatomicalMapView;
  regionKey: string;
  regionLabel: string;
  pinX: number;
  pinY: number;
  condition: ObservationCondition;
  severity: ObservationSeverity;
  description: string;
  changeReason: string;
  editedById: string;
  editedByName: string;
  recordedAt: TimestampIso;
}

export interface PhotoComparison {
  id: string;
  clinicId: string;
  patientId: string;
  title: string;
  mode: "side_by_side" | "slider" | "two_up" | "four_up";
  bodyArea: BodyAreaCategory;
  anatomicalView: string;
  photoIds: string[];
  doctorNotes?: string;
  createdById: string;
  createdByName: string;
  approvedForPatient: boolean;
  approvedById?: string;
  approvedByName?: string;
  approvedAt?: TimestampIso;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

// ==========================================
// Feature 02 — AM/PM Skincare Routine & Smart Refill CRM
// ==========================================

export type RoutineScheduleType = "morning" | "evening" | "weekly" | "custom";
export type RoutineStatus = "draft" | "published" | "paused" | "discontinued";
export type RoutineTimeSlot = "AM" | "PM" | "Weekly" | "Custom";
export type RoutineStepFrequency = "daily" | "alternate_days" | "weekly" | "custom";

export interface SkincareProduct {
  id: string;
  clinicId: string;
  name: string;
  category: string;
  brand: string;
  sizeLabel: string;
  quantityUnits: number;
  unitLabel: "ml" | "g" | "drops" | "pumps" | "tablets" | "units";
  estimatedDailyUsage?: number;
  referenceImageUrl?: string;
  active: boolean;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface RoutineStep {
  id: string;
  productId?: string;
  productName: string;
  productCategory: string;
  brand: string;
  applicationOrder: number;
  quantityOrAmount: string;
  applicationInstructions: string;
  frequency: RoutineStepFrequency;
  durationDays?: number;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  timeSlot: RoutineTimeSlot;
  daysOfWeek: number[]; // 0 (Sun) - 6 (Sat)
  doctorNotes?: string;
  patientInstructions: string;
  referenceImageUrl?: string;
  active: boolean;
  productVolume?: number;
  unitLabel?: "ml" | "g" | "drops" | "pumps" | "tablets" | "units";
  estimatedDailyUsage?: number;
}

export interface SkincareRoutine {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  title: string;
  scheduleType: RoutineScheduleType;
  status: RoutineStatus;
  currentVersion: number;
  publishedVersion?: number;
  publishedAt?: TimestampIso;
  steps: RoutineStep[];
  copiedFromRoutineId?: string;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface RoutineVersion {
  id: string;
  clinicId: string;
  patientId: string;
  routineId: string;
  version: number;
  title: string;
  scheduleType: RoutineScheduleType;
  status: RoutineStatus;
  steps: RoutineStep[];
  changeReason: string;
  createdById: string;
  createdByName: string;
  publishedAt?: TimestampIso;
  createdAt: TimestampIso;
}

export type RoutineCompletionStatus =
  | "completed"
  | "skipped"
  | "issue_reported";

export interface RoutineCompletion {
  id: string;
  clinicId: string;
  patientId: string;
  routineId: string;
  routineVersion: number;
  stepId: string;
  timeSlot: RoutineTimeSlot;
  scheduledDate: string; // YYYY-MM-DD
  status: RoutineCompletionStatus;
  completedAt: TimestampIso;
  issueNote?: string;
  reviewRequested?: boolean;
  deletedAt: TimestampIso | null;
}

export type ProductUsageStatus =
  | "active"
  | "low"
  | "depleted"
  | "refilled"
  | "discontinued";

export interface ProductUsage {
  id: string;
  clinicId: string;
  patientId: string;
  routineId: string;
  stepId: string;
  productId?: string;
  productName: string;
  productSize: string;
  totalQuantity: number;
  unitLabel: string;
  estimatedDailyUsage?: number;
  estimatedRemainingQuantity?: number;
  isExactUsageKnown: boolean;
  startDate: string; // YYYY-MM-DD
  expectedDepletionDate?: string; // YYYY-MM-DD
  reminderDaysBefore: number;
  reminderDate?: string; // YYYY-MM-DD
  reminderStatus:
    | "scheduled"
    | "queued_pending_provider"
    | "sent"
    | "responded"
    | "not_applicable";
  actualRefillDate?: string;
  status: ProductUsageStatus;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export type RefillResponseOption =
  | "need_refill"
  | "still_have_product"
  | "want_doctor_review"
  | "no_longer_using";

export interface RefillRequest {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  productUsageId: string;
  productName: string;
  response: RefillResponseOption;
  patientNote?: string;
  deliveryChannelStatus: "internal_notification_only" | "queued_pending_provider" | "sent";
  resolutionStatus: "open" | "processed" | "closed";
  respondedAt: TimestampIso;
  resolvedById?: string;
  resolvedAt?: TimestampIso;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

// ==========================================
// Feature 03 — Treatment Package Drop-Off Radar
// ==========================================

export type TreatmentPackageStatus =
  | "Proposed"
  | "Awaiting approval"
  | "Active"
  | "On Hold"
  | "Completed"
  | "Discontinued";

export interface TreatmentPlan {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  title: string;
  condition: string;
  status: TreatmentPackageStatus;
  notes?: string;
  lastVisitDate?: string; // YYYY-MM-DD
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface TreatmentPackage {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  patientName: string;
  treatmentPlanId: string;
  packageName: string;
  treatmentType: string;
  totalSessions: number;
  completedSessions: number; // Strictly calculated from verified TreatmentSession records
  remainingSessions: number;
  startDate: string; // YYYY-MM-DD
  expectedCompletionDate?: string; // YYYY-MM-DD
  recommendedIntervalDays: number;
  lastSessionDate?: string; // YYYY-MM-DD
  nextExpectedSessionDate?: string; // YYYY-MM-DD
  status: TreatmentPackageStatus;
  assignedDoctorId: string;
  assignedDoctorName: string;
  assignedTherapistId?: string;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface TreatmentSession {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  packageId: string;
  treatmentPlanId: string;
  sessionNumber: number;
  scheduledDate: string; // YYYY-MM-DD
  completedAt?: TimestampIso;
  performedById?: string;
  performedByName?: string;
  assignedTherapistId?: string;
  deviceSettings?: string;
  bodyArea?: string;
  observations?: string;
  postCare?: string;
  status: "scheduled" | "completed" | "missed" | "rescheduled";
  verifiedRecord: true;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export type DropOffRuleCode =
  | "A_overdue_session"
  | "B_consultation_no_followup"
  | "C_missed_appointment"
  | "D_inactive_maintenance"
  | "E_incomplete_package"
  | "F_routine_issue"
  | "G_refill_request";

export type TaskPriority = "High" | "Medium" | "Low";

export type FollowUpTaskStatus =
  | "New"
  | "Assigned"
  | "Contacted"
  | "Awaiting Response"
  | "Rescheduled"
  | "Completed"
  | "Dismissed";

export interface FollowUpRule {
  id: string;
  clinicId: string;
  overdueSessionGraceDays: number;
  noFollowUpBookingWindowDays: number;
  inactivityDays: number;
  maintenanceUpcomingWindowDays: number;
  rulePriorities: Record<DropOffRuleCode, TaskPriority>;
  updatedAt: TimestampIso;
  updatedById: string;
}

export interface FollowUpTaskHistoryEntry {
  at: TimestampIso;
  actorId: string;
  actorName: string;
  action: string;
  note?: string;
}

export interface FollowUpTask {
  id: string;
  clinicId: string;
  branchId: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  triggerRule: DropOffRuleCode;
  idempotencyKey: string;
  triggerReason: string;
  priority: TaskPriority;
  priorityReason: string;
  relatedAppointmentId?: string;
  relatedConsultationId?: string;
  relatedTreatmentPlanId?: string;
  relatedPackageId?: string;
  relatedSessionId?: string;
  relatedRefillRequestId?: string;
  dueDate: string; // YYYY-MM-DD
  assignedStaffId?: string;
  assignedStaffName?: string;
  status: FollowUpTaskStatus;
  outcome:
    | "pending"
    | "rebooked"
    | "session_completed"
    | "dismissed"
    | "no_response";
  dismissalReason?: string;
  resolutionNotes?: string;
  internalNotes: Array<{
    at: TimestampIso;
    authorId: string;
    authorName: string;
    note: string;
  }>;
  history: FollowUpTaskHistoryEntry[];
  completedAt?: TimestampIso;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface ContactHistory {
  id: string;
  clinicId: string;
  patientId: string;
  taskId: string;
  channel: "WhatsApp" | "SMS" | "Email" | "Phone" | "In-Person";
  templateKey?: string;
  messagePreview: string;
  deliveryStatus:
    | "logged_phone_call"
    | "queued_pending_provider"
    | "sent"
    | "blocked_no_consent"
    | "internal_only_provider_not_connected";
  consentVerified: boolean;
  sentById: string;
  sentByName: string;
  contactedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

// ==========================================
// Feature 06 — Patient Skin Passport (Prescriptions & Messages)
// ==========================================

export interface PrescriptionItem {
  medication: string;
  strength?: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions?: string;
}

export interface Prescription {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  consultationId?: string;
  prescribedDate: string; // YYYY-MM-DD
  items: PrescriptionItem[];
  treatmentInstructions: string;
  followUpAdvice?: string;
  documentStorageKey?: string;
  status: "draft" | "issued" | "revoked";
  sharedWithPatient: boolean;
  sharedAt?: TimestampIso;
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}

export interface ClinicMessage {
  id: string;
  clinicId: string;
  patientId: string;
  patientName: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  subject?: string;
  body: string;
  visibleToPatient: boolean;
  isInternalNote: boolean;
  channel: "portal" | "clinic_reminder";
  createdAt: TimestampIso;
  updatedAt: TimestampIso;
  deletedAt: TimestampIso | null;
}
