import { z } from "zod";
import { DomainError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getIntegrationStatuses } from "@/lib/env";
import { getAdminDb } from "@/lib/firebase/admin";
import type { AuthenticatedActor } from "@/lib/firebase/auth";
import {
  COLLECTIONS,
  clinicQuery,
  getClinicDocument,
  nowIso,
  serializeDoc,
} from "@/lib/firebase/firestore";
import {
  DEFAULT_FOLLOWUP_RULES,
  DEFAULT_RULE_PRIORITIES,
  NEUTRAL_FOLLOWUP_TEMPLATES,
  renderNeutralTemplate,
} from "@/config/follow-ups";
import { getClinicById, getPatientInClinic } from "@/lib/repositories/core";
import { addDaysIsoDate, diffDaysIsoDate } from "@/utils/date";
import { RbacError } from "@/lib/rbac";
import type {
  Appointment,
  Consultation,
  ContactHistory,
  DropOffRuleCode,
  FollowUpRule,
  FollowUpTask,
  Patient,
  RefillRequest,
  RoutineCompletion,
  TaskPriority,
  TreatmentPackage,
  TreatmentPlan,
  TreatmentSession,
} from "@/types/domain";

// ==========================================
// Schemas
// ==========================================

export const CreatePackageSchema = z.object({
  patientId: z.string().min(1),
  branchId: z.string().min(1),
  title: z.string().min(2).max(160),
  condition: z.string().min(2).max(120),
  packageName: z.string().min(2).max(160),
  treatmentType: z.string().min(2).max(120),
  totalSessions: z.number().int().min(1).max(60),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  recommendedIntervalDays: z.number().int().min(1).max(180).default(14),
  assignedTherapistId: z.string().optional(),
  activateNow: z.boolean().default(true),
});

export const CompleteSessionSchema = z.object({
  sessionId: z.string().min(1),
  deviceSettings: z.string().max(400).optional(),
  bodyArea: z.string().max(120).optional(),
  observations: z.string().max(2000).optional(),
  postCare: z.string().max(1000).optional(),
});

export const UpdateFollowUpRuleSchema = z.object({
  overdueSessionGraceDays: z.number().int().min(0).max(30),
  noFollowUpBookingWindowDays: z.number().int().min(1).max(30),
  inactivityDays: z.number().int().min(7).max(365),
  maintenanceUpcomingWindowDays: z.number().int().min(1).max(30),
  rulePriorities: z.object({
    A_overdue_session: z.enum(["High", "Medium", "Low"]),
    B_consultation_no_followup: z.enum(["High", "Medium", "Low"]),
    C_missed_appointment: z.enum(["High", "Medium", "Low"]),
    D_inactive_maintenance: z.enum(["High", "Medium", "Low"]),
    E_incomplete_package: z.enum(["High", "Medium", "Low"]),
    F_routine_issue: z.enum(["High", "Medium", "Low"]),
    G_refill_request: z.enum(["High", "Medium", "Low"]),
  }),
});

export const TaskMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("assign"),
    assignedStaffId: z.string().min(1),
    assignedStaffName: z.string().min(1),
  }),
  z.object({
    action: z.literal("priority"),
    priority: z.enum(["High", "Medium", "Low"]),
    priorityReason: z.string().min(2).max(300),
  }),
  z.object({
    action: z.literal("add_internal_note"),
    note: z.string().min(2).max(1000),
  }),
  z.object({
    action: z.literal("reschedule"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    note: z.string().max(400).optional(),
  }),
  z.object({
    action: z.literal("complete"),
    outcome: z.enum(["rebooked", "session_completed", "no_response"]),
    resolutionNotes: z.string().min(2).max(1000),
  }),
  z.object({
    action: z.literal("dismiss"),
    dismissalReason: z.string().min(3).max(500),
  }),
]);

export const SendCommunicationSchema = z.object({
  taskId: z.string().min(1),
  channel: z.enum(["WhatsApp", "SMS", "Email", "Phone", "In-Person"]),
  templateKey: z
    .enum(["missed_appointment", "treatment_review", "refill_check"])
    .optional(),
  customMessage: z.string().min(3).max(1000).optional(),
  staffApproved: z.boolean().refine((v) => v === true, {
    message: "Staff approval is required before sending patient communication",
  }),
});

// ==========================================
// Pure Rules & Analytics Engine
// ==========================================

export interface RuleCandidate {
  patientId: string;
  patientName: string;
  patientCode: string;
  branchId: string;
  triggerRule: DropOffRuleCode;
  idempotencyKey: string;
  triggerReason: string;
  priority: TaskPriority;
  priorityReason: string;
  dueDate: string;
  relatedAppointmentId?: string;
  relatedConsultationId?: string;
  relatedTreatmentPlanId?: string;
  relatedPackageId?: string;
  relatedSessionId?: string;
  relatedRefillRequestId?: string;
}

