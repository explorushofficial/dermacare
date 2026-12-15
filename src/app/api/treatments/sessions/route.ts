import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  CompleteSessionSchema,
  completeVerifiedTreatmentSession,
} from "@/lib/repositories/drop-off-radar";
import { requirePermission } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "session:write");
    const input = CompleteSessionSchema.parse(await req.json());
    const result = await completeVerifiedTreatmentSession(actor, input);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}
