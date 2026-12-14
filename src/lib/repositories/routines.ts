import { z } from "zod";
import { DomainError, assertPatientScope } from "@/lib/api-response";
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
import { getPatientInClinic } from "@/lib/repositories/core";
import {
  createIdempotentFollowUpTask,
  getClinicFollowUpRule,
} from "@/lib/repositories/drop-off-radar";
import { addDaysIsoDate, diffDaysIsoDate } from "@/utils/date";
import type {
  Patient,
  ProductUsage,
  RefillRequest,
  RoutineCompletion,
  RoutineStep,
  RoutineVersion,
  SkincareProduct,
  SkincareRoutine,
} from "@/types/domain";

// ==========================================
// Schemas
// ==========================================

export const RoutineStepInputSchema = z.object({
  id: z.string().min(1).optional(),
  productId: z.string().optional(),
  productName: z.string().min(1).max(160),
  productCategory: z.string().min(1).max(80).default("Treatment"),
  brand: z.string().max(100).default(""),
  applicationOrder: z.number().int().min(1).max(50),
  quantityOrAmount: z.string().min(1).max(80),
  applicationInstructions: z.string().min(1).max(1000),
  frequency: z
    .enum(["daily", "alternate_days", "weekly", "custom"])
    .default("daily"),
  durationDays: z.number().int().min(1).max(730).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  timeSlot: z.enum(["AM", "PM", "Weekly", "Custom"]),
  daysOfWeek: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4, 5, 6]),
  doctorNotes: z.string().max(1000).optional(),
  patientInstructions: z.string().min(1).max(1000),
  referenceImageUrl: z.string().url().optional().or(z.literal("")),
  active: z.boolean().default(true),
  productVolume: z.number().positive().optional(),
  unitLabel: z
    .enum(["ml", "g", "drops", "pumps", "tablets", "units"])
    .optional(),
  estimatedDailyUsage: z.number().positive().optional(),
});

export const CreateRoutineSchema = z.object({
  patientId: z.string().min(1),
  branchId: z.string().min(1),
  title: z.string().min(2).max(160),
  scheduleType: z.enum(["morning", "evening", "weekly", "custom"]),
  steps: z.array(RoutineStepInputSchema).min(1),
  publishImmediately: z.boolean().default(false),
});

export const UpdateRoutineSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  scheduleType: z.enum(["morning", "evening", "weekly", "custom"]).optional(),
  steps: z.array(RoutineStepInputSchema).min(1).optional(),
  changeReason: z.string().min(2).max(500).optional(),
});

export const RecordCompletionSchema = z.object({
  patientId: z.string().min(1),
  routineId: z.string().min(1),
  stepId: z.string().min(1),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(["completed", "skipped", "issue_reported"]).default("completed"),
  issueNote: z.string().max(1000).optional(),
  reviewRequested: z.boolean().optional(),
});

export const RefillResponseSchema = z.object({
  patientId: z.string().min(1),
  productUsageId: z.string().min(1),
  response: z.enum([
    "need_refill",
    "still_have_product",
    "want_doctor_review",
    "no_longer_using",
  ]),
  patientNote: z.string().max(500).optional(),
});

// ==========================================
// Date & Pure Analytics / Depletion Math
// ==========================================

export { addDaysIsoDate, diffDaysIsoDate };

export function isStepScheduledOnDate(
  step: RoutineStep,
  dateStr: string
): boolean {
  if (!step.active) return false;
  if (dateStr < step.startDate) return false;
  if (step.endDate && dateStr > step.endDate) return false;
  if (step.durationDays && diffDaysIsoDate(step.startDate, dateStr) >= step.durationDays) {
    return false;
  }

  const [y, m, d] = dateStr.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();

  if (step.frequency === "daily") {
    return true;
  }
  if (step.frequency === "alternate_days") {
    const delta = diffDaysIsoDate(step.startDate, dateStr);
    return delta >= 0 && delta % 2 === 0;
  }
  if (step.frequency === "weekly" || step.frequency === "custom") {
    return step.daysOfWeek.includes(dayOfWeek);
  }
  return false;
}

export interface AdherenceAnalytics {
  formula: string;
  referenceDate: string;
  todayAdherencePct: number | null;
  weeklyAdherencePct: number | null;
  monthlyAdherencePct: number | null;
  amAdherencePct: number | null;
  pmAdherencePct: number | null;
  eligibleTodayCount: number;
  completedTodayCount: number;
  missedStepsCount: number;
  consistencyDays: number;
}

/**
 * Adherence % = (completed eligible scheduled steps / total eligible scheduled steps) * 100.
 * Strictly excludes future dates (> referenceDate) and non-applicable steps.
 */
