import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  COLLECTIONS,
  listClinicDocs,
  listClinicDocsForPatient,
  nowIso,
} from "@/lib/firebase/firestore";
import { getPatientInClinic } from "@/lib/repositories/core";
import { requirePermission } from "@/lib/rbac";
import type { Consultation } from "@/types/domain";

const CreateConsultationSchema = z.object({
  branchId: z.string().min(1),
  appointmentId: z.string().min(1),
  patientId: z.string().min(1),
  chiefComplaint: z.string().min(2).max(240),
  visitDate: z.string().optional(),
  hpiNotes: z.string().max(4000).optional(),
  assessment: z.string().max(4000).optional(),
  recommendedTreatmentPlan: z.string().max(2000).optional(),
  recommendedFollowUpDays: z.number().int().min(1).max(365).optional(),
  status: z.enum(["draft", "completed"]).default("draft"),
});

export async function GET(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "clinical:read");

    const patientId = req.nextUrl.searchParams.get("patientId");
    const rows = patientId
      ? await listClinicDocsForPatient<Consultation>(
          COLLECTIONS.consultations,
          actor.clinicId,
          patientId
        )
      : await listClinicDocs<Consultation>(
          COLLECTIONS.consultations,
          actor.clinicId
        );
    const consultations = rows
      .sort((a, b) => b.visitDate.localeCompare(a.visitDate))
      .slice(0, 50);
    return NextResponse.json({ consultations });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "consultation:write");

    const input = CreateConsultationSchema.parse(await req.json());
    const patient = await getPatientInClinic(actor.clinicId, input.patientId);
    if (!patient) {
      throw new DomainError("NOT_FOUND", "Patient not found in clinic", 404);
    }

    const db = getAdminDb();
    const now = nowIso();
    const docRef = db.collection(COLLECTIONS.consultations).doc();

    const consultation: Omit<Consultation, "id"> = {
      clinicId: actor.clinicId,
      branchId: input.branchId,
      appointmentId: input.appointmentId,
      patientId: input.patientId,
      doctorId: actor.doctorId ?? actor.userId,
      doctorName: actor.displayName,
      chiefComplaint: input.chiefComplaint,
      visitDate: input.visitDate ?? now,
      hpiNotes: input.hpiNotes,
      assessment: input.assessment,
      recommendedTreatmentPlan: input.recommendedTreatmentPlan,
      recommendedFollowUpDays: input.recommendedFollowUpDays,
      status: input.status,
      completedAt: input.status === "completed" ? now : undefined,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await docRef.set(consultation);
    await writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.userId,
      actorName: actor.displayName,
      role: actor.role,
      action:
        input.status === "completed"
          ? "consultation.completed"
          : "consultation.created",
      entityType: "Consultation",
      entityId: docRef.id,
      patientId: input.patientId,
      summary: `Consultation (${input.status}) recorded for ${patient.fullName}: ${input.chiefComplaint}`,
    });

    return NextResponse.json(
      { consultation: { id: docRef.id, ...consultation } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
