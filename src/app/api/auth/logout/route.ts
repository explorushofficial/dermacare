import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-response";
import { writeAuditLog } from "@/lib/audit";
import { isFirebaseAdminConfigured } from "@/lib/env";
import { getAdminAuth } from "@/lib/firebase/admin";
import {
  ACTIVE_CLINIC_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  getSessionActor,
} from "@/lib/firebase/auth";

export async function POST(req: NextRequest) {
  try {
    const actor = await getSessionActor(req);
    if (actor && isFirebaseAdminConfigured()) {
      await writeAuditLog({
        clinicId: actor.clinicId,
        actorId: actor.userId,
        actorName: actor.displayName,
        role: actor.role,
        action: "auth.logout",
        entityType: "User",
        entityId: actor.userId,
        summary: `${actor.displayName} signed out`,
      });
      try {
        await getAdminAuth().revokeRefreshTokens(actor.userId);
      } catch {
        // Ignore revoke failure in emulator mode
      }
    }

    const res = NextResponse.json({ authenticated: false });
    res.cookies.delete(SESSION_COOKIE_NAME);
    res.cookies.delete(ACTIVE_CLINIC_COOKIE_NAME);
    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
