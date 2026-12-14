import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  RecordCompletionSchema,
  recordRoutineStepCompletion,
} from "@/lib/repositories/routines";
import { hasPermission, RbacError } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    if (
      !hasPermission(actor, "routine:complete") &&
      !hasPermission(actor, "routine:write")
    ) {
      throw new RbacError(
        "FORBIDDEN",
        "Not authorized to record routine step completions",
        403
      );
    }

    const input = RecordCompletionSchema.parse(await req.json());
    const completion = await recordRoutineStepCompletion(actor, input);
    return NextResponse.json({ completion }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
