import { connection, NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  UpdatePhotoViewsSchema,
  getClinicPhotoViews,
  updateClinicPhotoViews,
} from "@/lib/repositories/skin-journey";
import { requirePermission } from "@/lib/rbac";

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "photo:read");
    const views = await getClinicPhotoViews(actor.clinicId);
    return NextResponse.json({ views });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "clinic:manage");
    const body = UpdatePhotoViewsSchema.parse(await req.json());
    const views = await updateClinicPhotoViews(actor, body);
    return NextResponse.json({ views });
  } catch (err) {
    return handleApiError(err);
  }
}
