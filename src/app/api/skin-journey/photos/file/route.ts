import { connection, NextRequest, NextResponse } from "next/server";
import { DomainError, handleApiError } from "@/lib/api-response";
import { getAdminDb } from "@/lib/firebase/admin";
import { requireSessionActor } from "@/lib/firebase/auth";
import { COLLECTIONS, serializeDoc } from "@/lib/firebase/firestore";
import {
  getPrivateStorageProvider,
  verifyLocalAccessToken,
} from "@/lib/firebase/storage";
import { canActorViewPhoto } from "@/lib/repositories/skin-journey";
import { RbacError, requirePermission } from "@/lib/rbac";
import type { ClinicalPhoto } from "@/types/domain";

export async function GET(req: NextRequest) {
  try {
    await connection();
    const actor = await requireSessionActor(req);
    requirePermission(actor, "photo:read");

    const key = req.nextUrl.searchParams.get("key") ?? "";
    const token = req.nextUrl.searchParams.get("token") ?? "";
    if (!key || !token) {
      throw new DomainError(
        "INVALID_ACCESS_PARAMETERS",
        "Missing private photo key or signed token",
        403
      );
    }

    if (!verifyLocalAccessToken(key, token)) {
      throw new RbacError(
        "FORBIDDEN",
        "Private photo access token is invalid or expired",
        403
      );
    }

    // Re-verify document authorization & tenant ownership before serving bytes
    const snap = await getAdminDb()
      .collection(COLLECTIONS.clinicalPhotos)
      .where("storageKey", "==", key)
      .limit(1)
      .get();
    if (snap.empty) {
      throw new DomainError("NOT_FOUND", "Clinical photo not found", 404);
    }
    const photoDoc = serializeDoc<ClinicalPhoto>(
      snap.docs[0]!.id,
      snap.docs[0]!.data()
    );
    if (!canActorViewPhoto(actor, photoDoc)) {
      throw new RbacError(
        "FORBIDDEN",
        "Access to this clinical photograph is denied",
        403
      );
    }

    const storage = getPrivateStorageProvider();
    const { bytes, mimeType } = await storage.getPrivateObject(key);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