export function computeRoutineAdherence(
  routines: SkincareRoutine[],
  completions: RoutineCompletion[],
  referenceDate: string = new Date().toISOString().slice(0, 10)
): AdherenceAnalytics {
  const activeRoutines = routines.filter(
    (r) => r.status === "published" && r.deletedAt === null
  );

  const completionMap = new Map<string, RoutineCompletion>();
  for (const c of completions) {
    if (c.deletedAt !== null) continue;
    completionMap.set(`${c.routineId}:${c.stepId}:${c.scheduledDate}`, c);
  }

  const windowStart30 = addDaysIsoDate(referenceDate, -29);
  const windowStart7 = addDaysIsoDate(referenceDate, -6);

  let todayTotal = 0;
  let todayDone = 0;
  let weekTotal = 0;
  let weekDone = 0;
  let monthTotal = 0;
  let monthDone = 0;
  let amTotal = 0;
  let amDone = 0;
  let pmTotal = 0;
  let pmDone = 0;
  let missedStepsCount = 0;
  let consistencyDays = 0;

  for (let offset = 0; offset < 30; offset++) {
    const dateStr = addDaysIsoDate(windowStart30, offset);
    if (dateStr > referenceDate) continue; // Exclude future dates

    let dayEligible = 0;
    let dayDone = 0;

    for (const routine of activeRoutines) {
      for (const step of routine.steps) {
        if (!isStepScheduledOnDate(step, dateStr)) continue;

        dayEligible += 1;
        const rec = completionMap.get(`${routine.id}:${step.id}:${dateStr}`);
        const isCompleted = rec?.status === "completed";
        if (isCompleted) {
          dayDone += 1;
        } else if (dateStr < referenceDate) {
          missedStepsCount += 1;
        }

        if (dateStr === referenceDate) {
          todayTotal += 1;
          if (isCompleted) todayDone += 1;
        }
        if (dateStr >= windowStart7) {
          weekTotal += 1;
          if (isCompleted) weekDone += 1;
        }
        monthTotal += 1;
        if (isCompleted) monthDone += 1;

        if (step.timeSlot === "AM") {
          amTotal += 1;
          if (isCompleted) amDone += 1;
        } else if (step.timeSlot === "PM") {
          pmTotal += 1;
          if (isCompleted) pmDone += 1;
        }
      }
    }

    if (dayEligible > 0 && dayDone === dayEligible) {
      consistencyDays += 1;
    }
  }

  const pct = (done: number, total: number): number | null =>
    total === 0 ? null : Math.round((done / total) * 100);

  return {
    formula:
      "completed eligible scheduled steps / total eligible scheduled steps * 100 (excluding future and non-applicable steps)",
    referenceDate,
    todayAdherencePct: pct(todayDone, todayTotal),
    weeklyAdherencePct: pct(weekDone, weekTotal),
    monthlyAdherencePct: pct(monthDone, monthTotal),
    amAdherencePct: pct(amDone, amTotal),
    pmAdherencePct: pct(pmDone, pmTotal),
    eligibleTodayCount: todayTotal,
    completedTodayCount: todayDone,
    missedStepsCount,
    consistencyDays,
  };
}

export function calculateDepletionEstimate(params: {
  totalQuantity: number;
  estimatedDailyUsage?: number;
  startDate: string;
  reminderDaysBefore?: number;
  referenceDate?: string;
}): {
  isExactUsageKnown: boolean;
  estimatedRemainingQuantity?: number;
  expectedDepletionDate?: string;
  reminderDate?: string;
  status: ProductUsage["status"];
} {
  const reminderDaysBefore = params.reminderDaysBefore ?? 5;
  const refDate = params.referenceDate ?? new Date().toISOString().slice(0, 10);

  if (!params.estimatedDailyUsage || params.estimatedDailyUsage <= 0) {
    // Do not pretend to know exact remaining quantity if usage rate is missing
    return {
      isExactUsageKnown: false,
      estimatedRemainingQuantity: undefined,
      expectedDepletionDate: undefined,
      reminderDate: undefined,
      status: "active",
    };
  }

  const totalDays = Math.max(
    1,
    Math.round(params.totalQuantity / params.estimatedDailyUsage)
  );
  const expectedDepletionDate = addDaysIsoDate(params.startDate, totalDays);
  const reminderDate = addDaysIsoDate(
    expectedDepletionDate,
    -Math.min(reminderDaysBefore, totalDays - 1)
  );
  const daysElapsed = Math.max(0, diffDaysIsoDate(params.startDate, refDate));
  const remaining = Math.max(
    0,
    Number(
      (params.totalQuantity - daysElapsed * params.estimatedDailyUsage).toFixed(
        2
      )
    )
  );

  let status: ProductUsage["status"] = "active";
  if (remaining <= 0 || refDate >= expectedDepletionDate) {
    status = "depleted";
  } else if (refDate >= reminderDate) {
    status = "low";
  }

  return {
    isExactUsageKnown: true,
    estimatedRemainingQuantity: remaining,
    expectedDepletionDate,
    reminderDate,
    status,
  };
}

