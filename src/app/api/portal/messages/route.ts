import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import { COLLECTIONS, clinicQuery, serializeDoc } from "@/lib/firebase/firestore";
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

    const snap = await clinicQuery(COLLECTIONS.clinicMessages, actor.clinicId)
      .where("patientId", "==", actor.patientId)
      .where("visibleToPatient", "==", true)
      .where("isInternalNote", "==", false)
      .get();

    const messages = snap.docs
      .map((d) => serializeDoc<ClinicMessage>(d.id, d.data()))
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
