import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireSessionActor } from "@/lib/firebase/auth";
import { COLLECTIONS, nowIso, serializeDoc } from "@/lib/firebase/firestore";
import { getPatientInClinic } from "@/lib/repositories/core";
import type { Appointment } from "@/types/domain";

const BookFollowUpSchema = z.object({
  startAt: z.string().min(10, "Valid appointment date/time is required"),
  serviceName: z.string().min(2).max(120).default("Dermatology Follow-up"),
  visitType: z.enum(["In-Clinic", "Follow-up"]).default("Follow-up"),
  note: z.string().max(400).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    if (actor.role !== "patient" || !actor.patientId) {
      throw new DomainError("FORBIDDEN", "Patient session required", 403);
    }

    const input = BookFollowUpSchema.parse(await req.json());
    const patient = await getPatientInClinic(actor.clinicId, actor.patientId);
    if (!patient) {
      throw new DomainError("NOT_FOUND", "Patient profile not found", 404);
    }

    // Prevent double booking for same doctor + startAt slot (uses single-field index + server tenant/soft-delete check)
    const db = getAdminDb();
    const targetDoctorId = patient.assignedDoctorId || "doc_meera";
    const existingSnap = await db
      .collection(COLLECTIONS.appointments)
      .where("startAt", "==", input.startAt)
      .get();

    const activeConflict = existingSnap.docs
      .map((d) => serializeDoc<Appointment>(d.id, d.data()))
      .some(
        (a) =>
          a.clinicId === actor.clinicId &&
          a.deletedAt == null &&
          a.doctorId === targetDoctorId &&
          a.status !== "Cancelled" &&
          a.status !== "No Show"
      );

    if (activeConflict) {
      throw new DomainError(
        "SLOT_UNAVAILABLE",
        "This slot was just booked. Please select another time.",
        409
      );
    }
    const now = nowIso();
    const docRef = db.collection(COLLECTIONS.appointments).doc();

    const appointment: Omit<Appointment, "id"> = {
      clinicId: actor.clinicId,
      branchId: patient.branchId || "indiranagar-main",
      patientId: patient.id,
      patientName: patient.fullName,
      patientCode: patient.patientCode,
      doctorId: patient.assignedDoctorId || "doc_meera",
      doctorName: patient.assignedDoctorName || "Dr. Meera Patil",
      startAt: input.startAt,
      durationMin: 20,
      serviceName: input.serviceName,
      visitType: input.visitType,
      status: "Pending",
      operationalNote: input.note?.trim() || "Requested via Patient Skin Passport",
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await docRef.set(appointment);

    await writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.userId,
      actorName: patient.fullName,
      role: "patient",
      action: "appointment.requested_by_patient",
      entityType: "Appointment",
      entityId: docRef.id,
      patientId: patient.id,
      summary: `Patient requested follow-up appointment for ${input.startAt}`,
    });

    return NextResponse.json(
      { appointment: { id: docRef.id, ...appointment } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