// ==========================================
// Firestore CRUD, Versioning & Portal Isolation
// ==========================================

function normalizeSteps(
  rawSteps: z.infer<typeof RoutineStepInputSchema>[]
): RoutineStep[] {
  return [...rawSteps]
    .sort((a, b) => a.applicationOrder - b.applicationOrder)
    .map((s, index) => ({
      ...s,
      id: s.id ?? `step_${index + 1}_${Math.random().toString(36).slice(2, 6)}`,
      applicationOrder: index + 1,
      referenceImageUrl: s.referenceImageUrl || undefined,
    }));
}

function stripDoctorNotesForPatient(routine: SkincareRoutine): SkincareRoutine {
  return {
    ...routine,
    steps: routine.steps.map((s) => {
      const { doctorNotes: _dn, ...rest } = s;
      void _dn;
      return rest;
    }),
  };
}

export async function listPatientRoutines(
  actor: AuthenticatedActor,
  patientId: string
): Promise<SkincareRoutine[]> {
  assertPatientScope(actor, patientId);
  const snap = await clinicQuery(COLLECTIONS.skincareRoutines, actor.clinicId)
    .where("patientId", "==", patientId)
    .orderBy("updatedAt", "desc")
    .get();

  const routines = snap.docs.map((d) =>
    serializeDoc<SkincareRoutine>(d.id, d.data())
  );

  if (actor.role === "patient") {
    return routines
      .filter((r) => r.status === "published")
      .map(stripDoctorNotesForPatient);
  }
  return routines;
}

export async function listRoutineVersions(
  clinicId: string,
  routineId: string
): Promise<RoutineVersion[]> {
  const snap = await getAdminDb()
    .collection(COLLECTIONS.routineVersions)
    .where("clinicId", "==", clinicId)
    .where("routineId", "==", routineId)
    .orderBy("version", "desc")
    .get();
  return snap.docs.map((d) => serializeDoc<RoutineVersion>(d.id, d.data()));
}

