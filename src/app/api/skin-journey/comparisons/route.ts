import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  CreateComparisonSchema,
  createPhotoComparison,
} from "@/lib/repositories/skin-journey";
import { requirePermission } from "@/lib/rbac";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "photo:compare");
    const body = CreateComparisonSchema.parse(await req.json());
    const comparison = await createPhotoComparison(actor, body);
    return NextResponse.json({ comparison }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
