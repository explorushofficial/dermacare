import fs from "node:fs";
import path from "node:path";
import {
  getIntegrationStatuses,
  isFirebaseAdminConfigured,
  isFirebaseClientConfigured,
  isFirebaseStorageConfigured,
} from "../src/lib/env";
import {
  getAdminAuth,
  getAdminDb,
  getAdminStorage,
} from "../src/lib/firebase/admin";
import { COLLECTIONS, nowIso } from "../src/lib/firebase/firestore";

const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

async function main() {
  console.log("=== Dermacare Firebase Environment Check ===");
  for (const s of getIntegrationStatuses()) {
    console.log(`[${s.connected ? "OK" : "--"}] ${s.name}: ${s.detail}`);
  }

  if (!isFirebaseAdminConfigured()) {
    throw new Error("Firebase Admin is not configured in .env.local");
  }

  const db = getAdminDb();
  const ref = db.collection(COLLECTIONS.healthCheck).doc("connection_verify");
  const stamp = nowIso();

  // 1. Live Firestore CRUD check
  await ref.set({ status: "connected", verifiedAt: stamp });
  const created = await ref.get();
  if (!created.exists) throw new Error("Firestore create/read failed");
  await ref.update({ updatedAt: nowIso() });
  await ref.delete();
  console.log("[OK] Firestore CRUD (create/read/update/delete) succeeded.");

  // 2. Live Firebase Auth Admin check
  const users = await getAdminAuth().listUsers(1);
  console.log(
    `[OK] Firebase Auth Admin reachable (${users.users.length} sampled user(s) returned).`
  );

  // 3. Firebase Storage bucket check
  if (isFirebaseStorageConfigured()) {
    const bucket = getAdminStorage().bucket();
    console.log(`[OK] Firebase Storage bucket initialized: ${bucket.name}`);
  }

  console.log(
    `[OK] Firebase Web SDK client env ready: ${isFirebaseClientConfigured()}`
  );
}

main().catch((err) => {
  console.error("[FAIL] Firebase connection test failed:", err);
  process.exit(1);
});