export function evaluateDropOffCandidates(params: {
  referenceDate: string;
  rules: Omit<FollowUpRule, "id" | "clinicId" | "updatedAt" | "updatedById">;
  patients: Patient[];
  appointments: Appointment[];
  consultations: Consultation[];
  plans: TreatmentPlan[];
  packages: TreatmentPackage[];
  sessions: TreatmentSession[];
  routineCompletions: RoutineCompletion[];
  refillRequests: RefillRequest[];
}): RuleCandidate[] {
  const {
    referenceDate,
    rules,
    patients,
    appointments,
    consultations,
    plans,
    packages,
    sessions,
    routineCompletions,
    refillRequests,
  } = params;

  const patientMap = new Map(patients.map((p) => [p.id, p]));
  const candidates: RuleCandidate[] = [];

  // Rule A & E: Overdue / incomplete active treatment package sessions
  for (const pkg of packages) {
    if (pkg.status !== "Active" || pkg.remainingSessions <= 0) continue;
    const pat = patientMap.get(pkg.patientId);
    if (!pat) continue;

    if (pkg.nextExpectedSessionDate) {
      const daysOverdue = diffDaysIsoDate(
        pkg.nextExpectedSessionDate,
        referenceDate
      );
      if (daysOverdue > rules.overdueSessionGraceDays) {
        const hasRescheduledFuture = sessions.some(
          (s) =>
            s.packageId === pkg.id &&
            (s.status === "scheduled" || s.status === "rescheduled") &&
            s.scheduledDate >= referenceDate
        );
        if (!hasRescheduledFuture) {
          candidates.push({
            patientId: pat.id,
            patientName: pat.fullName,
            patientCode: pat.patientCode,
            branchId: pkg.branchId,
            triggerRule: "A_overdue_session",
            idempotencyKey: `pkg_overdue:${pkg.id}:${pkg.nextExpectedSessionDate}`,
            triggerReason: `${pkg.packageName} session expected on ${pkg.nextExpectedSessionDate} is ${daysOverdue} days overdue without a rescheduled session.`,
            priority: rules.rulePriorities.A_overdue_session,
            priorityReason: `Overdue active treatment package session (${daysOverdue}d past expected date).`,
            dueDate: referenceDate,
            relatedTreatmentPlanId: pkg.treatmentPlanId,
            relatedPackageId: pkg.id,
          });
        }
      }
    }
  }

  // Rule B: Completed consultation recommending follow-up without booked appointment
  for (const c of consultations) {
    if (c.status !== "completed" || !c.recommendedFollowUpDays) continue;
    const pat = patientMap.get(c.patientId);
    if (!pat) continue;

    const visitDay = c.visitDate.slice(0, 10);
    const windowEnd = addDaysIsoDate(
      visitDay,
      rules.noFollowUpBookingWindowDays
    );
    if (referenceDate < windowEnd) continue;

    const hasBookedFollowUp = appointments.some(
      (a) =>
        a.patientId === c.patientId &&
        a.startAt.slice(0, 10) >= visitDay &&
        a.status !== "Cancelled" &&
        a.status !== "No Show"
    );
    if (!hasBookedFollowUp) {
      candidates.push({
        patientId: pat.id,
        patientName: pat.fullName,
        patientCode: pat.patientCode,
        branchId: c.branchId,
        triggerRule: "B_consultation_no_followup",
        idempotencyKey: `consult_nofollowup:${c.id}`,
        triggerReason: `Completed consultation (${c.chiefComplaint}) recommended ${c.recommendedFollowUpDays}-day follow-up; no appointment booked.`,
        priority: rules.rulePriorities.B_consultation_no_followup,
        priorityReason: "Doctor-recommended follow-up has no appointment booked.",
        dueDate: referenceDate,
        relatedConsultationId: c.id,
      });
    }
  }

  // Rule C: Missed appointment (No Show)
  for (const apt of appointments) {
    if (apt.status !== "No Show") continue;
    const pat = patientMap.get(apt.patientId);
    if (!pat) continue;
    candidates.push({
      patientId: pat.id,
      patientName: pat.fullName,
      patientCode: pat.patientCode,
      branchId: apt.branchId,
      triggerRule: "C_missed_appointment",
      idempotencyKey: `apt_noshow:${apt.id}`,
      triggerReason: `Appointment '${apt.serviceName}' on ${apt.startAt.slice(0, 10)} marked No Show.`,
      priority: rules.rulePriorities.C_missed_appointment,
      priorityReason: "Missed appointment requires rebooking outreach.",
      dueDate: referenceDate,
      relatedAppointmentId: apt.id,
    });
  }

  // Rule D: Inactive maintenance / active treatment plan
  for (const plan of plans) {
    if (plan.status !== "Active" && plan.status !== "On Hold") continue;
    const pat = patientMap.get(plan.patientId);
    if (!pat) continue;
    const lastVisit = plan.lastVisitDate ?? plan.createdAt.slice(0, 10);
    const daysInactive = diffDaysIsoDate(lastVisit, referenceDate);
    if (daysInactive >= rules.inactivityDays) {
      candidates.push({
        patientId: pat.id,
        patientName: pat.fullName,
        patientCode: pat.patientCode,
        branchId: plan.branchId,
        triggerRule: "D_inactive_maintenance",
        idempotencyKey: `inactive_plan:${plan.id}`,
        triggerReason: `No clinic return recorded for ${daysInactive} days on active plan '${plan.title}'.`,
        priority: rules.rulePriorities.D_inactive_maintenance,
        priorityReason: `Exceeded clinic inactivity threshold (${rules.inactivityDays} days).`,
        dueDate: referenceDate,
        relatedTreatmentPlanId: plan.id,
      });
    }
  }

  // Rule F: Routine product issue or review requested
  for (const comp of routineCompletions) {
    if (comp.status !== "issue_reported" && !comp.reviewRequested) continue;
    const pat = patientMap.get(comp.patientId);
    if (!pat) continue;
    candidates.push({
      patientId: pat.id,
      patientName: pat.fullName,
      patientCode: pat.patientCode,
      branchId: pat.branchId,
      triggerRule: "F_routine_issue",
      idempotencyKey: `routine_issue:${comp.id}`,
      triggerReason: `Patient reported skincare routine issue on ${comp.scheduledDate}: ${comp.issueNote || "Doctor review requested"}.`,
      priority: rules.rulePriorities.F_routine_issue,
      priorityReason: "Routine tolerance issue or doctor review request.",
      dueDate: referenceDate,
    });
  }

  // Rule G: Refill request confirmed
  for (const req of refillRequests) {
    if (
      req.resolutionStatus !== "open" ||
      (req.response !== "need_refill" && req.response !== "want_doctor_review")
    ) {
      continue;
    }
    const pat = patientMap.get(req.patientId);
    if (!pat) continue;
    candidates.push({
      patientId: pat.id,
      patientName: pat.fullName,
      patientCode: pat.patientCode,
      branchId: pat.branchId,
      triggerRule: "G_refill_request",
      idempotencyKey: `refill_req:${req.id}`,
      triggerReason: `Patient selected '${req.response.replaceAll("_", " ")}' for ${req.productName}.`,
      priority:
        req.response === "want_doctor_review"
          ? "Medium"
          : rules.rulePriorities.G_refill_request,
      priorityReason:
        req.response === "want_doctor_review"
          ? "Patient requested doctor review during refill check."
          : "Confirmed product refill request.",
      dueDate: referenceDate,
      relatedRefillRequestId: req.id,
    });
  }

  return candidates;
}

