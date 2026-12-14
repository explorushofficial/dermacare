import { NextResponse } from "next/server";
import { getIntegrationStatuses, isFirebaseAdminConfigured } from "@/lib/env";
import { getAdminDb } from "@/lib/firebase/admin";
import { COLLECTIONS, nowIso } from "@/lib/firebase/firestore";

export async function GET() {
  const integrations = getIntegrationStatuses();
  let firestoreReachable = false;
  let firestoreError: string | null = null;

  if (isFirebaseAdminConfigured()) {
    try {
      const db = getAdminDb();
      const snap = await db.collection(COLLECTIONS.healthCheck).limit(1).get();
      void snap;
      firestoreReachable = true;
    } catch (err) {
      firestoreError =
        err instanceof Error ? err.message : "Firestore ping failed";
    }
  }

  return NextResponse.json({
    ok: !isFirebaseAdminConfigured() || firestoreReachable,
    timestamp: nowIso(),
    firebase: {
      configured: isFirebaseAdminConfigured(),
      firestoreReachable,
      error: firestoreError,
    },
    integrations,
  });
}