async function syncProductUsagesForPublishedRoutine(
  actor: AuthenticatedActor,
  routine: SkincareRoutine
): Promise<void> {
  const db = getAdminDb();
  const now = nowIso();
  for (const step of routine.steps) {
    if (!step.active || !step.productVolume || step.productVolume <= 0) {
      continue;
    }
    const usageId = `${routine.id}__${step.id}`;
    const usageRef = db.collection(COLLECTIONS.productUsages).doc(usageId);
    const est = calculateDepletionEstimate({
      totalQuantity: step.productVolume,
      estimatedDailyUsage: step.estimatedDailyUsage,
      startDate: step.startDate,
      reminderDaysBefore: 5,
    });

    const usageDoc: Omit<ProductUsage, "id"> = {
      clinicId: actor.clinicId,
      patientId: routine.patientId,
      routineId: routine.id,
      stepId: step.id,
      productId: step.productId,
      productName: step.productName,
      productSize: `${step.productVolume} ${step.unitLabel ?? "units"}`,
      totalQuantity: step.productVolume,
      unitLabel: step.unitLabel ?? "units",
      estimatedDailyUsage: step.estimatedDailyUsage,
      estimatedRemainingQuantity: est.estimatedRemainingQuantity,
      isExactUsageKnown: est.isExactUsageKnown,
      startDate: step.startDate,
      expectedDepletionDate: est.expectedDepletionDate,
      reminderDaysBefore: 5,
      reminderDate: est.reminderDate,
      reminderStatus: est.reminderDate ? "scheduled" : "not_applicable",
      status: est.status,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await usageRef.set(usageDoc, { merge: true });
  }
}

export async function createSkincareRoutine(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof CreateRoutineSchema>
): Promise<SkincareRoutine> {
  const input = CreateRoutineSchema.parse(rawInput);
  const patient = await getPatientInClinic(actor.clinicId, input.patientId);
  if (!patient) {
    throw new DomainError("NOT_FOUND", "Patient not found in clinic", 404);
  }

  const db = getAdminDb();
  const now = nowIso();
  const routineRef = db.collection(COLLECTIONS.skincareRoutines).doc();
  const steps = normalizeSteps(input.steps);
  const status = input.publishImmediately ? "published" : "draft";

  const routine: Omit<SkincareRoutine, "id"> = {
    clinicId: actor.clinicId,
    branchId: input.branchId,
    patientId: input.patientId,
    doctorId: actor.doctorId ?? actor.userId,
    doctorName: actor.displayName,
    title: input.title.trim(),
    scheduleType: input.scheduleType,
    status,
    currentVersion: 1,
    publishedVersion: input.publishImmediately ? 1 : undefined,
    publishedAt: input.publishImmediately ? now : undefined,
    steps,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  const versionRef = db.collection(COLLECTIONS.routineVersions).doc();
  const versionSnapshot: Omit<RoutineVersion, "id"> = {
    clinicId: actor.clinicId,
    patientId: input.patientId,
    routineId: routineRef.id,
    version: 1,
    title: routine.title,
    scheduleType: routine.scheduleType,
    status,
    steps,
    changeReason: input.publishImmediately
      ? "Initial routine created and published"
      : "Initial draft created",
    createdById: actor.userId,
    createdByName: actor.displayName,
    publishedAt: input.publishImmediately ? now : undefined,
    createdAt: now,
  };

  await db.runTransaction(async (tx) => {
    tx.set(routineRef, routine);
    tx.set(versionRef, versionSnapshot);
  });

  const saved: SkincareRoutine = { id: routineRef.id, ...routine };
  if (input.publishImmediately) {
    await syncProductUsagesForPublishedRoutine(actor, saved);
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: input.publishImmediately
      ? "routine.published"
      : "routine.created_draft",
    entityType: "SkincareRoutine",
    entityId: routineRef.id,
    patientId: input.patientId,
    summary: `${input.publishImmediately ? "Published" : "Drafted"} ${input.scheduleType} routine '${routine.title}' (${steps.length} steps)`,
  });

  return saved;
}

export async function updateSkincareRoutine(
  actor: AuthenticatedActor,
  routineId: string,
  rawPatch: z.input<typeof UpdateRoutineSchema>
): Promise<SkincareRoutine> {
  const patch = UpdateRoutineSchema.parse(rawPatch);
  const existing = await getClinicDocument<SkincareRoutine>(
    COLLECTIONS.skincareRoutines,
    actor.clinicId,
    routineId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Skincare routine not found", 404);
  }

  // Clinical edits to a published routine must preserve previous version
  const nextVersion =
    existing.status === "published"
      ? existing.currentVersion + 1
      : existing.currentVersion;
  const now = nowIso();
  const nextSteps = patch.steps ? normalizeSteps(patch.steps) : existing.steps;
  const nextTitle = patch.title?.trim() ?? existing.title;
  const nextScheduleType = patch.scheduleType ?? existing.scheduleType;

  const db = getAdminDb();
  const routineRef = db.collection(COLLECTIONS.skincareRoutines).doc(routineId);
  const versionRef = db.collection(COLLECTIONS.routineVersions).doc();

  await db.runTransaction(async (tx) => {
    tx.update(routineRef, {
      title: nextTitle,
      scheduleType: nextScheduleType,
      steps: nextSteps,
      currentVersion: nextVersion,
      publishedVersion:
        existing.status === "published" ? nextVersion : existing.publishedVersion ?? null,
      updatedAt: now,
    });

    if (existing.status === "published") {
      tx.set(versionRef, {
        clinicId: actor.clinicId,
        patientId: existing.patientId,
        routineId,
        version: nextVersion,
        title: nextTitle,
        scheduleType: nextScheduleType,
        status: existing.status,
        steps: nextSteps,
        changeReason: patch.changeReason?.trim() || "Clinical routine update",
        createdById: actor.userId,
        createdByName: actor.displayName,
        publishedAt: now,
        createdAt: now,
      });
    }
  });

  const updated: SkincareRoutine = {
    ...existing,
    title: nextTitle,
    scheduleType: nextScheduleType,
    steps: nextSteps,
    currentVersion: nextVersion,
    publishedVersion:
      existing.status === "published" ? nextVersion : existing.publishedVersion,
    updatedAt: now,
  };

  if (existing.status === "published") {
    await syncProductUsagesForPublishedRoutine(actor, updated);
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "routine.updated",
    entityType: "SkincareRoutine",
    entityId: routineId,
    patientId: existing.patientId,
    reason: patch.changeReason,
    summary: `Updated routine '${nextTitle}' (v${nextVersion})`,
  });

  return updated;
}