export interface DropOffAnalyticsReport {
  followUpsGenerated: number;
  attemptedContactsCount: number;
  followUpsCompleted: number;
  verifiedRebookedCount: number;
  verifiedSessionCompletedCount: number;
  missedAppointmentRecoveredCount: number;
  inactiveReengagedCount: number;
  dismissedCount: number;
  averageCompletionHours: number | null;
  staffWorkload: Array<{
    staffName: string;
    openCount: number;
    completedCount: number;
  }>;
}

export function computeDropOffAnalytics(
  tasks: FollowUpTask[],
  contacts: ContactHistory[]
): DropOffAnalyticsReport {
  const completedTasks = tasks.filter((t) => t.status === "Completed");
  const completionHoursList = completedTasks
    .filter((t) => t.completedAt)
    .map(
      (t) =>
        (new Date(t.completedAt!).getTime() - new Date(t.createdAt).getTime()) /
        3_600_000
    )
    .filter((h) => Number.isFinite(h) && h >= 0);

  const avgHours =
    completionHoursList.length === 0
      ? null
      : Number(
          (
            completionHoursList.reduce((a, b) => a + b, 0) /
            completionHoursList.length
          ).toFixed(1)
        );

  const workloadMap = new Map<
    string,
    { staffName: string; openCount: number; completedCount: number }
  >();
  for (const t of tasks) {
    const key = t.assignedStaffName || "Unassigned";
    const row = workloadMap.get(key) ?? {
      staffName: key,
      openCount: 0,
      completedCount: 0,
    };
    if (t.status === "Completed") row.completedCount += 1;
    else if (t.status !== "Dismissed") row.openCount += 1;
    workloadMap.set(key, row);
  }

  return {
    followUpsGenerated: tasks.length,
    attemptedContactsCount: contacts.filter(
      (c) => c.deliveryStatus !== "blocked_no_consent"
    ).length,
    followUpsCompleted: completedTasks.length,
    // Strictly count verified outcomes — never equate contacting with recovery
    verifiedRebookedCount: tasks.filter((t) => t.outcome === "rebooked").length,
    verifiedSessionCompletedCount: tasks.filter(
      (t) => t.outcome === "session_completed"
    ).length,
    missedAppointmentRecoveredCount: tasks.filter(
      (t) =>
        t.triggerRule === "C_missed_appointment" &&
        (t.outcome === "rebooked" || t.outcome === "session_completed")
    ).length,
    inactiveReengagedCount: tasks.filter(
      (t) =>
        t.triggerRule === "D_inactive_maintenance" &&
        (t.outcome === "rebooked" || t.outcome === "session_completed")
    ).length,
    dismissedCount: tasks.filter((t) => t.status === "Dismissed").length,
    averageCompletionHours: avgHours,
    staffWorkload: Array.from(workloadMap.values()),
  };
}

// ==========================================
// Firestore Services
// ==========================================

export async function getClinicFollowUpRule(
  clinicId: string
): Promise<FollowUpRule> {
  const snap = await getAdminDb()
    .collection(COLLECTIONS.followUpRules)
    .doc(clinicId)
    .get();
  if (!snap.exists) {
    return {
      id: clinicId,
      clinicId,
      ...DEFAULT_FOLLOWUP_RULES,
      updatedAt: nowIso(),
      updatedById: "system_default",
    };
  }
  return serializeDoc<FollowUpRule>(snap.id, snap.data() ?? {});
}

