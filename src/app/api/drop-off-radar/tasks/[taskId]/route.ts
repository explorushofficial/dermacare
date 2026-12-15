import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  TaskMutationSchema,
  mutateFollowUpTask,
} from "@/lib/repositories/drop-off-radar";
import { requirePermission } from "@/lib/rbac";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    const actor = await requireSessionActor(req);
    const { taskId } = await context.params;
    const body = TaskMutationSchema.parse(await req.json());

    if (body.action === "assign") {
      requirePermission(actor, "followup:assign");
    } else if (body.action === "complete" || body.action === "dismiss") {
      requirePermission(actor, "followup:complete");
    } else {
      requirePermission(actor, "followup:write");
    }

    const task = await mutateFollowUpTask(actor, taskId, body);
    return NextResponse.json({ task });
  } catch (err) {
    return handleApiError(err);
  }
}
