export const SINGLE_CLINIC_ID = "dr-meera-patil-clinic";
export const SINGLE_CLINIC_NAME = "Dermacare Skin & Hair Clinic";
export const SESSION_COOKIE_NAME = "dermacare_session";

export type ClinicStaffRole = "doctor" | "receptionist" | "clinicAdmin";
export type AuthRole = ClinicStaffRole | "patient";

export interface AuthenticatedUser {
  uid: string;
  clinicId: string;
  role: AuthRole;
  displayName: string;
  email: string;
  patientId?: string;
  exp: number;
}

export function isClinicStaffRole(role: AuthRole): role is ClinicStaffRole {
  return role === "doctor" || role === "receptionist" || role === "clinicAdmin";
}

export type ClinicFeatureKey =
  | "dashboard"
  | "patients"
  | "appointments"
  | "doctor-calendar"
  | "consultations"
  | "availability"
  | "prescriptions"
  | "skin-journey"
  | "routine-crm"
  | "drop-off-radar"
  | "messages"
  | "settings";

export function canAccessClinicFeature(
  role: AuthRole,
  feature: ClinicFeatureKey
): boolean {
  if (!isClinicStaffRole(role)) return false;
  switch (feature) {
    case "dashboard":
    case "patients":
    case "appointments":
    case "drop-off-radar":
    case "messages":
      return true;
    case "doctor-calendar":
    case "availability":
    case "settings":
      return role === "clinicAdmin" || role === "doctor";
    case "consultations":
    case "prescriptions":
    case "skin-journey":
    case "routine-crm":
      return role === "doctor";
    default:
      return false;
  }
}
