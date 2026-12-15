import { connection, NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  UpdateFollowUpRuleSchema,
  getClinicFollowUpRule,
  updateClinicFollowUpRule,
} from "@/lib/repositories/drop-off-radar";
import { requirePermission } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "followup:read");
    const rules = await getClinicFollowUpRule(actor.clinicId);
    return NextResponse.json({ rules });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "followup:rules");
    const body = UpdateFollowUpRuleSchema.parse(await req.json());
    const rules = await updateClinicFollowUpRule(actor, body);
    return NextResponse.json({ rules });
  } catch (err) {
    return handleApiError(err);
  }
}
