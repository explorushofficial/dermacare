import { connection, NextRequest, NextResponse } from "next/server";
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
import type { Prescription } from "@/types/domain";

const CreatePrescriptionSchema = z.object({
  patientId: z.string().min(1),
  consultationId: z.string().optional(),
  prescribedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  items: z
    .array(
      z.object({
        medication: z.string().min(1),
        strength: z.string().optional(),
        dosage: z.string().min(1),
        frequency: z.string().min(1),
        duration: z.string().min(1),
        instructions: z.string().optional(),
      })
    )
    .min(1),
  treatmentInstructions: z.string().min(2).max(2000),
  followUpAdvice: z.string().max(1000).optional(),
  status: z.enum(["draft", "issued"]).default("issued"),
  sharedWithPatient: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "clinical:read");

    const patientId = req.nextUrl.searchParams.get("patientId");
    const rows = patientId
      ? await listClinicDocsForPatient<Prescription>(
          COLLECTIONS.prescriptions,
          actor.clinicId,
          patientId
        )
      : await listClinicDocs<Prescription>(
          COLLECTIONS.prescriptions,
          actor.clinicId
        );
    const prescriptions = rows
      .sort((a, b) => b.prescribedDate.localeCompare(a.prescribedDate))
      .slice(0, 50);
    return NextResponse.json({ prescriptions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "prescription:write");

    const input = CreatePrescriptionSchema.parse(await req.json());
    const patient = await getPatientInClinic(actor.clinicId, input.patientId);
    if (!patient) {
      throw new DomainError("NOT_FOUND", "Patient not found in clinic", 404);
    }

    const db = getAdminDb();
    const now = nowIso();
    const docRef = db.collection(COLLECTIONS.prescriptions).doc();
    const shareNow = input.status === "issued" && input.sharedWithPatient;

    const rx: Omit<Prescription, "id"> = {
      clinicId: actor.clinicId,
      patientId: patient.id,
      patientName: patient.fullName,
      doctorId: actor.doctorId ?? actor.userId,
      doctorName: actor.displayName,
      consultationId: input.consultationId,
      prescribedDate: input.prescribedDate ?? now.slice(0, 10),
      items: input.items,
      treatmentInstructions: input.treatmentInstructions.trim(),
      followUpAdvice: input.followUpAdvice?.trim(),
      status: input.status,
      sharedWithPatient: shareNow,
      sharedAt: shareNow ? now : undefined,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await docRef.set(rx);

    await writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.userId,
      actorName: actor.displayName,
      role: actor.role,
      action: "prescription.created",
      entityType: "Prescription",
      entityId: docRef.id,
      patientId: patient.id,
      summary: `Created prescription (${rx.status}, shared=${rx.sharedWithPatient}) for ${patient.fullName}`,
    });

    return NextResponse.json(
      { prescription: { id: docRef.id, ...rx } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