export async function updateClinicFollowUpRule(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof UpdateFollowUpRuleSchema>
): Promise<FollowUpRule> {
  const input = UpdateFollowUpRuleSchema.parse(rawInput);
  const now = nowIso();
  const rule: FollowUpRule = {
    id: actor.clinicId,
    clinicId: actor.clinicId,
    ...input,
    updatedAt: now,
    updatedById: actor.userId,
  };
  await getAdminDb()
    .collection(COLLECTIONS.followUpRules)
    .doc(actor.clinicId)
    .set(rule);

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "followup_rules.updated",
    entityType: "FollowUpRule",
    entityId: actor.clinicId,
    summary: `Updated Drop-Off Radar clinic thresholds (grace=${input.overdueSessionGraceDays}d, inactivity=${input.inactivityDays}d)`,
  });

  return rule;
}

export async function createTreatmentPackageWithSessions(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof CreatePackageSchema>
): Promise<{
  plan: TreatmentPlan;
  treatmentPackage: TreatmentPackage;
  sessions: TreatmentSession[];
}> {
  const input = CreatePackageSchema.parse(rawInput);
  const patient = await getPatientInClinic(actor.clinicId, input.patientId);
  if (!patient) {
    throw new DomainError("NOT_FOUND", "Patient not found in clinic", 404);
  }

  const db = getAdminDb();
  const now = nowIso();
  const planRef = db.collection(COLLECTIONS.treatmentPlans).doc();
  const pkgRef = db.collection(COLLECTIONS.treatmentPackages).doc();
  const status = input.activateNow ? "Active" : "Proposed";

  const expectedCompletionDate = addDaysIsoDate(
    input.startDate,
    Math.max(0, (input.totalSessions - 1) * input.recommendedIntervalDays)
  );

  const plan: Omit<TreatmentPlan, "id"> = {
    clinicId: actor.clinicId,
    branchId: input.branchId,
    patientId: input.patientId,
    doctorId: actor.doctorId ?? actor.userId,
    doctorName: actor.displayName,
    title: input.title.trim(),
    condition: input.condition.trim(),
    status,
    lastVisitDate: input.startDate,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  const pkg: Omit<TreatmentPackage, "id"> = {
    clinicId: actor.clinicId,
    branchId: input.branchId,
    patientId: input.patientId,
    patientName: patient.fullName,
    treatmentPlanId: planRef.id,
    packageName: input.packageName.trim(),
    treatmentType: input.treatmentType.trim(),
    totalSessions: input.totalSessions,
    completedSessions: 0,
    remainingSessions: input.totalSessions,
    startDate: input.startDate,
    expectedCompletionDate,
    recommendedIntervalDays: input.recommendedIntervalDays,
    nextExpectedSessionDate: input.activateNow ? input.startDate : undefined,
    status,
    assignedDoctorId: actor.doctorId ?? actor.userId,
    assignedDoctorName: actor.displayName,
    assignedTherapistId: input.assignedTherapistId,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  const createdSessions: TreatmentSession[] = [];
  await db.runTransaction(async (tx) => {
    tx.set(planRef, plan);
    tx.set(pkgRef, pkg);

    for (let i = 0; i < input.totalSessions; i++) {
      const sRef = db.collection(COLLECTIONS.treatmentSessions).doc();
      const scheduledDate = addDaysIsoDate(
        input.startDate,
        i * input.recommendedIntervalDays
      );
      const sessionDoc: Omit<TreatmentSession, "id"> = {
        clinicId: actor.clinicId,
        branchId: input.branchId,
        patientId: input.patientId,
        packageId: pkgRef.id,
        treatmentPlanId: planRef.id,
        sessionNumber: i + 1,
        scheduledDate,
        assignedTherapistId: input.assignedTherapistId,
        status: "scheduled",
        verifiedRecord: true,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      tx.set(sRef, sessionDoc);
      createdSessions.push({ id: sRef.id, ...sessionDoc });
    }
  });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "treatment_package.created",
    entityType: "TreatmentPackage",
    entityId: pkgRef.id,
    patientId: input.patientId,
    summary: `Created ${status} treatment package '${pkg.packageName}' (${pkg.totalSessions} sessions)`,
  });

  return {
    plan: { id: planRef.id, ...plan },
    treatmentPackage: { id: pkgRef.id, ...pkg },
    sessions: createdSessions,
  };
}

export async function completeVerifiedTreatmentSession(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof CompleteSessionSchema>
): Promise<{ session: TreatmentSession; updatedPackage: TreatmentPackage }> {
  const input = CompleteSessionSchema.parse(rawInput);
  const existingSession = await getClinicDocument<TreatmentSession>(
    COLLECTIONS.treatmentSessions,
    actor.clinicId,
    input.sessionId
  );
  if (!existingSession) {
    throw new DomainError("NOT_FOUND", "Treatment session not found", 404);
  }

  // Therapists can only open/complete sessions assigned to them
  if (
    actor.role === "therapist" &&
    existingSession.assignedTherapistId &&
    existingSession.assignedTherapistId !== actor.userId
  ) {
    throw new RbacError(
      "FORBIDDEN",
      "Therapists can only log sessions assigned to them.",
      403
    );
  }

  const pkg = await getClinicDocument<TreatmentPackage>(
    COLLECTIONS.treatmentPackages,
    actor.clinicId,
    existingSession.packageId
  );
  if (!pkg) {
    throw new DomainError("NOT_FOUND", "Parent treatment package not found", 404);
  }

  const db = getAdminDb();
  const now = nowIso();
  const today = now.slice(0, 10);

  // Query all sessions in this package to calculate progress strictly from verified session records
  const sessionsSnap = await clinicQuery(
    COLLECTIONS.treatmentSessions,
    actor.clinicId
  )
    .where("packageId", "==", pkg.id)
    .get();
  const allPkgSessions = sessionsSnap.docs.map((d) =>
    serializeDoc<TreatmentSession>(d.id, d.data())
  );

  const completedCount =
    allPkgSessions.filter(
      (s) => s.id !== existingSession.id && s.status === "completed"
    ).length + 1;
  const remainingSessions = Math.max(0, pkg.totalSessions - completedCount);
  const nextStatus: TreatmentPackage["status"] =
    remainingSessions === 0 ? "Completed" : "Active";
  const nextExpectedSessionDate =
    remainingSessions === 0
      ? undefined
      : addDaysIsoDate(today, pkg.recommendedIntervalDays);

  await db.runTransaction(async (tx) => {
    tx.update(db.collection(COLLECTIONS.treatmentSessions).doc(existingSession.id), {
      status: "completed",
      completedAt: now,
      performedById: actor.userId,
      performedByName: actor.displayName,
      deviceSettings: input.deviceSettings,
      bodyArea: input.bodyArea,
      observations: input.observations,
      postCare: input.postCare,
      updatedAt: now,
    });

    tx.update(db.collection(COLLECTIONS.treatmentPackages).doc(pkg.id), {
      completedSessions: completedCount,
      remainingSessions,
      lastSessionDate: today,
      nextExpectedSessionDate: nextExpectedSessionDate ?? null,
      status: nextStatus,
      updatedAt: now,
    });

    tx.update(
      db.collection(COLLECTIONS.treatmentPlans).doc(pkg.treatmentPlanId),
      {
        lastVisitDate: today,
        status: nextStatus,
        updatedAt: now,
      }
    );
  });

  // Resolve any open overdue/incomplete tasks tied to this package
  const openTasksSnap = await clinicQuery(
    COLLECTIONS.followUpTasks,
    actor.clinicId
  )
    .where("relatedPackageId", "==", pkg.id)
    .get();
  for (const doc of openTasksSnap.docs) {
    const t = serializeDoc<FollowUpTask>(doc.id, doc.data());
    if (t.status !== "Completed" && t.status !== "Dismissed") {
      await db
        .collection(COLLECTIONS.followUpTasks)
        .doc(t.id)
        .update({
          status: "Completed",
          outcome: "session_completed",
          resolutionNotes: `Verified session #${existingSession.sessionNumber} completed by ${actor.displayName}.`,
          completedAt: now,
          updatedAt: now,
          history: [
            ...t.history,
            {
              at: now,
              actorId: actor.userId,
              actorName: actor.displayName,
              action: "auto_resolved_session_completed",
              note: `Session #${existingSession.sessionNumber} completed`,
            },
          ],
        });
    }
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "treatment_session.completed",
    entityType: "TreatmentSession",
    entityId: existingSession.id,
    patientId: existingSession.patientId,
    summary: `Completed session #${existingSession.sessionNumber} of '${pkg.packageName}' (${completedCount}/${pkg.totalSessions})`,
  });

  return {
    session: {
      ...existingSession,
      status: "completed",
      completedAt: now,
      performedById: actor.userId,
      performedByName: actor.displayName,
      updatedAt: now,
    },
    updatedPackage: {
      ...pkg,
      completedSessions: completedCount,
      remainingSessions,
      lastSessionDate: today,
      nextExpectedSessionDate,
      status: nextStatus,
      updatedAt: now,
    },
  };
}

