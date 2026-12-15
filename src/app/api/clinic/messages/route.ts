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
import type { ClinicMessage } from "@/types/domain";

const CreateClinicMessageSchema = z.object({
  patientId: z.string().min(1),
  subject: z.string().min(2).max(120).optional(),
  body: z.string().min(2).max(2000),
  visibleToPatient: z.boolean().default(true),
  isInternalNote: z.boolean().default(false),
  channel: z.enum(["portal", "clinic_reminder"]).default("portal"),
});

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "message:read");

    const patientId = req.nextUrl.searchParams.get("patientId");
    const rows = patientId
      ? await listClinicDocsForPatient<ClinicMessage>(
          COLLECTIONS.clinicMessages,
          actor.clinicId,
          patientId
        )
      : await listClinicDocs<ClinicMessage>(
          COLLECTIONS.clinicMessages,
          actor.clinicId
        );
    const messages = rows
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50);
    return NextResponse.json({ messages });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "message:write");

    const input = CreateClinicMessageSchema.parse(await req.json());
    const patient = await getPatientInClinic(actor.clinicId, input.patientId);
    if (!patient) {
      throw new DomainError("NOT_FOUND", "Patient not found in clinic", 404);
    }

    const db = getAdminDb();
    const now = nowIso();
    const docRef = db.collection(COLLECTIONS.clinicMessages).doc();
    const visibleToPatient = input.isInternalNote ? false : input.visibleToPatient;

    const msg: Omit<ClinicMessage, "id"> = {
      clinicId: actor.clinicId,
      patientId: patient.id,
      patientName: patient.fullName,
      senderUid: actor.userId,
      senderName: actor.displayName,
      senderRole: actor.role,
      subject: input.subject?.trim() || "Clinic Update",
      body: input.body.trim(),
      visibleToPatient,
      isInternalNote: input.isInternalNote,
      channel: input.channel,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await docRef.set(msg);

    await writeAuditLog({
      clinicId: actor.clinicId,
      actorId: actor.userId,
      actorName: actor.displayName,
      role: actor.role,
      action: "clinic_message.created",
      entityType: "ClinicMessage",
      entityId: docRef.id,
      patientId: patient.id,
      summary: `Staff logged ${input.isInternalNote ? "internal note" : "patient message"} for ${patient.fullName}`,
    });

    return NextResponse.json({ message: { id: docRef.id, ...msg } }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
