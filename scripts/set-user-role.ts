/**
 * Assigns clinic-scoped custom claims and updates `clinicMemberships/{uid}__{clinicId}`.
 * Usage:
 *   npx tsx scripts/set-user-role.ts --uid <FIREBASE_UID> --role <dermatologist|receptionist|clinic_admin|patient> [--patientId <ID>] [--name "Display Name"] [--email "user@domain"]
 */
import { SINGLE_CLINIC_ID } from "../src/lib/clinic-roles";
import { getAdminAuth, getAdminDb } from "../src/lib/firebase/admin";
import { COLLECTIONS, nowIso } from "../src/lib/firebase/firestore";
import type { UserRole } from "../src/config/permissions";

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return undefined;
  return process.argv[idx + 1];
}

async function main() {
  const uid = parseArg("--uid");
  const role = parseArg("--role") as UserRole | undefined;
  const clinicId =
    parseArg("--clinicId") || process.env.CLINIC_ID || SINGLE_CLINIC_ID;
  const patientId = parseArg("--patientId");
  const displayNameArg = parseArg("--name");
  const emailArg = parseArg("--email");

  if (
    !uid ||
    !role ||
    !["dermatologist", "receptionist", "clinic_admin", "patient"].includes(role)
  ) {
    console.error(
      "Usage: npx tsx scripts/set-user-role.ts --uid <UID> --role <dermatologist|receptionist|clinic_admin|patient> [--patientId <ID>]"
    );
    process.exit(1);
  }

  if (role === "patient" && !patientId) {
    console.error("--patientId is required when assigning role=patient");
    process.exit(1);
  }

  const adminAuth = getAdminAuth();
  const userRecord = await adminAuth.getUser(uid);
  const claims: Record<string, unknown> = {
    clinicId,
    role,
  };
  if (patientId) {
    claims.patientId = patientId;
  }
  await adminAuth.setCustomUserClaims(uid, claims);

  const db = getAdminDb();
  const now = nowIso();
  const membershipId = `${uid}__${clinicId}`;
  await db
    .collection(COLLECTIONS.clinicMemberships)
    .doc(membershipId)
    .set(
      {
        userId: uid,
        clinicId,
        branchIds: ["indiranagar-main"],
        role,
        displayName:
          displayNameArg || userRecord.displayName || userRecord.email || uid,
        email: (emailArg || userRecord.email || "").toLowerCase(),
        ...(patientId ? { patientId } : {}),
        status: "active",
        updatedAt: now,
        createdAt: now,
        deletedAt: null,
      },
      { merge: true }
    );

  console.log(
    `Assigned role=${role} clinicId=${clinicId} for uid=${uid}. User must refresh ID token.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
