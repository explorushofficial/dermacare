import type { DropOffRuleCode, TaskPriority } from "@/types/domain";

export const DEFAULT_RULE_PRIORITIES: Record<DropOffRuleCode, TaskPriority> = {
  A_overdue_session: "High",
  B_consultation_no_followup: "Medium",
  C_missed_appointment: "High",
  D_inactive_maintenance: "Medium",
  E_incomplete_package: "High",
  F_routine_issue: "Low",
  G_refill_request: "Low",
};

export const DEFAULT_FOLLOWUP_RULES = {
  overdueSessionGraceDays: 2,
  noFollowUpBookingWindowDays: 3,
  inactivityDays: 45,
  maintenanceUpcomingWindowDays: 7,
  rulePriorities: DEFAULT_RULE_PRIORITIES,
};

export interface NeutralFollowUpTemplate {
  key: "missed_appointment" | "treatment_review" | "refill_check";
  label: string;
  body: string;
}

export const NEUTRAL_FOLLOWUP_TEMPLATES: readonly NeutralFollowUpTemplate[] = [
  {
    key: "missed_appointment",
    label: "Missed Appointment Rebooking",
    body: "Hello {{patientName}}, we noticed you could not attend your scheduled appointment. If you would like to continue your treatment, please contact {{clinicName}} to arrange another suitable time.",
  },
  {
    key: "treatment_review",
    label: "Treatment Review Reminder",
    body: "Hello {{patientName}}, your next treatment review may be due. Please contact {{clinicName}} if you would like assistance scheduling your visit.",
  },
  {
    key: "refill_check",
    label: "Skincare Routine Refill Check",
    body: "Hello {{patientName}}, we are checking whether you need a refill of any products included in your skincare routine. Please let {{clinicName}} know if you would like assistance.",
  },
];

export function renderNeutralTemplate(
  templateBody: string,
  variables: { patientName: string; clinicName: string }
): string {
  return templateBody
    .replaceAll("{{patientName}}", variables.patientName)
    .replaceAll("[Patient Name]", variables.patientName)
    .replaceAll("{{clinicName}}", variables.clinicName);
}
