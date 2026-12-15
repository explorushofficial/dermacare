import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import { COLLECTIONS, getClinicDocument } from "@/lib/firebase/firestore";
import {
  UpdateRoutineSchema,
  listRoutineVersions,
  publishOrChangeRoutineStatus,
  updateSkincareRoutine,
} from "@/lib/repositories/routines";
import { requirePermission } from "@/lib/rbac";
import type { SkincareRoutine } from "@/types/domain";

const StatusTransitionSchema = z.object({
  action: z.enum(["publish", "pause", "discontinue"]),
  reason: z.string().max(500).optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ routineId: string }> }
) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "routine:read");
    const { routineId } = await context.params;

    const routine = await getClinicDocument<SkincareRoutine>(
      COLLECTIONS.skincareRoutines,
      actor.clinicId,
      routineId
    );
    if (!routine) {
      throw new DomainError("NOT_FOUND", "Routine not found", 404);
    }
    if (actor.role === "patient" && actor.patientId !== routine.patientId) {
      throw new DomainError("FORBIDDEN", "Access denied", 403);
    }

    const versions = await listRoutineVersions(actor.clinicId, routineId);
    return NextResponse.json({ routine, versions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ routineId: string }> }
) {
  try {
    const actor = await requireSessionActor(req);
    const { routineId } = await context.params;
    const raw = (await req.json()) as Record<string, unknown>;

    if (
      raw.action === "publish" ||
      raw.action === "pause" ||
      raw.action === "discontinue"
    ) {
      const parsed = StatusTransitionSchema.parse(raw);
      if (parsed.action === "publish") {
        requirePermission(actor, "routine:publish");
      } else {
        requirePermission(actor, "routine:pause");
      }
      const statusMap = {
        publish: "published",
        pause: "paused",
        discontinue: "discontinued",
      } as const;
      const routine = await publishOrChangeRoutineStatus(
        actor,
        routineId,
        statusMap[parsed.action],
        parsed.reason
      );
      return NextResponse.json({ routine });
    }

    requirePermission(actor, "routine:write");
    const patch = UpdateRoutineSchema.parse(raw);
    const routine = await updateSkincareRoutine(actor, routineId, patch);
    return NextResponse.json({ routine });
  } catch (err) {
    return handleApiError(err);
  }
}
