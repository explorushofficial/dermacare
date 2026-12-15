import { NextRequest, NextResponse } from "next/server";
import { DomainError, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import { uploadClinicalPhoto } from "@/lib/repositories/skin-journey";
import { requirePermission } from "@/lib/rbac";
import type { BodyAreaCategory } from "@/types/domain";

export async function POST(req: NextRequest) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "photo:write");

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      throw new DomainError("FILE_REQUIRED", "Image file is required", 400);
    }

    const patientId = String(form.get("patientId") ?? "").trim();
    const bodyArea = String(form.get("bodyArea") ?? "").trim() as BodyAreaCategory;
    const anatomicalView = String(form.get("anatomicalView") ?? "").trim();
    if (!patientId || !bodyArea || !anatomicalView) {
      throw new DomainError(
        "MISSING_METADATA",
        "patientId, bodyArea, and anatomicalView are required",
        400
      );
    }
    if (!["face", "body", "hair"].includes(bodyArea)) {
      throw new DomainError("INVALID_BODY_AREA", "Invalid bodyArea", 400);
    }

    const arrayBuf = await file.arrayBuffer();
    const fileBytes = Buffer.from(arrayBuf);
    const widthVal = form.get("width");
    const heightVal = form.get("height");

    const photo = await uploadClinicalPhoto(actor, {
      patientId,
      consultationId: String(form.get("consultationId") ?? "") || undefined,
      treatmentPlanId: String(form.get("treatmentPlanId") ?? "") || undefined,
      bodyArea,
      anatomicalView,
      captureDate: String(form.get("captureDate") ?? "") || undefined,
      photographerName: String(form.get("photographerName") ?? "") || undefined,
      description: String(form.get("description") ?? "") || undefined,
      width: widthVal ? Number(widthVal) : undefined,
      height: heightVal ? Number(heightVal) : undefined,
      fileBytes,
    });

    return NextResponse.json({ photo }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