export async function publishOrChangeRoutineStatus(
  actor: AuthenticatedActor,
  routineId: string,
  targetStatus: "published" | "paused" | "discontinued",
  reason?: string
): Promise<SkincareRoutine> {
  const existing = await getClinicDocument<SkincareRoutine>(
    COLLECTIONS.skincareRoutines,
    actor.clinicId,
    routineId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Skincare routine not found", 404);
  }

  const now = nowIso();
  const db = getAdminDb();
  const routineRef = db.collection(COLLECTIONS.skincareRoutines).doc(routineId);
  const versionRef = db.collection(COLLECTIONS.routineVersions).doc();
  const nextVersion =
    targetStatus === "published" && existing.publishedVersion
      ? existing.currentVersion + 1
      : existing.currentVersion;

  await db.runTransaction(async (tx) => {
    tx.update(routineRef, {
      status: targetStatus,
      currentVersion: nextVersion,
      publishedVersion:
        targetStatus === "published"
          ? nextVersion
          : existing.publishedVersion ?? null,
      publishedAt:
        targetStatus === "published" ? now : existing.publishedAt ?? null,
      updatedAt: now,
    });
    tx.set(versionRef, {
      clinicId: actor.clinicId,
      patientId: existing.patientId,
      routineId,
      version: nextVersion,
      title: existing.title,
      scheduleType: existing.scheduleType,
      status: targetStatus,
      steps: existing.steps,
      changeReason: reason?.trim() || `Routine status changed to ${targetStatus}`,
      createdById: actor.userId,
      createdByName: actor.displayName,
      publishedAt: targetStatus === "published" ? now : undefined,
      createdAt: now,
    });
  });

  const updated: SkincareRoutine = {
    ...existing,
    status: targetStatus,
    currentVersion: nextVersion,
    publishedVersion:
      targetStatus === "published" ? nextVersion : existing.publishedVersion,
    publishedAt: targetStatus === "published" ? now : existing.publishedAt,
    updatedAt: now,
  };

  if (targetStatus === "published") {
    await syncProductUsagesForPublishedRoutine(actor, updated);
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: `routine.${targetStatus}`,
    entityType: "SkincareRoutine",
    entityId: routineId,
    patientId: existing.patientId,
    reason,
    summary: `Routine '${existing.title}' marked ${targetStatus} (v${nextVersion})`,
  });

  return updated;
}

export async function copyRoutineWithReview(
  actor: AuthenticatedActor,
  sourceRoutineId: string,
  targetPatientId?: string
): Promise<SkincareRoutine> {
  const source = await getClinicDocument<SkincareRoutine>(
    COLLECTIONS.skincareRoutines,
    actor.clinicId,
    sourceRoutineId
  );
  if (!source) {
    throw new DomainError("NOT_FOUND", "Source routine not found", 404);
  }
  const patientId = targetPatientId ?? source.patientId;
  const today = new Date().toISOString().slice(0, 10);
  return createSkincareRoutine(actor, {
    patientId,
    branchId: source.branchId,
    title: `${source.title} (Copy for Review)`,
    scheduleType: source.scheduleType,
    steps: source.steps.map((s) => ({
      ...s,
      id: undefined,
      startDate: today,
      endDate: undefined,
    })),
    publishImmediately: false,
  });
}

// ==========================================
// Step Completions & Duplicate Prevention
// ==========================================

export function buildCompletionDocId(params: {
  patientId: string;
  routineId: string;
  routineVersion: number;
  stepId: string;
  scheduledDate: string;
}): string {
  return `${params.patientId}__${params.routineId}__v${params.routineVersion}__${params.stepId}__${params.scheduledDate}`;
}

export async function recordRoutineStepCompletion(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof RecordCompletionSchema>
): Promise<RoutineCompletion> {
  const input = RecordCompletionSchema.parse(rawInput);
  assertPatientScope(actor, input.patientId);

  const routine = await getClinicDocument<SkincareRoutine>(
    COLLECTIONS.skincareRoutines,
    actor.clinicId,
    input.routineId
  );
  if (!routine || routine.patientId !== input.patientId) {
    throw new DomainError("NOT_FOUND", "Routine not found for patient", 404);
  }
  if (routine.status !== "published") {
    throw new DomainError(
      "ROUTINE_NOT_PUBLISHED",
      "Only published routines can record step completions.",
      400
    );
  }
  const step = routine.steps.find((s) => s.id === input.stepId);
  if (!step) {
    throw new DomainError("STEP_NOT_FOUND", "Routine step not found", 404);
  }

  const version = routine.publishedVersion ?? routine.currentVersion;
  const completionId = buildCompletionDocId({
    patientId: input.patientId,
    routineId: input.routineId,
    routineVersion: version,
    stepId: input.stepId,
    scheduledDate: input.scheduledDate,
  });

  const db = getAdminDb();
  const docRef = db.collection(COLLECTIONS.routineCompletions).doc(completionId);
  const now = nowIso();

  const completion: Omit<RoutineCompletion, "id"> = {
    clinicId: actor.clinicId,
    patientId: input.patientId,
    routineId: input.routineId,
    routineVersion: version,
    stepId: input.stepId,
    timeSlot: step.timeSlot,
    scheduledDate: input.scheduledDate,
    status: input.status,
    completedAt: now,
    issueNote: input.issueNote?.trim() || undefined,
    reviewRequested: Boolean(input.reviewRequested),
    deletedAt: null,
  };

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(docRef);
    if (snap.exists) {
      throw new DomainError(
        "DUPLICATE_COMPLETION",
        "This scheduled routine step has already been recorded for this date.",
        409
      );
    }
    tx.set(docRef, completion);
  });

  if (input.status === "issue_reported" || input.reviewRequested) {
    await db.collection(COLLECTIONS.notifications).doc().set({
      clinicId: actor.clinicId,
      patientId: input.patientId,
      title: `Routine issue / review requested`,
      body: `${step.productName}: ${input.issueNote?.trim() || "Patient requested doctor review"}`,
      category: "routine_issue",
      read: false,
      createdAt: now,
    });

    const [patient, rules] = await Promise.all([
      getPatientInClinic(actor.clinicId, input.patientId),
      getClinicFollowUpRule(actor.clinicId),
    ]);
    if (patient) {
      await createIdempotentFollowUpTask(actor, {
        patientId: patient.id,
        patientName: patient.fullName,
        patientCode: patient.patientCode,
        branchId: patient.branchId,
        triggerRule: "F_routine_issue",
        idempotencyKey: `routine_issue:${completionId}`,
        triggerReason: `Patient reported skincare routine issue on ${input.scheduledDate}: ${input.issueNote?.trim() || "Doctor review requested"}`,
        priority: rules.rulePriorities.F_routine_issue,
        priorityReason: "Routine tolerance issue or doctor review request.",
        dueDate: input.scheduledDate,
      });
    }
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "routine.step_completed",
    entityType: "RoutineCompletion",
    entityId: completionId,
    patientId: input.patientId,
    summary: `Recorded ${input.status} for '${step.productName}' on ${input.scheduledDate}`,
  });

  return { id: completionId, ...completion };
}

