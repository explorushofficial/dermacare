import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import { COLLECTIONS, listClinicDocsForPatient } from "@/lib/firebase/firestore";
import { createPatientPortalMessage } from "@/lib/repositories/passport";
import type { ClinicMessage } from "@/types/domain";

const SendMessageSchema = z.object({
  subject: z.string().min(2).max(120).optional(),
  body: z.string().min(2).max(2000),
});

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    if (actor.role !== "patient" || !actor.patientId) {
      throw new DomainError("FORBIDDEN", "Patient session required", 403);
    }

    const rows = await listClinicDocsForPatient<ClinicMessage>(
      COLLECTIONS.clinicMessages,
      actor.clinicId,
      actor.patientId
    );
    const messages = rows
      .filter((m) => m.visibleToPatient === true && m.isInternalNote === false)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return NextResponse.json({ messages });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    const input = SendMessageSchema.parse(await req.json());
    const message = await createPatientPortalMessage(actor, input);
    return NextResponse.json({ message }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
