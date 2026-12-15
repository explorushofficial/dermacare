import fs from "node:fs";
import path from "node:path";
import {
  getIntegrationStatuses,
  isFirebaseAdminConfigured,
  isFirebaseClientConfigured,
  isFirebaseStorageConfigured,
} from "../src/lib/env";

function loadEnvLocalIfPresent(): void {
  const envPath = path.join(process.cwd(), ".env.local");
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envPath);
  }
}

loadEnvLocalIfPresent();

const requiredVars = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
  "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
  "FIREBASE_PROJECT_ID",
  "FIREBASE_CLIENT_EMAIL",
  "FIREBASE_PRIVATE_KEY",
  "FIREBASE_STORAGE_BUCKET",
  "AUTH_SECRET",
] as const;

let missingCount = 0;
console.log("Dermacare Firebase Credential Check (values redacted):");
for (const key of requiredVars) {
  const val = process.env[key]?.trim() ?? "";
  if (!val) {
    console.log(`  [MISSING] ${key}`);
    missingCount += 1;
    continue;
  }

  let note = `SET (${val.length} chars)`;
  if (key === "FIREBASE_PRIVATE_KEY") {
    const normalized = val.replace(/\\n/g, "\n");
    const validPem =
      normalized.includes("-----BEGIN PRIVATE KEY-----") &&
      normalized.includes("-----END PRIVATE KEY-----");
    note = validPem ? "SET (valid PEM structure)" : "INVALID FORMAT (expected PEM PRIVATE KEY)";
    if (!validPem) missingCount += 1;
  } else if (key === "FIREBASE_CLIENT_EMAIL") {
    const validEmail = val.includes("@") && val.includes(".iam.gserviceaccount.com");
    note = validEmail
      ? "SET (valid service account email)"
      : "SET (check service account email format)";
  } else if (key === "AUTH_SECRET" && val.length < 16) {
    note = "TOO SHORT (minimum 16 chars; 32+ recommended)";
    missingCount += 1;
  }

  console.log(`  [OK]      ${key}: ${note}`);
}

console.log("\nIntegration flags:");
console.log(`  Client SDK ready: ${isFirebaseClientConfigured()}`);
console.log(`  Admin SDK ready:  ${isFirebaseAdminConfigured()}`);
console.log(`  Storage ready:    ${isFirebaseStorageConfigured()}`);
for (const item of getIntegrationStatuses()) {
  if (["database", "firebase_auth", "storage"].includes(item.key)) {
    console.log(`  - ${item.name}: ${item.connected ? "Connected" : "Not connected"} (${item.mode})`);
  }
}

if (missingCount > 0) {
  process.exitCode = 1;
}
