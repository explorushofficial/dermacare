import { DomainError, assertPatientScope } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getAdminDb } from "@/lib/firebase/admin";
import type { AuthenticatedActor } from "@/lib/firebase/auth";
import {
  COLLECTIONS,
  getClinicDocument,
  listClinicDocsForPatient,
  nowIso,
} from "@/lib/firebase/firestore";
import {
  computeRoutineAdherence,
  listPatientCompletions,
  listPatientProductUsages,
  listPatientRoutines,
} from "@/lib/repositories/routines";
import { buildSkinJourneyBundle } from "@/lib/repositories/skin-journey";
import type {
  Appointment,
  ClinicMessage,
  ClinicalObservation,
  Prescription,
  RefillRequest,
  TreatmentPackage,
  TreatmentPlan,
  TreatmentSession,
} from "@/types/domain";

export interface PatientSafeTreatmentSession {
  id: string;
  packageId: string;
  treatmentPlanId: string;
  sessionNumber: number;
  scheduledDate: string;
  completedAt?: string;
  bodyArea?: string;
  postCare?: string;
  status: TreatmentSession["status"];
}

export interface PatientSafeReminder {
  id: string;
  category: "session" | "refill" | "appointment";
  title: string;
  dueDate: string;
  detail: string;
}

export interface SkinPassportPayload {
  patient: {
    id: string;
    patientCode: string;
    fullName: string;
    age?: number;
    dob?: string;
    gender: string;
    mobile: string;
    email?: string;
    assignedDoctorName: string;
    allergies: string[];
    communicationConsent: boolean;
    marketingConsent: boolean;
  };
  skinJourney: {
    photos: Awaited<ReturnType<typeof buildSkinJourneyBundle>>["photos"];
    comparisons: Awaited<ReturnType<typeof buildSkinJourneyBundle>>["comparisons"];
    approvedObservations: Array<{
      id: string;
      regionLabel: string;
      condition: string;
      severity: string;
      patientNote: string;
      observedAt: string;
    }>;
    timeline: Awaited<ReturnType<typeof buildSkinJourneyBundle>>["timeline"];
    consents: Awaited<ReturnType<typeof buildSkinJourneyBundle>>["consents"];
  };
  routines: {
    items: Awaited<ReturnType<typeof listPatientRoutines>>;
    completions: Awaited<ReturnType<typeof listPatientCompletions>>;
    productUsages: Awaited<ReturnType<typeof listPatientProductUsages>>;
    refillRequests: RefillRequest[];
    adherence: ReturnType<typeof computeRoutineAdherence>;
  };
  prescriptions: Prescription[];
  treatments: {
    plans: TreatmentPlan[];
    packages: TreatmentPackage[];
    sessions: PatientSafeTreatmentSession[];
  };
  appointments: Appointment[];
  messages: ClinicMessage[];
  reminders: PatientSafeReminder[];
}