export async function listPatientCompletions(
  actor: AuthenticatedActor,
  patientId: string
): Promise<RoutineCompletion[]> {
  assertPatientScope(actor, patientId);
  const snap = await clinicQuery(COLLECTIONS.routineCompletions, actor.clinicId)
    .where("patientId", "==", patientId)
    .orderBy("scheduledDate", "desc")
    .limit(500)
    .get();
  return snap.docs.map((d) => serializeDoc<RoutineCompletion>(d.id, d.data()));
}

// ==========================================
// Product Usage & Smart Refill Engine
// ==========================================

export async function listPatientProductUsages(
  actor: AuthenticatedActor,
  patientId: string
): Promise<ProductUsage[]> {
  assertPatientScope(actor, patientId);
  const snap = await clinicQuery(COLLECTIONS.productUsages, actor.clinicId)
    .where("patientId", "==", patientId)
    .get();
  return snap.docs.map((d) => serializeDoc<ProductUsage>(d.id, d.data()));
}

export async function adjustProductUsageQuantity(
  actor: AuthenticatedActor,
  usageId: string,
  estimatedRemainingQuantity: number
): Promise<ProductUsage> {
  const existing = await getClinicDocument<ProductUsage>(
    COLLECTIONS.productUsages,
    actor.clinicId,
    usageId
  );
  if (!existing) {
    throw new DomainError("NOT_FOUND", "Product usage record not found", 404);
  }
  assertPatientScope(actor, existing.patientId);

  const today = new Date().toISOString().slice(0, 10);
  const now = nowIso();
  const est = calculateDepletionEstimate({
    totalQuantity: Math.max(0, estimatedRemainingQuantity),
    estimatedDailyUsage: existing.estimatedDailyUsage,
    startDate: today,
    reminderDaysBefore: existing.reminderDaysBefore,
    referenceDate: today,
  });

  const patch: Partial<ProductUsage> = {
    estimatedRemainingQuantity: Math.max(0, estimatedRemainingQuantity),
    isExactUsageKnown: Boolean(existing.estimatedDailyUsage),
    expectedDepletionDate: est.expectedDepletionDate,
    reminderDate: est.reminderDate,
    status: estimatedRemainingQuantity <= 0 ? "depleted" : est.status,
    updatedAt: now,
  };

  await getAdminDb()
    .collection(COLLECTIONS.productUsages)
    .doc(usageId)
    .update(patch);

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "product_usage.adjusted",
    entityType: "ProductUsage",
    entityId: usageId,
    patientId: existing.patientId,
    summary: `Adjusted remaining '${existing.productName}' quantity to ${estimatedRemainingQuantity} ${existing.unitLabel}`,
  });

  return { ...existing, ...patch };
}

