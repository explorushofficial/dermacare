import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
} from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";
import { getEnv } from "@/lib/env";

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;

function resolveProjectId(): string | undefined {
  const env = getEnv();
  return env.FIREBASE_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
}

function normalizePrivateKey(raw?: string): string | undefined {
  if (!raw) return undefined;
  let value = raw.trim();
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  return value.replace(/\\r\\n/g, "\n").replace(/\\n/g, "\n");
}

function parseServiceAccountJson(rawInput: string): {
  project_id?: string;
  client_email?: string;
  private_key?: string;
} {
  let trimmed = rawInput.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  const raw = trimmed.startsWith("{")
    ? trimmed
    : Buffer.from(trimmed, "base64").toString("utf8");
  return JSON.parse(raw) as {
    project_id?: string;
    client_email?: string;
    private_key?: string;
  };
}

export function getAdminApp(): App {
  if (cachedApp) return cachedApp;
  const existing = getApps();
  if (existing.length > 0) {
    cachedApp = existing[0]!;
    return cachedApp;
  }

  const env = getEnv();
  const projectId = resolveProjectId();
  const storageBucket =
    env.FIREBASE_STORAGE_BUCKET || env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const parsed = parseServiceAccountJson(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    cachedApp = initializeApp({
      credential: cert({
        projectId: parsed.project_id ?? projectId,
        clientEmail: parsed.client_email,
        privateKey: normalizePrivateKey(parsed.private_key),
      }),
      projectId: parsed.project_id ?? projectId,
      storageBucket,
    });
    return cachedApp;
  }

  if (env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY && projectId) {
    cachedApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail: env.FIREBASE_CLIENT_EMAIL.trim(),
        privateKey: normalizePrivateKey(env.FIREBASE_PRIVATE_KEY),
      }),
      projectId,
      storageBucket,
    });
    return cachedApp;
  }

  if (
    env.FIRESTORE_EMULATOR_HOST ||
    env.FIREBASE_AUTH_EMULATOR_HOST ||
    env.FIREBASE_STORAGE_EMULATOR_HOST
  ) {
    cachedApp = initializeApp({
      projectId: projectId || "dermacare-local",
      storageBucket: storageBucket || "dermacare-local.appspot.com",
    });
    return cachedApp;
  }

  cachedApp = initializeApp({
    credential: applicationDefault(),
    projectId,
    storageBucket,
  });
  return cachedApp;
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  if (cachedDb) return cachedDb;
  const db = getFirestore(getAdminApp());
  try {
    db.settings({ ignoreUndefinedProperties: true });
  } catch {
    // Ignore if settings were already applied on hot reload
  }
  cachedDb = db;
  return cachedDb;
}

export function getAdminStorage(): Storage {
  return getStorage(getAdminApp());
}