export async function createIdempotentFollowUpTask(
  actor: AuthenticatedActor,
  candidate: RuleCandidate
): Promise<{ task: FollowUpTask; created: boolean }> {
  const db = getAdminDb();
  // Prevent duplicate unresolved tasks for the same idempotencyKey (single-field index + server tenant filter)
  const existingSnap = await db
    .collection(COLLECTIONS.followUpTasks)
    .where("idempotencyKey", "==", candidate.idempotencyKey)
    .get();

  const existingUnresolved = existingSnap.docs
    .map((d) => serializeDoc<FollowUpTask>(d.id, d.data()))
    .find(
      (t) =>
        t.clinicId === actor.clinicId &&
        t.deletedAt == null &&
        t.status !== "Completed" &&
        t.status !== "Dismissed"
    );

  if (existingUnresolved) {
    return { task: existingUnresolved, created: false };
  }

  const now = nowIso();
  const docRef = db.collection(COLLECTIONS.followUpTasks).doc();
  const task: Omit<FollowUpTask, "id"> = {
    clinicId: actor.clinicId,
    branchId: candidate.branchId,
    patientId: candidate.patientId,
    patientName: candidate.patientName,
    patientCode: candidate.patientCode,
    triggerRule: candidate.triggerRule,
    idempotencyKey: candidate.idempotencyKey,
    triggerReason: candidate.triggerReason,
    priority: candidate.priority,
    priorityReason: candidate.priorityReason,
    relatedAppointmentId: candidate.relatedAppointmentId,
    relatedConsultationId: candidate.relatedConsultationId,
    relatedTreatmentPlanId: candidate.relatedTreatmentPlanId,
    relatedPackageId: candidate.relatedPackageId,
    relatedSessionId: candidate.relatedSessionId,
    relatedRefillRequestId: candidate.relatedRefillRequestId,
    dueDate: candidate.dueDate,
    status: "New",
    outcome: "pending",
    internalNotes: [],
    history: [
      {
        at: now,
        actorId: actor.userId,
        actorName: actor.displayName,
        action: "task_generated",
        note: `Rule ${candidate.triggerRule}: ${candidate.triggerReason}`,
      },
    ],
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await docRef.set(task);
  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "followup_task.created",
    entityType: "FollowUpTask",
    entityId: docRef.id,
    patientId: candidate.patientId,
    summary: `Generated ${candidate.priority} follow-up task (${candidate.triggerRule}) for ${candidate.patientName}`,
  });

  return { task: { id: docRef.id, ...task }, created: true };
}

