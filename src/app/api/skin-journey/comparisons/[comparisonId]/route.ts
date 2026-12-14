import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import { approveComparisonForPatient } from "@/lib/repositories/skin-journey";
import { requirePermission } from "@/lib/rbac";

const ApproveComparisonSchema = z.object({
  approvedForPatient: z.boolean(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ comparisonId: string }> }
) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "photo:approve");
    requirePermission(actor, "photo:share");
    const { comparisonId } = await context.params;
    const { approvedForPatient } = ApproveComparisonSchema.parse(
      await req.json()
    );
    const comparison = await approveComparisonForPatient(
      actor,
      comparisonId,
      approvedForPatient
    );
    return NextResponse.json({ comparison });
  } catch (err) {
    return handleApiError(err);
  }
}
