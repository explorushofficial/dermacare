import { connection, NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import { buildSkinJourneyBundle } from "@/lib/repositories/skin-journey";
import { hasPermission, RbacError } from "@/lib/rbac";
import type { BodyAreaCategory } from "@/types/domain";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ patientId: string }> }
) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    if (
      !hasPermission(actor, "photo:read") &&
      !hasPermission(actor, "clinical:read")
    ) {
      throw new RbacError(
        "FORBIDDEN",
        `Role '${actor.role}' cannot access Skin Journey clinical records`,
        403
      );
    }

    const { patientId } = await context.params;
    const sp = req.nextUrl.searchParams;
    const bodyAreaRaw = sp.get("bodyArea");
    const bodyArea =
      bodyAreaRaw === "face" || bodyAreaRaw === "body" || bodyAreaRaw === "hair"
        ? (bodyAreaRaw as BodyAreaCategory)
        : undefined;

    const bundle = await buildSkinJourneyBundle(actor, patientId, {
      from: sp.get("from") || undefined,
      to: sp.get("to") || undefined,
      bodyArea,
      condition: sp.get("condition") || undefined,
      treatmentPlanId: sp.get("treatmentPlanId") || undefined,
      visitId: sp.get("visitId") || undefined,
    });

    return NextResponse.json(bundle);
  } catch (err) {
    return handleApiError(err);
  }
}