export async function runDropOffRuleScanForClinic(
  actor: AuthenticatedActor,
  referenceDate: string = new Date().toISOString().slice(0, 10)
): Promise<{
  evaluatedCandidates: number;
  tasksCreated: number;
  duplicatesSkipped: number;
}> {
  const [
    ruleConfig,
    patientsSnap,
    appointmentsSnap,
    consultationsSnap,
    plansSnap,
    packagesSnap,
    sessionsSnap,
    completionsSnap,
    refillsSnap,
  ] = await Promise.all([
    getClinicFollowUpRule(actor.clinicId),
    clinicQuery(COLLECTIONS.patients, actor.clinicId).get(),
    clinicQuery(COLLECTIONS.appointments, actor.clinicId).get(),
    clinicQuery(COLLECTIONS.consultations, actor.clinicId).get(),
    clinicQuery(COLLECTIONS.treatmentPlans, actor.clinicId).get(),
    clinicQuery(COLLECTIONS.treatmentPackages, actor.clinicId).get(),
    clinicQuery(COLLECTIONS.treatmentSessions, actor.clinicId).get(),
    clinicQuery(COLLECTIONS.routineCompletions, actor.clinicId).limit(500).get(),
    clinicQuery(COLLECTIONS.refillRequests, actor.clinicId).get(),
  ]);

  const candidates = evaluateDropOffCandidates({
    referenceDate,
    rules: {
      overdueSessionGraceDays: ruleConfig.overdueSessionGraceDays,
      noFollowUpBookingWindowDays: ruleConfig.noFollowUpBookingWindowDays,
      inactivityDays: ruleConfig.inactivityDays,
      maintenanceUpcomingWindowDays: ruleConfig.maintenanceUpcomingWindowDays,
      rulePriorities:
        ruleConfig.rulePriorities ?? DEFAULT_RULE_PRIORITIES,
    },
    patients: patientsSnap.docs.map((d) => serializeDoc<Patient>(d.id, d.data())),
    appointments: appointmentsSnap.docs.map((d) =>
      serializeDoc<Appointment>(d.id, d.data())
    ),
    consultations: consultationsSnap.docs.map((d) =>
      serializeDoc<Consultation>(d.id, d.data())
    ),
    plans: plansSnap.docs.map((d) =>
      serializeDoc<TreatmentPlan>(d.id, d.data())
    ),
    packages: packagesSnap.docs.map((d) =>
      serializeDoc<TreatmentPackage>(d.id, d.data())
    ),
    sessions: sessionsSnap.docs.map((d) =>
      serializeDoc<TreatmentSession>(d.id, d.data())
    ),
    routineCompletions: completionsSnap.docs.map((d) =>
      serializeDoc<RoutineCompletion>(d.id, d.data())
    ),
    refillRequests: refillsSnap.docs.map((d) =>
      serializeDoc<RefillRequest>(d.id, d.data())
    ),
  });

  let tasksCreated = 0;
  let duplicatesSkipped = 0;

  for (const c of candidates) {
    const res = await createIdempotentFollowUpTask(actor, c);
    if (res.created) tasksCreated += 1;
    else duplicatesSkipped += 1;
  }

  return {
    evaluatedCandidates: candidates.length,
    tasksCreated,
    duplicatesSkipped,
  };
}

