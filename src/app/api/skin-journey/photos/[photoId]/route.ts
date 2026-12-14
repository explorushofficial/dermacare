import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { DomainError, handleApiError } from "@/lib/api-response";
import { requireSessionActor } from "@/lib/firebase/auth";
import {
  approveOrRejectPhoto,
  archiveClinicalPhoto,
  setPhotoSharedWithPatient,
} from "@/lib/repositories/skin-journey";
import { requirePermission } from "@/lib/rbac";

const PhotoActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("approve"),
    approvalStatus: z.enum(["approved", "rejected"]),
  }),
  z.object({
    action: z.literal("share"),
    sharedWithPatient: z.boolean(),
  }),
]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ photoId: string }> }
) {
  try {
    const actor = await requireSessionActor(req);
    const { photoId } = await context.params;
    const payload = PhotoActionSchema.parse(await req.json());

    if (payload.action === "approve") {
      requirePermission(actor, "photo:approve");
      const photo = await approveOrRejectPhoto(
        actor,
        photoId,
        payload.approvalStatus
      );
      return NextResponse.json({ photo });
    }

    requirePermission(actor, "photo:share");
    const photo = await setPhotoSharedWithPatient(
      actor,
      photoId,
      payload.sharedWithPatient
    );
    return NextResponse.json({ photo });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ photoId: string }> }
) {
  try {
    const actor = await requireSessionActor(req);
    requirePermission(actor, "photo:archive");
    const { photoId } = await context.params;

    let reason = req.nextUrl.searchParams.get("reason") ?? "";
    if (!reason) {
      try {
        const body = (await req.json()) as { reason?: string };
        reason = body.reason ?? "";
      } catch {
        // Query param fallback only
      }
    }
    if (!reason.trim()) {
      throw new DomainError(
        "ARCHIVE_REASON_REQUIRED",
        "An archival reason is required",
        400
      );
    }

    const photo = await archiveClinicalPhoto(actor, photoId, reason);
    return NextResponse.json({ photo });
  } catch (err) {
    return handleApiError(err);
  }
}
