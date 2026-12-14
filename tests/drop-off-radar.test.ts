import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_FOLLOWUP_RULES,
  NEUTRAL_FOLLOWUP_TEMPLATES,
  renderNeutralTemplate,
} from "../src/config/follow-ups";
import {
  computeDropOffAnalytics,
  evaluateDropOffCandidates,
} from "../src/lib/repositories/drop-off-radar";
import type {
  Appointment,
  Consultation,
  ContactHistory,
  FollowUpTask,
  Patient,
  RefillRequest,
  RoutineCompletion,
  TreatmentPackage,
  TreatmentPlan,
} from "../src/types/domain";

const patient: Patient = {
  id: "pat_1",
  clinicId: "clinic_1",
  branchId: "branch_1",
  patientCode: "PT-2026-000001",
  fullName: "Kavya Nair",
  gender: "Female",
  mobile: "+91 98450 21904",
  assignedDoctorId: "doc_1",
  assignedDoctorName: "Dr. Meera",
  allergies: [],
  triggers: [],
  communicationConsent: true,
  marketingConsent: false,
  status: "Active",
  createdAt: "2026-10-01T09:00:00.000Z",
  updatedAt: "2026-10-01T09:00:00.000Z",
  deletedAt: null,
};

describe("Feature 03 — Treatment Package Drop-Off Radar", () => {
  it("detects overdue package sessions, No Show appointments, missing follow-ups, inactivity, routine issues, and refills", () => {
    const packages: TreatmentPackage[] = [
      {
        id: "pkg_1",
        clinicId: "clinic_1",
        branchId: "branch_1",
        patientId: "pat_1",
        patientName: "Kavya Nair",
        treatmentPlanId: "plan_1",
        packageName: "6-Session Peel",
        treatmentType: "Chemical Peel",
        totalSessions: 6,
        completedSessions: 2,
        remainingSessions: 4,
        startDate: "2026-11-01",
        recommendedIntervalDays: 14,
        nextExpectedSessionDate: "2026-12-05",
        status: "Active",
        assignedDoctorId: "doc_1",
        assignedDoctorName: "Dr. Meera",
        createdAt: "2026-11-01T09:00:00.000Z",
        updatedAt: "2026-11-01T09:00:00.000Z",
        deletedAt: null,
      },
    ];

    const appointments: Appointment[] = [
      {
        id: "apt_1",
        clinicId: "clinic_1",
        branchId: "branch_1",
        patientId: "pat_1",
        patientName: "Kavya Nair",
        patientCode: "PT-2026-000001",
        doctorId: "doc_1",
        doctorName: "Dr. Meera",
        startAt: "2026-12-10T10:00:00.000Z",
        durationMin: 20,
        serviceName: "Peel Session #3",
        visitType: "Follow-up",
        status: "No Show",
        createdAt: "2026-12-01T09:00:00.000Z",
        updatedAt: "2026-12-10T11:00:00.000Z",
        deletedAt: null,
      },
    ];

    const consultations: Consultation[] = [
      {
        id: "con_1",
        clinicId: "clinic_1",
        branchId: "branch_1",
        appointmentId: "apt_0",
        patientId: "pat_1",
        doctorId: "doc_1",
        doctorName: "Dr. Meera",
        chiefComplaint: "Acne",
        visitDate: "2026-12-01T10:00:00.000Z",
        recommendedFollowUpDays: 14,
        status: "completed",
        completedAt: "2026-12-01T10:30:00.000Z",
        createdAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:30:00.000Z",
        deletedAt: null,
      },
    ];

    const plans: TreatmentPlan[] = [
      {
        id: "plan_1",
        clinicId: "clinic_1",
        branchId: "branch_1",
        patientId: "pat_1",
        doctorId: "doc_1",
        doctorName: "Dr. Meera",
        title: "Acne Maintenance",
        condition: "Acne",
        status: "Active",
        lastVisitDate: "2026-10-01",
        createdAt: "2026-10-01T09:00:00.000Z",
        updatedAt: "2026-10-01T09:00:00.000Z",
        deletedAt: null,
      },
    ];

    const routineCompletions: RoutineCompletion[] = [
      {
        id: "comp_1",
        clinicId: "clinic_1",
        patientId: "pat_1",
        routineId: "rt_1",
        routineVersion: 1,
        stepId: "s1",
        timeSlot: "PM",
        scheduledDate: "2026-12-12",
        status: "issue_reported",
        issueNote: "Mild stinging",
        reviewRequested: true,
        completedAt: "2026-12-12T21:00:00.000Z",
        deletedAt: null,
      },
    ];

    const refillRequests: RefillRequest[] = [
      {
        id: "ref_1",
        clinicId: "clinic_1",
        patientId: "pat_1",
        patientName: "Kavya Nair",
        productUsageId: "u_1",
        productName: "Barrier Serum",
        response: "need_refill",
        deliveryChannelStatus: "internal_notification_only",
        resolutionStatus: "open",
        respondedAt: "2026-12-12T12:00:00.000Z",
        createdAt: "2026-12-12T12:00:00.000Z",
        updatedAt: "2026-12-12T12:00:00.000Z",
        deletedAt: null,
      },
    ];

    const candidates = evaluateDropOffCandidates({
      referenceDate: "2026-12-13",
      rules: DEFAULT_FOLLOWUP_RULES,
      patients: [patient],
      appointments,
      consultations,
      plans,
      packages,
      sessions: [],
      routineCompletions,
      refillRequests,
    });

    const rulesTriggered = new Set(candidates.map((c) => c.triggerRule));
    assert.equal(rulesTriggered.has("A_overdue_session"), true);
    assert.equal(rulesTriggered.has("B_consultation_no_followup"), true);
    assert.equal(rulesTriggered.has("C_missed_appointment"), true);
    assert.equal(rulesTriggered.has("D_inactive_maintenance"), true);
    assert.equal(rulesTriggered.has("F_routine_issue"), true);
    assert.equal(rulesTriggered.has("G_refill_request"), true);

    const overdue = candidates.find(
      (c) => c.triggerRule === "A_overdue_session"
    );
    assert.equal(overdue?.priority, "High");
    assert.equal(overdue?.idempotencyKey, "pkg_overdue:pkg_1:2026-12-05");
  });

  it("distinguishes attempted contacts from verified rebooking outcomes in analytics", () => {
    const tasks: FollowUpTask[] = [
      {
        id: "t1",
        clinicId: "clinic_1",
        branchId: "b1",
        patientId: "pat_1",
        patientName: "Kavya Nair",
        patientCode: "PT-1",
        triggerRule: "C_missed_appointment",
        idempotencyKey: "k1",
        triggerReason: "No Show",
        priority: "High",
        priorityReason: "No Show",
        dueDate: "2026-12-13",
        status: "Contacted",
        outcome: "pending",
        internalNotes: [],
        history: [],
        createdAt: "2026-12-12T10:00:00.000Z",
        updatedAt: "2026-12-13T10:00:00.000Z",
        deletedAt: null,
      },
      {
        id: "t2",
        clinicId: "clinic_1",
        branchId: "b1",
        patientId: "pat_2",
        patientName: "Arjun",
        patientCode: "PT-2",
        triggerRule: "C_missed_appointment",
        idempotencyKey: "k2",
        triggerReason: "No Show",
        priority: "High",
        priorityReason: "No Show",
        dueDate: "2026-12-13",
        status: "Completed",
        outcome: "rebooked",
        completedAt: "2026-12-12T14:00:00.000Z",
        internalNotes: [],
        history: [],
        createdAt: "2026-12-12T10:00:00.000Z",
        updatedAt: "2026-12-12T14:00:00.000Z",
        deletedAt: null,
      },
    ];

    const contacts: ContactHistory[] = [
      {
        id: "c1",
        clinicId: "clinic_1",
        patientId: "pat_1",
        taskId: "t1",
        channel: "Phone",
        messagePreview: "Neutral reminder",
        deliveryStatus: "logged_phone_call",
        consentVerified: true,
        sentById: "u1",
        sentByName: "Anjali",
        contactedAt: "2026-12-13T09:00:00.000Z",
        deletedAt: null,
      },
    ];

    const report = computeDropOffAnalytics(tasks, contacts);
    assert.equal(report.followUpsGenerated, 2);
    assert.equal(report.attemptedContactsCount, 1);
    assert.equal(report.followUpsCompleted, 1);
    assert.equal(report.verifiedRebookedCount, 1);
    assert.equal(report.missedAppointmentRecoveredCount, 1);
    assert.equal(report.averageCompletionHours, 4);
  });

  it("renders neutral communication templates without clinical diagnoses", () => {
    const rendered = renderNeutralTemplate(NEUTRAL_FOLLOWUP_TEMPLATES[0]!.body, {
      patientName: "Kavya Nair",
      clinicName: "Aarogya Skin Clinic",
    });
    assert.match(rendered, /Kavya Nair/);
    assert.match(rendered, /Aarogya Skin Clinic/);
    assert.doesNotMatch(rendered, /acne|psoriasis|melasma/i);
  });
});