export async function mutateFollowUpTask(
  actor: AuthenticatedActor,
  taskId: string,
  rawInput: z.input<typeof TaskMutationSchema>
): Promise<FollowUpTask> {
  const input = TaskMutationSchema.parse(rawInput);
  const existing = await getClinicDocument<FollowUpTask>(
    COLLECTIONS.followUpTasks,
    actor.clinicId,
    taskId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Follow-up task not found", 404);
  }

  const now = nowIso();
  const db = getAdminDb();
  const patch: Partial<FollowUpTask> = { updatedAt: now };
  let historyAction = "";
  let historyNote = "";

  if (input.action === "assign") {
    patch.assignedStaffId = input.assignedStaffId;
    patch.assignedStaffName = input.assignedStaffName;
    if (existing.status === "New") patch.status = "Assigned";
    historyAction = "assigned";
    historyNote = `Assigned to ${input.assignedStaffName}`;
  } else if (input.action === "priority") {
    patch.priority = input.priority;
    patch.priorityReason = input.priorityReason;
    historyAction = "priority_changed";
    historyNote = `Priority set to ${input.priority}: ${input.priorityReason}`;
  } else if (input.action === "add_internal_note") {
    patch.internalNotes = [
      ...(existing.internalNotes ?? []),
      {
        at: now,
        authorId: actor.userId,
        authorName: actor.displayName,
        note: input.note.trim(),
      },
    ];
    historyAction = "internal_note_added";
    historyNote = "Internal clinic note added";
  } else if (input.action === "reschedule") {
    patch.dueDate = input.dueDate;
    patch.status = "Rescheduled";
    historyAction = "rescheduled";
    historyNote = `Follow-up due date moved to ${input.dueDate}${input.note ? ` (${input.note})` : ""}`;
  } else if (input.action === "complete") {
    patch.status = "Completed";
    patch.outcome = input.outcome;
    patch.resolutionNotes = input.resolutionNotes.trim();
    patch.completedAt = now;
    historyAction = "completed";
    historyNote = `Outcome: ${input.outcome} — ${input.resolutionNotes.trim()}`;
  } else if (input.action === "dismiss") {
    patch.status = "Dismissed";
    patch.outcome = "dismissed";
    patch.dismissalReason = input.dismissalReason.trim();
    patch.completedAt = now;
    historyAction = "dismissed";
    historyNote = `Dismissed: ${input.dismissalReason.trim()}`;
  }

  const nextHistory = [
    ...(existing.history ?? []),
    {
      at: now,
      actorId: actor.userId,
      actorName: actor.displayName,
      action: historyAction,
      note: historyNote,
    },
  ];
  patch.history = nextHistory;

  await db.collection(COLLECTIONS.followUpTasks).doc(taskId).update(patch);

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: `followup_task.${historyAction}`,
    entityType: "FollowUpTask",
    entityId: taskId,
    patientId: existing.patientId,
    reason: historyNote,
    summary: `Follow-up task ${taskId}: ${historyNote}`,
  });

  return { ...existing, ...patch };
}

export async function sendFollowUpCommunication(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof SendCommunicationSchema>
): Promise<{ contact: ContactHistory; task: FollowUpTask }> {
  const input = SendCommunicationSchema.parse(rawInput);
  const task = await getClinicDocument<FollowUpTask>(
    COLLECTIONS.followUpTasks,
    actor.clinicId,
    input.taskId
  );
  if (!task) {
    throw new DomainError("NOT_FOUND", "Follow-up task not found", 404);
  }
  const patient = await getPatientInClinic(actor.clinicId, task.patientId);
  if (!patient) {
    throw new DomainError("NOT_FOUND", "Patient not found", 404);
  }

  const clinic = await getClinicById(actor.clinicId);
  const clinicName = clinic?.name ?? "Dermacare Clinic";
  const template = input.templateKey
    ? NEUTRAL_FOLLOWUP_TEMPLATES.find((t) => t.key === input.templateKey)
    : undefined;
  const messagePreview = input.customMessage
    ? input.customMessage.trim()
    : renderNeutralTemplate(
        template?.body ?? NEUTRAL_FOLLOWUP_TEMPLATES[1]!.body,
        { patientName: patient.fullName, clinicName }
      );

  const isDigitalChannel =
    input.channel === "WhatsApp" ||
    input.channel === "SMS" ||
    input.channel === "Email";

  if (isDigitalChannel && !patient.communicationConsent) {
    throw new DomainError(
      "COMMUNICATION_CONSENT_REQUIRED",
      "Outbound digital communication blocked: patient has not granted communication consent.",
      403
    );
  }

  const statuses = getIntegrationStatuses();
  let deliveryStatus: ContactHistory["deliveryStatus"] = "logged_phone_call";
  if (isDigitalChannel) {
    const keyMap = {
      WhatsApp: "whatsapp",
      SMS: "sms",
      Email: "email",
    } as const;
    const providerConnected = Boolean(
      statuses.find((s) => s.key === keyMap[input.channel as "WhatsApp" | "SMS" | "Email"])
        ?.connected
    );
    // Honest delivery status: never fake 'sent' when credentials are missing
    deliveryStatus = providerConnected
      ? "queued_pending_provider"
      : "internal_only_provider_not_connected";
  }

  const db = getAdminDb();
  const now = nowIso();
  const contactRef = db.collection(COLLECTIONS.contactHistories).doc();
  const contactDoc: Omit<ContactHistory, "id"> = {
    clinicId: actor.clinicId,
    patientId: patient.id,
    taskId: task.id,
    channel: input.channel,
    templateKey: input.templateKey,
    messagePreview,
    deliveryStatus,
    consentVerified: patient.communicationConsent,
    sentById: actor.userId,
    sentByName: actor.displayName,
    contactedAt: now,
    deletedAt: null,
  };

  const nextTaskStatus =
    deliveryStatus === "logged_phone_call" ||
    deliveryStatus === "queued_pending_provider"
      ? "Contacted"
      : task.status;
  const nextHistory = [
    ...(task.history ?? []),
    {
      at: now,
      actorId: actor.userId,
      actorName: actor.displayName,
      action: "contact_attempt",
      note: `${input.channel} (${deliveryStatus.replaceAll("_", " ")})`,
    },
  ];

  await db.runTransaction(async (tx) => {
    tx.set(contactRef, contactDoc);
    tx.update(db.collection(COLLECTIONS.followUpTasks).doc(task.id), {
      status: nextTaskStatus,
      history: nextHistory,
      updatedAt: now,
    });
  });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "followup.contact_recorded",
    entityType: "ContactHistory",
    entityId: contactRef.id,
    patientId: patient.id,
    summary: `Recorded ${input.channel} outreach (${deliveryStatus}) for follow-up task ${task.id}`,
  });

  return {
    contact: { id: contactRef.id, ...contactDoc },
    task: { ...task, status: nextTaskStatus, history: nextHistory, updatedAt: now },
  };
}

