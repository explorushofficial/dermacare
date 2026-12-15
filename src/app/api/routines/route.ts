import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  DomainError,
  assertPatientScope,
  handleApiError,
} from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  CreateRoutineSchema,
  buildRoutineCrmDashboard,
  computeRoutineAdherence,
  copyRoutineWithReview,
  createSkincareRoutine,
  listPatientCompletions,
  listPatientProductUsages,
  listPatientRoutines,
} from "@/lib/repositories/routines";
import { requirePermission } from "@/lib/rbac";
import type { SkincareRoutine } from "@/types/domain";

const CopyRoutineBodySchema = z.object({
  action: z.literal("copy"),
  sourceRoutineId: z.string().min(1),
  targetPatientId: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    const sp = req.nextUrl.searchParams;
    const scope = sp.get("scope");

    if (scope === "crm") {
      requirePermission(actor, "routine:analytics");
      const statusRaw = sp.get("status");
      const status =
        statusRaw === "draft" ||
        statusRaw === "published" ||
        statusRaw === "paused" ||
        statusRaw === "discontinued"
          ? (statusRaw as SkincareRoutine["status"])
          : undefined;
      const crm = await buildRoutineCrmDashboard(actor, {
        doctorId: sp.get("doctorId") || undefined,
        status,
        patientId: sp.get("patientId") || undefined,
      });
      return NextResponse.json(crm);
    }

    requirePermission(actor, "routine:read");
    const patientId =
      actor.role === "patient"
        ? actor.patientId
        : sp.get("patientId") || undefined;

    if (!patientId) {
      throw new DomainError("PATIENT_ID_REQUIRED", "patientId is required", 400);
    }
    assertPatientScope(actor, patientId);

    const [routines, completions, productUsages] = await Promise.all([
      listPatientRoutines(actor, patientId),
      listPatientCompletions(actor, patientId),
      listPatientProductUsages(actor, patientId),
    ]);
    const adherence = computeRoutineAdherence(routines, completions);

    return NextResponse.json({
      routines,
      completions,
      productUsages,
      adherence,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "routine:write");

    const raw = (await req.json()) as Record<string, unknown>;
    if (raw.action === "copy") {
      const copyBody = CopyRoutineBodySchema.parse(raw);
      const routine = await copyRoutineWithReview(
        actor,
        copyBody.sourceRoutineId,
        copyBody.targetPatientId
      );
      return NextResponse.json({ routine }, { status: 201 });
    }

    const input = CreateRoutineSchema.parse(raw);
    if (input.publishImmediately) {
      requirePermission(actor, "routine:publish");
    }
    const routine = await createSkincareRoutine(actor, input);
    return NextResponse.json({ routine }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