export async function submitPatientRefillResponse(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof RefillResponseSchema>
): Promise<RefillRequest> {
  const input = RefillResponseSchema.parse(rawInput);
  assertPatientScope(actor, input.patientId);

  const patient = await getPatientInClinic(actor.clinicId, input.patientId);
  if (!patient) {
    throw new DomainError("NOT_FOUND", "Patient not found", 404);
  }
  const usage = await getClinicDocument<ProductUsage>(
    COLLECTIONS.productUsages,
    actor.clinicId,
    input.productUsageId
  );
  if (!usage || usage.patientId !== input.patientId) {
    throw new DomainError("NOT_FOUND", "Product usage record not found", 404);
  }

  const statuses = getIntegrationStatuses();
  const whatsappConnected = Boolean(
    statuses.find((s) => s.key === "whatsapp")?.connected
  );
  const smsConnected = Boolean(
    statuses.find((s) => s.key === "sms")?.connected
  );
  const hasProvider = whatsappConnected || smsConnected;
  const deliveryChannelStatus: RefillRequest["deliveryChannelStatus"] =
    !patient.communicationConsent
      ? "internal_notification_only"
      : hasProvider
        ? "queued_pending_provider"
        : "internal_notification_only";

  const db = getAdminDb();
  const now = nowIso();
  const reqRef = db.collection(COLLECTIONS.refillRequests).doc();
  const refillReq: Omit<RefillRequest, "id"> = {
    clinicId: actor.clinicId,
    patientId: input.patientId,
    patientName: patient.fullName,
    productUsageId: usage.id,
    productName: usage.productName,
    response: input.response,
    patientNote: input.patientNote?.trim() || undefined,
    deliveryChannelStatus,
    resolutionStatus: "open",
    respondedAt: now,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await db.runTransaction(async (tx) => {
    tx.set(reqRef, refillReq);
    tx.update(db.collection(COLLECTIONS.productUsages).doc(usage.id), {
      reminderStatus: "responded",
      status:
        input.response === "no_longer_using"
          ? "discontinued"
          : input.response === "need_refill"
            ? "low"
            : usage.status,
      updatedAt: now,
    });
    tx.set(db.collection(COLLECTIONS.notifications).doc(), {
      clinicId: actor.clinicId,
      patientId: input.patientId,
      title: `Refill response: ${input.response.replaceAll("_", " ")}`,
      body: `${patient.fullName} responded '${input.response.replaceAll("_", " ")}' for ${usage.productName}.`,
      category: "refill_request",
      read: false,
      createdAt: now,
    });
  });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "refill.response_recorded",
    entityType: "RefillRequest",
    entityId: reqRef.id,
    patientId: input.patientId,
    summary: `${patient.fullName} selected '${input.response}' for ${usage.productName}`,
  });

  if (
    input.response === "need_refill" ||
    input.response === "want_doctor_review"
  ) {
    const rules = await getClinicFollowUpRule(actor.clinicId);
    await createIdempotentFollowUpTask(actor, {
      patientId: patient.id,
      patientName: patient.fullName,
      patientCode: patient.patientCode,
      branchId: patient.branchId,
      triggerRule: "G_refill_request",
      idempotencyKey: `refill_req:${reqRef.id}`,
      triggerReason: `Patient selected '${input.response.replaceAll("_", " ")}' for ${usage.productName}.`,
      priority:
        input.response === "want_doctor_review"
          ? "Medium"
          : rules.rulePriorities.G_refill_request,
      priorityReason:
        input.response === "want_doctor_review"
          ? "Patient requested doctor review during refill check."
          : "Confirmed product refill request.",
      dueDate: now.slice(0, 10),
      relatedRefillRequestId: reqRef.id,
    });
  }

  return { id: reqRef.id, ...refillReq };
}

export async function runRefillReminderEvaluation(
  actor: AuthenticatedActor,
  referenceDate: string = new Date().toISOString().slice(0, 10)
): Promise<{
  evaluated: number;
  queuedPendingProvider: number;
  internalOnlyNoConsentOrConfig: number;
}> {
  const snap = await clinicQuery(COLLECTIONS.productUsages, actor.clinicId)
    .where("reminderStatus", "==", "scheduled")
    .get();
  const usages = snap.docs.map((d) => serializeDoc<ProductUsage>(d.id, d.data()));

  const statuses = getIntegrationStatuses();
  const hasConnectedMessenger = statuses.some(
    (s) =>
      (s.key === "whatsapp" || s.key === "sms" || s.key === "email") &&
      s.connected
  );

  let queuedPendingProvider = 0;
  let internalOnlyNoConsentOrConfig = 0;
  const db = getAdminDb();
  const now = nowIso();

  for (const usage of usages) {
    if (!usage.reminderDate || usage.reminderDate > referenceDate) continue;
    const patient = await getPatientInClinic(actor.clinicId, usage.patientId);
    const canSendExternal =
      Boolean(patient?.communicationConsent) && hasConnectedMessenger;

    const nextReminderStatus = canSendExternal
      ? "queued_pending_provider"
      : "queued_pending_provider";
    if (canSendExternal) {
      queuedPendingProvider += 1;
    } else {
      internalOnlyNoConsentOrConfig += 1;
    }

    await db.collection(COLLECTIONS.productUsages).doc(usage.id).update({
      reminderStatus: nextReminderStatus,
      status: usage.status === "active" ? "low" : usage.status,
      updatedAt: now,
    });

    await db.collection(COLLECTIONS.notifications).doc().set({
      clinicId: actor.clinicId,
      patientId: usage.patientId,
      title: `Product refill reminder due: ${usage.productName}`,
      body: canSendExternal
        ? `Reminder queued for ${patient?.fullName ?? usage.patientId} (provider delivery pending).`
        : `Internal reminder only — ${!patient?.communicationConsent ? "communication consent not granted" : "messaging provider not connected"}.`,
      category: "refill_reminder",
      read: false,
      createdAt: now,
    });
  }

  return {
    evaluated: usages.length,
    queuedPendingProvider,
    internalOnlyNoConsentOrConfig,
  };
}

