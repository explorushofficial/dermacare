import { z } from "zod";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  COLLECTIONS,
  clinicQuery,
  generatePatientCode,
  getClinicDocument,
  nowIso,
  serializeDoc,
} from "@/lib/firebase/firestore";
import { writeAuditLog } from "@/lib/audit";
import type { AuthenticatedActor } from "@/lib/firebase/auth";
import type {
  Appointment,
  AppointmentStatus,
  Branch,
  Clinic,
  ClinicMembership,
  Consultation,
  Doctor,
  Patient,
} from "@/types/domain";

export const CreatePatientSchema = z.object({
  branchId: z.string().min(1),
  fullName: z.string().min(2).max(120),
  dob: z.string().optional(),
  age: z.number().int().min(0).max(120).optional(),
  gender: z.enum(["Female", "Male", "Other"]),
  mobile: z.string().min(10).max(20),
  email: z.string().email().optional().or(z.literal("")),
  assignedDoctorId: z.string().min(1),
  assignedDoctorName: z.string().min(1),
  primaryConcern: z.string().max(240).optional(),
  allergies: z.array(z.string().min(1)).default([]),
  triggers: z.array(z.string().min(1)).default([]),
  medicalHistorySummary: z.string().max(2000).optional(),
  fitzpatrickType: z.enum(["I", "II", "III", "IV", "V", "VI"]).optional(),
  communicationConsent: z.boolean().default(false),
  marketingConsent: z.boolean().default(false),
});

export async function listPatientsInClinic(
  clinicId: string,
  options: { search?: string; limit?: number } = {}
): Promise<Patient[]> {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
  const snap = await clinicQuery(COLLECTIONS.patients, clinicId)
    .orderBy("createdAt", "desc")
    .limit(limit)
    .get();

  let items = snap.docs.map((d) => serializeDoc<Patient>(d.id, d.data()));
  const q = options.search?.trim().toLowerCase();
  if (q) {
    items = items.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.patientCode.toLowerCase().includes(q) ||
        p.mobile.toLowerCase().includes(q) ||
        (p.email?.toLowerCase().includes(q) ?? false)
    );
  }
  return items;
}

export async function getPatientInClinic(
  clinicId: string,
  patientId: string
): Promise<Patient | null> {
  return getClinicDocument<Patient>(COLLECTIONS.patients, clinicId, patientId);
}

export async function createPatientInClinic(
  actor: AuthenticatedActor,
  rawInput: z.input<typeof CreatePatientSchema>
): Promise<Patient> {
  const input = CreatePatientSchema.parse(rawInput);
  const db = getAdminDb();
  const patientCode = await generatePatientCode(actor.clinicId, db);
  const now = nowIso();
  const docRef = db.collection(COLLECTIONS.patients).doc();

  const patient: Omit<Patient, "id"> = {
    clinicId: actor.clinicId,
    branchId: input.branchId,
    patientCode,
    fullName: input.fullName.trim(),
    dob: input.dob,
    age: input.age,
    gender: input.gender,
    mobile: input.mobile.trim(),
    email: input.email ? input.email.trim().toLowerCase() : undefined,
    assignedDoctorId: input.assignedDoctorId,
    assignedDoctorName: input.assignedDoctorName,
    primaryConcern: input.primaryConcern,
    allergies: input.allergies,
    triggers: input.triggers,
    medicalHistorySummary: input.medicalHistorySummary,
    fitzpatrickType: input.fitzpatrickType,
    communicationConsent: input.communicationConsent,
    marketingConsent: input.marketingConsent,
    status: "Active",
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };

  await docRef.set(patient);

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "patient.created",
    entityType: "Patient",
    entityId: docRef.id,
    patientId: docRef.id,
    summary: `Registered patient ${patient.fullName} (${patientCode})`,
  });

  return { id: docRef.id, ...patient };
}

export async function getClinicById(clinicId: string): Promise<Clinic | null> {
  const snap = await getAdminDb()
    .collection(COLLECTIONS.clinics)
    .doc(clinicId)
    .get();
  if (!snap.exists) return null;
  const clinic = serializeDoc<Clinic>(snap.id, snap.data() ?? {});
  if (clinic.deletedAt !== null && clinic.deletedAt !== undefined) return null;
  return clinic;
}

export async function listBranchesInClinic(clinicId: string): Promise<Branch[]> {
  const snap = await clinicQuery(COLLECTIONS.branches, clinicId).get();
  return snap.docs.map((d) => serializeDoc<Branch>(d.id, d.data()));
}

export async function listDoctorsInClinic(clinicId: string): Promise<Doctor[]> {
  const snap = await clinicQuery(COLLECTIONS.doctors, clinicId).get();
  return snap.docs.map((d) => serializeDoc<Doctor>(d.id, d.data()));
}

export async function listAppointmentsForPatient(
  clinicId: string,
  patientId: string
): Promise<Appointment[]> {
  const snap = await clinicQuery(COLLECTIONS.appointments, clinicId)
    .where("patientId", "==", patientId)
    .orderBy("startAt", "desc")
    .get();
  return snap.docs.map((d) => serializeDoc<Appointment>(d.id, d.data()));
}

export async function listConsultationsForPatient(
  clinicId: string,
  patientId: string
): Promise<Consultation[]> {
  const snap = await clinicQuery(COLLECTIONS.consultations, clinicId)
    .where("patientId", "==", patientId)
    .orderBy("visitDate", "desc")
    .get();
  return snap.docs.map((d) => serializeDoc<Consultation>(d.id, d.data()));
}

export async function getAppointmentInClinic(
  clinicId: string,
  appointmentId: string
): Promise<Appointment | null> {
  return getClinicDocument<Appointment>(
    COLLECTIONS.appointments,
    clinicId,
    appointmentId
  );
}

export async function updateAppointmentStatusInClinic(
  actor: AuthenticatedActor,
  appointmentId: string,
  status: AppointmentStatus
): Promise<Appointment> {
  const existing = await getAppointmentInClinic(actor.clinicId, appointmentId);
  if (!existing) {
    throw new Error("Appointment not found");
  }
  const now = nowIso();
  await getAdminDb()
    .collection(COLLECTIONS.appointments)
    .doc(appointmentId)
    .update({ status, updatedAt: now });

  await writeAuditLog({
    clinicId: actor.clinicId,
    actorId: actor.userId,
    actorName: actor.displayName,
    role: actor.role,
    action: "appointment.status_changed",
    entityType: "Appointment",
    entityId: appointmentId,
    patientId: existing.patientId,
    summary: `Appointment status changed from ${existing.status} to ${status}`,
  });

  return { ...existing, status, updatedAt: now };
}

export async function ensureMembershipInClinic(
  userId: string,
  clinicId: string
): Promise<ClinicMembership | null> {
  const snap = await getAdminDb()
    .collection(COLLECTIONS.clinicMemberships)
    .where("userId", "==", userId)
    .where("clinicId", "==", clinicId)
    .where("status", "==", "active")
    .where("deletedAt", "==", null)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0]!;
  return serializeDoc<ClinicMembership>(doc.id, doc.data());
}
