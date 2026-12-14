export type RadarTaskType =
  | "overdueSession"
  | "missedAppointment"
  | "noFollowUpBooked"
  | "inactive"
  | "pendingReview"
  | "manual";

export type RadarPriority = "high" | "medium" | "low";

export interface RadarRuleConfig {
  overdueGraceDays: number;
  noFollowUpBookedAfterDays: number;
  missedAppointmentTaskDelayHours: number;
  inactiveAfterDays: number;
  pendingReviewAfterDays: number;
  highPriorityOverdueDays: number;
  mediumPriorityOverdueDays: number;
  quietHours: string;
  maxAutoTasksPerPatient: number;
}

export const DEFAULT_RADAR_RULES: RadarRuleConfig = {
  overdueGraceDays: 3,
  noFollowUpBookedAfterDays: 10,
  missedAppointmentTaskDelayHours: 24,
  inactiveAfterDays: 45,
  pendingReviewAfterDays: 7,
  highPriorityOverdueDays: 10,
  mediumPriorityOverdueDays: 3,
  quietHours: "08:00 PM – 08:30 AM IST",
  maxAutoTasksPerPatient: 2,
};

export interface RadarCandidatePatient {
  patientId: string;
  patientName: string;
  patientCode: string;
  hasFutureAppointment: boolean;
  activePackage?: {
    id: string;
    name: string;
    totalSessions: number;
    usedSessions: number;
    intervalDays: number;
    daysSinceLastSession: number;
    timeSensitive?: boolean;
  };
  daysSinceLastCompletedConsultation?: number;
  missedAppointmentHoursAgo?: { appointmentId: string; hoursAgo: number };
  daysSinceLastVisit?: number;
  reviewDaysOverdue?: { planId: string; planName: string; daysPast: number };
}

export interface GeneratedRadarTask {
  dedupeKey: string;
  patientId: string;
  patientName: string;
  patientCode: string;
  type: RadarTaskType;
  sourceName: string;
  daysOverdue: number;
  priority: RadarPriority;
  remainingSessions?: number;
  totalSessions?: number;
}

export function computeRadarPriority(
  daysOverdue: number,
  rules: RadarRuleConfig,
  timeSensitive = false
): RadarPriority {
  if (timeSensitive || daysOverdue >= rules.highPriorityOverdueDays) {
    return "high";
  }
  if (daysOverdue >= rules.mediumPriorityOverdueDays) {
    return "medium";
  }
  return "low";
}

export function runRadarDetection(
  candidates: RadarCandidatePatient[],
  rules: RadarRuleConfig
): GeneratedRadarTask[] {
  const tasks: GeneratedRadarTask[] = [];

  for (const patient of candidates) {
    const patientTasks: GeneratedRadarTask[] = [];

    if (
      patient.activePackage &&
      !patient.hasFutureAppointment &&
      patient.activePackage.totalSessions > patient.activePackage.usedSessions
    ) {
      const overdueBy =
        patient.activePackage.daysSinceLastSession -
        patient.activePackage.intervalDays -
        rules.overdueGraceDays;
      if (overdueBy > 0) {
        patientTasks.push({
          dedupeKey: `${patient.patientId}:overdueSession:${patient.activePackage.id}`,
          patientId: patient.patientId,
          patientName: patient.patientName,
          patientCode: patient.patientCode,
          type: "overdueSession",
          sourceName: patient.activePackage.name,
          daysOverdue: overdueBy,
          remainingSessions:
            patient.activePackage.totalSessions -
            patient.activePackage.usedSessions,
          totalSessions: patient.activePackage.totalSessions,
          priority: computeRadarPriority(
            overdueBy,
            rules,
            patient.activePackage.timeSensitive
          ),
        });
      }
    }

    if (
      patient.missedAppointmentHoursAgo &&
      !patient.hasFutureAppointment &&
      patient.missedAppointmentHoursAgo.hoursAgo >=
        rules.missedAppointmentTaskDelayHours
    ) {
      const daysOverdue = Math.max(
        1,
        Math.floor(patient.missedAppointmentHoursAgo.hoursAgo / 24)
      );
      patientTasks.push({
        dedupeKey: `${patient.patientId}:missedAppointment:${patient.missedAppointmentHoursAgo.appointmentId}`,
        patientId: patient.patientId,
        patientName: patient.patientName,
        patientCode: patient.patientCode,
        type: "missedAppointment",
        sourceName: "Missed Consultation",
        daysOverdue,
        priority: computeRadarPriority(daysOverdue, rules, true),
      });
    }

    if (
      !patient.hasFutureAppointment &&
      patient.daysSinceLastCompletedConsultation !== undefined &&
      patient.daysSinceLastCompletedConsultation > rules.noFollowUpBookedAfterDays
    ) {
      const daysOverdue =
        patient.daysSinceLastCompletedConsultation -
        rules.noFollowUpBookedAfterDays;
      patientTasks.push({
        dedupeKey: `${patient.patientId}:noFollowUpBooked:cycle1`,
        patientId: patient.patientId,
        patientName: patient.patientName,
        patientCode: patient.patientCode,
        type: "noFollowUpBooked",
        sourceName: "Initial Consultation Follow-up",
        daysOverdue,
        priority: computeRadarPriority(daysOverdue, rules),
      });
    }

    if (
      patient.reviewDaysOverdue &&
      !patient.hasFutureAppointment &&
      patient.reviewDaysOverdue.daysPast > rules.pendingReviewAfterDays
    ) {
      const daysOverdue =
        patient.reviewDaysOverdue.daysPast - rules.pendingReviewAfterDays;
      patientTasks.push({
        dedupeKey: `${patient.patientId}:pendingReview:${patient.reviewDaysOverdue.planId}`,
        patientId: patient.patientId,
        patientName: patient.patientName,
        patientCode: patient.patientCode,
        type: "pendingReview",
        sourceName: patient.reviewDaysOverdue.planName,
        daysOverdue,
        priority: computeRadarPriority(daysOverdue, rules),
      });
    }

    if (
      !patient.hasFutureAppointment &&
      patient.daysSinceLastVisit !== undefined &&
      patient.daysSinceLastVisit > rules.inactiveAfterDays
    ) {
      const daysOverdue = patient.daysSinceLastVisit - rules.inactiveAfterDays;
      patientTasks.push({
        dedupeKey: `${patient.patientId}:inactive:cycle1`,
        patientId: patient.patientId,
        patientName: patient.patientName,
        patientCode: patient.patientCode,
        type: "inactive",
        sourceName: "Maintenance Care Check-in",
        daysOverdue,
        priority: computeRadarPriority(daysOverdue, rules),
      });
    }

    tasks.push(...patientTasks.slice(0, rules.maxAutoTasksPerPatient));
  }

  return tasks;
}