export async function buildPatientSkinPassport(
  actor: AuthenticatedActor
): Promise<SkinPassportPayload> {
  if (actor.role !== "patient" || !actor.patientId) {
    throw new DomainError(
      "PATIENT_ACCOUNT_REQUIRED",
      "An active patient membership is required to open Skin Passport.",
      403
    );
  }

  const patientId = actor.patientId;
  assertPatientScope(actor, patientId);

  const [
    journeyBundle,
    routines,
    completions,
    productUsages,
    refillRaw,
    obsRaw,
    rxRaw,
    plans,
    packages,
    sessRaw,
    aptRaw,
    msgRaw,
  ] = await Promise.all([
    buildSkinJourneyBundle(actor, patientId),
    listPatientRoutines(actor, patientId),
    listPatientCompletions(actor, patientId),
    listPatientProductUsages(actor, patientId),
    listClinicDocsForPatient<RefillRequest>(
      COLLECTIONS.refillRequests,
      actor.clinicId,
      patientId
    ),
    listClinicDocsForPatient<ClinicalObservation>(
      COLLECTIONS.clinicalObservations,
      actor.clinicId,
      patientId
    ),
    listClinicDocsForPatient<Prescription>(
      COLLECTIONS.prescriptions,
      actor.clinicId,
      patientId
    ),
    listClinicDocsForPatient<TreatmentPlan>(
      COLLECTIONS.treatmentPlans,
      actor.clinicId,
      patientId
    ),
    listClinicDocsForPatient<TreatmentPackage>(
      COLLECTIONS.treatmentPackages,
      actor.clinicId,
      patientId
    ),
    listClinicDocsForPatient<TreatmentSession>(
      COLLECTIONS.treatmentSessions,
      actor.clinicId,
      patientId
    ),
    listClinicDocsForPatient<Appointment>(
      COLLECTIONS.appointments,
      actor.clinicId,
      patientId
    ),
    listClinicDocsForPatient<ClinicMessage>(
      COLLECTIONS.clinicMessages,
      actor.clinicId,
      patientId
    ),
  ]);

  const refillRequests = refillRaw
    .sort((a, b) => b.respondedAt.localeCompare(a.respondedAt))
    .slice(0, 30);

  const approvedObservations = obsRaw
    .filter((o) => o.status === "active" && o.sharedWithPatient === true)
    .map((o) => ({
      id: o.id,
      regionLabel: o.regionLabel,
      condition: o.condition,
      severity: o.severity,
      patientNote: o.patientNote || "",
      observedAt: o.observedAt,
    }));

  const prescriptions = rxRaw
    .filter((rx) => rx.sharedWithPatient === true && rx.status === "issued")
    .sort((a, b) => b.prescribedDate.localeCompare(a.prescribedDate));

  const sessions: PatientSafeTreatmentSession[] = sessRaw
    .sort((a, b) => a.sessionNumber - b.sessionNumber)
    .map((s) => ({
      id: s.id,
      packageId: s.packageId,
      treatmentPlanId: s.treatmentPlanId,
      sessionNumber: s.sessionNumber,
      scheduledDate: s.scheduledDate,
      completedAt: s.completedAt,
      bodyArea: s.bodyArea,
      postCare: s.postCare,
      status: s.status,
    }));

  const appointments = aptRaw
    .sort((a, b) => b.startAt.localeCompare(a.startAt))
    .slice(0, 50);

  const messages = msgRaw
    .filter((m) => m.visibleToPatient === true && m.isInternalNote === false)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Derive patient-safe reminders without exposing internal Drop-Off Radar tasks/scores
  const reminders: PatientSafeReminder[] = [];
  for (const pkg of packages) {
    if (
      pkg.status === "Active" &&
      pkg.remainingSessions > 0 &&
      pkg.nextExpectedSessionDate
    ) {
      reminders.push({
        id: `rem_pkg_${pkg.id}`,
        category: "session",
        title: `${pkg.packageName} — Next Session`,
        dueDate: pkg.nextExpectedSessionDate,
        detail: `${pkg.remainingSessions} of ${pkg.totalSessions} sessions remaining`,
      });
    }
  }
  for (const usage of productUsages) {
    if (usage.status === "low" || usage.status === "depleted") {
      reminders.push({
        id: `rem_ref_${usage.id}`,
        category: "refill",
        title: `Refill check: ${usage.productName}`,
        dueDate: usage.expectedDepletionDate ?? nowIso().slice(0, 10),
        detail: "Confirm in My Routine if you need a clinic refill",
      });
    }
  }

  const adherence = computeRoutineAdherence(routines, completions);

  const approvedTimelineItems = [
    ...journeyBundle.timeline.filter((item) => item.kind !== "observation"),
    ...approvedObservations.map((obs) => ({
      id: `tl_obs_${obs.id}`,
      kind: "observation" as const,
      occurredAt: obs.observedAt,
      title: `${obs.severity} ${obs.condition} · ${obs.regionLabel}`,
      subtitle: obs.patientNote || "Doctor-approved observation",
      payload: obs,
    })),
  ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  return {
    patient: {
      id: patientId,
      patientCode: journeyBundle.patient.patientCode ?? "",
      fullName: journeyBundle.patient.fullName ?? actor.displayName,
      age: journeyBundle.patient.age,
      dob: journeyBundle.patient.dob,
      gender: journeyBundle.patient.gender ?? "",
      mobile: journeyBundle.patient.mobile ?? "",
      email: journeyBundle.patient.email,
      assignedDoctorName:
        journeyBundle.patient.assignedDoctorName ?? "Dr. Meera Patil",
      allergies: journeyBundle.patient.allergies ?? [],
      communicationConsent: Boolean(journeyBundle.patient.communicationConsent),
      marketingConsent: Boolean(journeyBundle.patient.marketingConsent),
    },
    skinJourney: {
      photos: journeyBundle.photos,
      comparisons: journeyBundle.comparisons,
      approvedObservations,
      timeline: approvedTimelineItems,
      consents: journeyBundle.consents,
    },
    routines: {
      items: routines,
      completions,
      productUsages,
      refillRequests,
      adherence,
    },
    prescriptions,
    treatments: {
      plans,
      packages,
      sessions,
    },
    appointments,
    messages,
    reminders,
  };
}

export async function getAuthorizedPatientPrescription(
  actor: AuthenticatedActor,
  prescriptionId: string
): Promise<Prescription> {
  if (actor.role !== "patient" || !actor.patientId) {
    throw new DomainError("FORBIDDEN", "Patient session required", 403);
  }
  const rx = await getClinicDocument<Prescription>(
    COLLECTIONS.prescriptions,
    actor.clinicId,
    prescriptionId
  );
  if (
    !rx ||
    rx.patientId !== actor.patientId ||
    !rx.sharedWithPatient ||
    rx.status !== "issued"
  ) {
    throw new DomainError(
      "FORBIDDEN",
      "You are not authorized to access this prescription",
      403
    );
  }

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "prescription.viewed_by_patient",
    entityType: "Prescription",
    entityId: rx.id,
    patientId: actor.patientId,
    summary: `Patient viewed shared prescription (${rx.prescribedDate})`,
  });

  return rx;
}

export async function createPatientPortalMessage(
  actor: AuthenticatedActor,
  input: { subject?: string; body: string }
): Promise<ClinicMessage> {
  if (actor.role !== "patient" || !actor.patientId) {
    throw new DomainError("FORBIDDEN", "Patient session required", 403);
  }
  const db = getAdminDb();
  const now = nowIso();
  const ref = db.collection(COLLECTIONS.clinicMessages).doc();
  const msg: Omit<ClinicMessage, "id"> = {
    clinicId: actor.clinicId,
    patientId: actor.patientId,
    patientName: actor.displayName,
    senderUid: actor.userId,
    senderName: actor.displayName,
    senderRole: "patient",
    subject: input.subject?.trim() || "Patient Portal Message",
    body: input.body.trim(),
    visibleToPatient: true,
    isInternalNote: false,
    channel: "portal",
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await ref.set(msg);

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "portal_message.sent",
    entityType: "ClinicMessage",
    entityId: ref.id,
    patientId: actor.patientId,
    summary: `Patient sent portal message (${msg.subject})`,
  });

  return { id: ref.id, ...msg };
}
