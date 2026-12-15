import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const envPath = path.join(process.cwd(), ".env.local");
if (fs.existsSync(envPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!projectId || !clientEmail || !privateKey) {
  console.error(
    "Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY in .env.local"
  );
  process.exit(1);
}

const tmpCredPath = path.join(
  os.tmpdir(),
  `dermacare-sa-${Date.now()}.json`
);

try {
  fs.writeFileSync(
    tmpCredPath,
    JSON.stringify({
      type: "service_account",
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKey,
    }),
    { mode: 0o600 }
  );

  const firebaseBin = path.join(
    process.cwd(),
    "node_modules",
    "firebase-tools",
    "lib",
    "bin",
    "firebase.js"
  );

  const onlyArgIdx = process.argv.indexOf("--only");
  const targets =
    onlyArgIdx !== -1 && process.argv[onlyArgIdx + 1]
      ? process.argv[onlyArgIdx + 1]!
      : "firestore:rules,firestore:indexes,storage";

  const result = spawnSync(
    process.execPath,
    [
      firebaseBin,
      "deploy",
      "--only",
      targets,
      "--project",
      projectId,
      "--non-interactive",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        GOOGLE_APPLICATION_CREDENTIALS: tmpCredPath,
      },
    }
  );

  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(tmpCredPath, { force: true });
}