export interface DropOffRadarDashboardBundle {
  rules: FollowUpRule;
  summaryMetrics: {
    totalPatientsRequiringAttention: number;
    highPriorityTasks: number;
    overdueTasks: number;
    missedAppointmentFollowUps: number;
    patientsWithoutNextAppointment: number;
    inactiveTreatmentPlans: number;
    followUpsCompletedThisMonth: number;
  };
  sections: {
    todaysFollowUps: FollowUpTask[];
    overdueTreatmentSessions: FollowUpTask[];
    missedAppointments: FollowUpTask[];
    noFollowUpBooked: FollowUpTask[];
    inactivePatients: FollowUpTask[];
    upcomingMaintenanceReviews: TreatmentPackage[];
    refillRelatedFollowUps: FollowUpTask[];
    completedFollowUps: FollowUpTask[];
  };
  packages: TreatmentPackage[];
  contacts: ContactHistory[];
  analytics: DropOffAnalyticsReport;
}

export async function buildDropOffRadarDashboard(
  actor: AuthenticatedActor,
  patientIdFilter?: string
): Promise<DropOffRadarDashboardBundle> {
  const today = new Date().toISOString().slice(0, 10);
  const monthPrefix = today.slice(0, 7);

  const [rules, tasksSnap, packagesSnap, contactsSnap] = await Promise.all([
    getClinicFollowUpRule(actor.clinicId),
    clinicQuery(COLLECTIONS.followUpTasks, actor.clinicId)
      .orderBy("createdAt", "desc")
      .limit(300)
      .get(),
    clinicQuery(COLLECTIONS.treatmentPackages, actor.clinicId).get(),
    clinicQuery(COLLECTIONS.contactHistories, actor.clinicId)
      .orderBy("contactedAt", "desc")
      .limit(200)
      .get(),
  ]);

  let tasks = tasksSnap.docs.map((d) =>
    serializeDoc<FollowUpTask>(d.id, d.data())
  );
  let packages = packagesSnap.docs.map((d) =>
    serializeDoc<TreatmentPackage>(d.id, d.data())
  );
  let contacts = contactsSnap.docs.map((d) =>
    serializeDoc<ContactHistory>(d.id, d.data())
  );

  if (patientIdFilter) {
    tasks = tasks.filter((t) => t.patientId === patientIdFilter);
    packages = packages.filter((p) => p.patientId === patientIdFilter);
    contacts = contacts.filter((c) => c.patientId === patientIdFilter);
  }

  const activeTasks = tasks.filter(
    (t) => t.status !== "Completed" && t.status !== "Dismissed"
  );
  const maintenanceCutoff = addDaysIsoDate(
    today,
    rules.maintenanceUpcomingWindowDays
  );

  return {
    rules,
    summaryMetrics: {
      totalPatientsRequiringAttention: new Set(
        activeTasks.map((t) => t.patientId)
      ).size,
      highPriorityTasks: activeTasks.filter((t) => t.priority === "High").length,
      overdueTasks: activeTasks.filter((t) => t.dueDate < today).length,
      missedAppointmentFollowUps: activeTasks.filter(
        (t) => t.triggerRule === "C_missed_appointment"
      ).length,
      patientsWithoutNextAppointment: activeTasks.filter(
        (t) => t.triggerRule === "B_consultation_no_followup"
      ).length,
      inactiveTreatmentPlans: activeTasks.filter(
        (t) => t.triggerRule === "D_inactive_maintenance"
      ).length,
      followUpsCompletedThisMonth: tasks.filter(
        (t) =>
          t.status === "Completed" &&
          t.completedAt &&
          t.completedAt.startsWith(monthPrefix)
      ).length,
    },
    sections: {
      todaysFollowUps: activeTasks.filter((t) => t.dueDate === today),
      overdueTreatmentSessions: activeTasks.filter(
        (t) =>
          t.triggerRule === "A_overdue_session" ||
          t.triggerRule === "E_incomplete_package"
      ),
      missedAppointments: activeTasks.filter(
        (t) => t.triggerRule === "C_missed_appointment"
      ),
      noFollowUpBooked: activeTasks.filter(
        (t) => t.triggerRule === "B_consultation_no_followup"
      ),
      inactivePatients: activeTasks.filter(
        (t) => t.triggerRule === "D_inactive_maintenance"
      ),
      upcomingMaintenanceReviews: packages.filter(
        (p) =>
          p.status === "Active" &&
          p.nextExpectedSessionDate &&
          p.nextExpectedSessionDate >= today &&
          p.nextExpectedSessionDate <= maintenanceCutoff
      ),
      refillRelatedFollowUps: activeTasks.filter(
        (t) =>
          t.triggerRule === "F_routine_issue" ||
          t.triggerRule === "G_refill_request"
      ),
      completedFollowUps: tasks.filter((t) => t.status === "Completed"),
    },
    packages,
    contacts,
    analytics: computeDropOffAnalytics(tasks, contacts),
  };
}