export async function listSkincareProducts(
  clinicId: string
): Promise<SkincareProduct[]> {
  const snap = await clinicQuery(COLLECTIONS.skincareProducts, clinicId).get();
  return snap.docs.map((d) => serializeDoc<SkincareProduct>(d.id, d.data()));
}

export interface RoutineCrmDashboardData {
  metrics: {
    activeRoutinesCount: number;
    lowAdherencePatientsCount: number;
    upcomingDepletionsCount: number;
    openRefillRequestsCount: number;
    reportedIssuesCount: number;
    recentlyPublishedCount: number;
  };
  routines: Array<
    SkincareRoutine & {
      patientName?: string;
      weeklyAdherencePct: number | null;
    }
  >;
  upcomingDepletions: ProductUsage[];
  refillRequests: RefillRequest[];
  reportedIssues: RoutineCompletion[];
}

export async function buildRoutineCrmDashboard(
  actor: AuthenticatedActor,
  filters: {
    doctorId?: string;
    status?: SkincareRoutine["status"];
    patientId?: string;
  } = {}
): Promise<RoutineCrmDashboardData> {
  const [patientsSnap, routinesSnap, completionsSnap, usagesSnap, refillsSnap] =
    await Promise.all([
      clinicQuery(COLLECTIONS.patients, actor.clinicId).get(),
      clinicQuery(COLLECTIONS.skincareRoutines, actor.clinicId).get(),
      clinicQuery(COLLECTIONS.routineCompletions, actor.clinicId).limit(500).get(),
      clinicQuery(COLLECTIONS.productUsages, actor.clinicId).get(),
      clinicQuery(COLLECTIONS.refillRequests, actor.clinicId)
        .orderBy("respondedAt", "desc")
        .limit(100)
        .get(),
    ]);

  const patientMap = new Map<string, Patient>();
  for (const d of patientsSnap.docs) {
    const p = serializeDoc<Patient>(d.id, d.data());
    patientMap.set(p.id, p);
  }

  let routines = routinesSnap.docs.map((d) =>
    serializeDoc<SkincareRoutine>(d.id, d.data())
  );
  if (filters.doctorId) {
    routines = routines.filter((r) => r.doctorId === filters.doctorId);
  }
  if (filters.status) {
    routines = routines.filter((r) => r.status === filters.status);
  }
  if (filters.patientId) {
    routines = routines.filter((r) => r.patientId === filters.patientId);
  }

  const completions = completionsSnap.docs.map((d) =>
    serializeDoc<RoutineCompletion>(d.id, d.data())
  );
  const usages = usagesSnap.docs.map((d) =>
    serializeDoc<ProductUsage>(d.id, d.data())
  );
  const refills = refillsSnap.docs.map((d) =>
    serializeDoc<RefillRequest>(d.id, d.data())
  );

  const enrichedRoutines = routines.map((r) => {
    const patCompletions = completions.filter((c) => c.patientId === r.patientId);
    const adh = computeRoutineAdherence([r], patCompletions);
    return {
      ...r,
      patientName: patientMap.get(r.patientId)?.fullName,
      weeklyAdherencePct: adh.weeklyAdherencePct,
    };
  });

  const lowAdherencePatients = new Set(
    enrichedRoutines
      .filter(
        (r) =>
          r.status === "published" &&
          r.weeklyAdherencePct !== null &&
          r.weeklyAdherencePct < 60
      )
      .map((r) => r.patientId)
  );

  const upcomingDepletions = usages.filter(
    (u) => u.status === "low" || u.status === "depleted"
  );
  const reportedIssues = completions.filter(
    (c) => c.status === "issue_reported" || c.reviewRequested
  );
  const sevenDaysAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();

  return {
    metrics: {
      activeRoutinesCount: routines.filter((r) => r.status === "published")
        .length,
      lowAdherencePatientsCount: lowAdherencePatients.size,
      upcomingDepletionsCount: upcomingDepletions.length,
      openRefillRequestsCount: refills.filter(
        (r) => r.resolutionStatus === "open"
      ).length,
      reportedIssuesCount: reportedIssues.length,
      recentlyPublishedCount: routines.filter(
        (r) =>
          r.status === "published" &&
          r.publishedAt &&
          r.publishedAt >= sevenDaysAgo
      ).length,
    },
    routines: enrichedRoutines,
    upcomingDepletions,
    refillRequests: refills,
    reportedIssues,
  };
}
