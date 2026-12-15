import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildCompletionDocId,
  calculateDepletionEstimate,
  computeRoutineAdherence,
  isStepScheduledOnDate,
} from "../src/lib/repositories/routines";
import type { RoutineCompletion, SkincareRoutine } from "../src/types/domain";

function makeRoutine(overrides: Partial<SkincareRoutine> = {}): SkincareRoutine {
  return {
    id: "rt_1",
    clinicId: "clinic_1",
    branchId: "branch_1",
    patientId: "pat_1",
    doctorId: "doc_1",
    doctorName: "Dr. Meera",
    title: "AM/PM Barrier Routine",
    scheduleType: "morning",
    status: "published",
    currentVersion: 1,
    publishedVersion: 1,
    steps: [
      {
        id: "step_am",
        productName: "Gentle Cleanser",
        productCategory: "Cleanser",
        brand: "Derm",
        applicationOrder: 1,
        quantityOrAmount: "1 pump",
        applicationInstructions: "Wash gently",
        frequency: "daily",
        startDate: "2026-12-10",
        timeSlot: "AM",
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        patientInstructions: "Wash gently every morning",
        active: true,
      },
      {
        id: "step_pm",
        productName: "Azelaic Cream",
        productCategory: "Treatment",
        brand: "Derm",
        applicationOrder: 2,
        quantityOrAmount: "Pea-sized",
        applicationInstructions: "Apply thin layer",
        frequency: "daily",
        startDate: "2026-12-10",
        timeSlot: "PM",
        daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
        patientInstructions: "Apply thin layer at night",
        active: true,
      },
    ],
    createdAt: "2026-12-10T09:00:00.000Z",
    updatedAt: "2026-12-10T09:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("Feature 02 — AM/PM Routine & Smart Refill CRM", () => {
  it("evaluates step schedules accurately and ignores inactive/future dates", () => {
    const routine = makeRoutine();
    const step = routine.steps[0]!;
    assert.equal(isStepScheduledOnDate(step, "2026-12-09"), false);
    assert.equal(isStepScheduledOnDate(step, "2026-12-10"), true);

    const altStep = { ...step, frequency: "alternate_days" as const };
    assert.equal(isStepScheduledOnDate(altStep, "2026-12-10"), true);
    assert.equal(isStepScheduledOnDate(altStep, "2026-12-11"), false);
    assert.equal(isStepScheduledOnDate(altStep, "2026-12-12"), true);
  });

  it("computes adherence strictly from eligible past/today steps excluding future steps", () => {
    const routine = makeRoutine();
    // Reference date: 2026-12-11 (2 eligible days: Dec 10 and Dec 11 -> 4 total eligible steps)
    const completions: RoutineCompletion[] = [
      {
        id: buildCompletionDocId({
          patientId: "pat_1",
          routineId: "rt_1",
          routineVersion: 1,
          stepId: "step_am",
          scheduledDate: "2026-12-10",
        }),
        clinicId: "clinic_1",
        patientId: "pat_1",
        routineId: "rt_1",
        routineVersion: 1,
        stepId: "step_am",
        timeSlot: "AM",
        scheduledDate: "2026-12-10",
        status: "completed",
        completedAt: "2026-12-10T08:00:00.000Z",
        deletedAt: null,
      },
      {
        id: buildCompletionDocId({
          patientId: "pat_1",
          routineId: "rt_1",
          routineVersion: 1,
          stepId: "step_am",
          scheduledDate: "2026-12-11",
        }),
        clinicId: "clinic_1",
        patientId: "pat_1",
        routineId: "rt_1",
        routineVersion: 1,
        stepId: "step_am",
        timeSlot: "AM",
        scheduledDate: "2026-12-11",
        status: "completed",
        completedAt: "2026-12-11T08:00:00.000Z",
        deletedAt: null,
      },
      // Future completion should be excluded from Dec 11 adherence
      {
        id: buildCompletionDocId({
          patientId: "pat_1",
          routineId: "rt_1",
          routineVersion: 1,
          stepId: "step_pm",
          scheduledDate: "2026-12-15",
        }),
        clinicId: "clinic_1",
        patientId: "pat_1",
        routineId: "rt_1",
        routineVersion: 1,
        stepId: "step_pm",
        timeSlot: "PM",
        scheduledDate: "2026-12-15",
        status: "completed",
        completedAt: "2026-12-15T20:00:00.000Z",
        deletedAt: null,
      },
    ];

    const adh = computeRoutineAdherence([routine], completions, "2026-12-11");
    assert.equal(adh.eligibleTodayCount, 2);
    assert.equal(adh.completedTodayCount, 1);
    assert.equal(adh.todayAdherencePct, 50);
    assert.equal(adh.amAdherencePct, 100);
    assert.equal(adh.pmAdherencePct, 0);
    assert.equal(adh.weeklyAdherencePct, 50);
    assert.equal(adh.missedStepsCount, 1);
  });

  it("calculates depletion dates & reminder threshold and avoids pretending exactness when usage is unknown", () => {
    const est = calculateDepletionEstimate({
      totalQuantity: 30,
      estimatedDailyUsage: 1,
      startDate: "2026-12-01",
      reminderDaysBefore: 5,
      referenceDate: "2026-12-26",
    });

    assert.equal(est.isExactUsageKnown, true);
    assert.equal(est.expectedDepletionDate, "2026-12-31");
    assert.equal(est.reminderDate, "2026-12-26");
    assert.equal(est.estimatedRemainingQuantity, 5);
    assert.equal(est.status, "low");

    const unknown = calculateDepletionEstimate({
      totalQuantity: 30,
      startDate: "2026-12-01",
      referenceDate: "2026-12-26",
    });
    assert.equal(unknown.isExactUsageKnown, false);
    assert.equal(unknown.estimatedRemainingQuantity, undefined);
    assert.equal(unknown.expectedDepletionDate, undefined);
  });

  it("generates deterministic idempotent completion keys per step, version, and date", () => {
    const k1 = buildCompletionDocId({
      patientId: "p1",
      routineId: "r1",
      routineVersion: 2,
      stepId: "s1",
      scheduledDate: "2026-12-13",
    });
    const k2 = buildCompletionDocId({
      patientId: "p1",
      routineId: "r1",
      routineVersion: 2,
      stepId: "s1",
      scheduledDate: "2026-12-13",
    });
    assert.equal(k1, k2);
    assert.equal(k1, "p1__r1__v2__s1__2026-12-13");
  });
});
