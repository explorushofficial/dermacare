import { connection, NextRequest, NextResponse } from "next/server";
import { DomainError, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  UpdateObservationSchema,
  listObservationHistory,
  removeClinicalObservation,
  updateClinicalObservation,
} from "@/lib/repositories/skin-journey";
import { requirePermission } from "@/lib/rbac";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ observationId: string }> }
) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "clinical:read");
    const { observationId } = await context.params;
    const history = await listObservationHistory(actor.clinicId, observationId);
    return NextResponse.json({ history });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ observationId: string }> }
) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "photo:annotate");
    requirePermission(actor, "clinical:read");
    const { observationId } = await context.params;
    const body = UpdateObservationSchema.parse(await req.json());
    const observation = await updateClinicalObservation(
      actor,
      observationId,
      body
    );
    return NextResponse.json({ observation });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ observationId: string }> }
) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "photo:annotate");
    requirePermission(actor, "clinical:read");
    const { observationId } = await context.params;

    let reason = req.nextUrl.searchParams.get("reason") ?? "";
    if (!reason) {
      try {
        const body = (await req.json()) as { reason?: string };
        reason = body.reason ?? "";
      } catch {
        // Fallback to query parameter
      }
    }
    if (!reason.trim()) {
      throw new DomainError(
        "REMOVE_REASON_REQUIRED",
        "A reason is required to remove an observation pin",
        400
      );
    }

    await removeClinicalObservation(actor, observationId, reason);
    return NextResponse.json({ removed: true });
  } catch (err) {
    return handleApiError(err);
  }
}
