import { z } from "zod";

const EnvSchema = z.object({
  APP_BASE_URL: z.string().optional(),
  AUTH_SECRET: z.string().optional(),
  CLINIC_STAFF_INVITE_CODE: z.string().optional(),

  // Firebase Client SDK
  NEXT_PUBLIC_FIREBASE_API_KEY: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z.string().optional(),
  NEXT_PUBLIC_FIREBASE_APP_ID: z.string().optional(),

  // Firebase Admin SDK (server-only)
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional(),
  FIREBASE_STORAGE_BUCKET: z.string().optional(),
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().optional(),

  // Firebase Emulator hosts (dev / test only)
  NEXT_PUBLIC_USE_FIREBASE_EMULATORS: z.string().optional(),
  FIRESTORE_EMULATOR_HOST: z.string().optional(),
  FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),
  FIREBASE_STORAGE_EMULATOR_HOST: z.string().optional(),

  // Messaging & Notifications
  EMAIL_PROVIDER: z.string().optional(),
  EMAIL_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  WHATSAPP_PROVIDER: z.string().optional(),
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_ID: z.string().optional(),
  WHATSAPP_WEBHOOK_SECRET: z.string().optional(),
  SMS_PROVIDER: z.string().optional(),
  SMS_API_KEY: z.string().optional(),
  SMS_SENDER_ID: z.string().optional(),

  // Payments & Monitoring
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export interface IntegrationStatusItem {
  key: string;
  name: string;
  connected: boolean;
  mode: "live" | "mock_dev" | "not_configured";
  detail: string;
}

export function getEnv(): AppEnv {
  return EnvSchema.parse(process.env);
}

export function isFirebaseAdminConfigured(env: AppEnv = getEnv()): boolean {
  const hasProject = Boolean(
    env.FIREBASE_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID
  );
  const hasServiceAccount = Boolean(
    env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY)
  );
  const hasEmulator = Boolean(env.FIRESTORE_EMULATOR_HOST);
  return hasProject && (hasServiceAccount || hasEmulator);
}

export function isFirebaseClientConfigured(env: AppEnv = getEnv()): boolean {
  return Boolean(
    env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
      env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      env.NEXT_PUBLIC_FIREBASE_APP_ID
  );
}

export function isFirebaseStorageConfigured(env: AppEnv = getEnv()): boolean {
  const bucket =
    env.FIREBASE_STORAGE_BUCKET || env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  return Boolean(
    bucket &&
      (Boolean(env.FIREBASE_SERVICE_ACCOUNT_JSON) ||
        Boolean(env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) ||
        Boolean(env.FIREBASE_STORAGE_EMULATOR_HOST))
  );
}

export function getIntegrationStatuses(): IntegrationStatusItem[] {
  const env = getEnv();
  const firestoreReady = isFirebaseAdminConfigured(env);
  const firebaseAuthReady = Boolean(
    (env.FIREBASE_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) &&
      (Boolean(env.FIREBASE_SERVICE_ACCOUNT_JSON) ||
        Boolean(env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) ||
        Boolean(env.FIREBASE_AUTH_EMULATOR_HOST))
  );
  const storageReady = isFirebaseStorageConfigured(env);
  const usingEmulators = Boolean(
    env.FIRESTORE_EMULATOR_HOST ||
      env.FIREBASE_AUTH_EMULATOR_HOST ||
      env.FIREBASE_STORAGE_EMULATOR_HOST
  );

  return [
    {
      key: "database",
      name: "Cloud Firestore (Firebase)",
      connected: firestoreReady,
      mode: firestoreReady
        ? usingEmulators
          ? "mock_dev"
          : "live"
        : "not_configured",
      detail: firestoreReady
        ? env.FIRESTORE_EMULATOR_HOST
          ? `Connected to Firestore Emulator (${env.FIRESTORE_EMULATOR_HOST})`
          : `Project: ${env.FIREBASE_PROJECT_ID || env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}`
        : "Not connected — configure Firebase project & credentials in .env.local",
    },
    {
      key: "firebase_auth",
      name: "Firebase Authentication",
      connected: firebaseAuthReady,
      mode: firebaseAuthReady
        ? env.FIREBASE_AUTH_EMULATOR_HOST
          ? "mock_dev"
          : "live"
        : "not_configured",
      detail: firebaseAuthReady
        ? env.FIREBASE_AUTH_EMULATOR_HOST
          ? `Auth Emulator (${env.FIREBASE_AUTH_EMULATOR_HOST})`
          : "Firebase Admin ID token & httpOnly session cookie verification active"
        : "Not connected — Firebase Auth Admin credentials missing",
    },
    {
      key: "storage",
      name: "Private Firebase Storage",
      connected: storageReady,
      mode: storageReady
        ? env.FIREBASE_STORAGE_EMULATOR_HOST
          ? "mock_dev"
          : "live"
        : "not_configured",
      detail: storageReady
        ? `Bucket: ${env.FIREBASE_STORAGE_BUCKET || env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET}`
        : "Not connected — local private dev storage (.private-storage) used when enabled",
    },
    {
      key: "whatsapp",
      name: "WhatsApp Business API",
      connected: Boolean(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_ID),
      mode: env.WHATSAPP_TOKEN ? "live" : "mock_dev",
      detail: env.WHATSAPP_TOKEN
        ? "WhatsApp credentials configured"
        : "Not connected — outbound messages disabled",
    },
    {
      key: "email",
      name: "Transactional Email",
      connected: Boolean(env.EMAIL_API_KEY && env.EMAIL_FROM),
      mode: env.EMAIL_API_KEY ? "live" : "mock_dev",
      detail: env.EMAIL_API_KEY
        ? `Provider: ${env.EMAIL_PROVIDER ?? "Configured"}`
        : "Not connected",
    },
    {
      key: "razorpay",
      name: "Razorpay Payments",
      connected: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET),
      mode: env.RAZORPAY_KEY_ID ? "live" : "mock_dev",
      detail: env.RAZORPAY_KEY_ID
        ? "Razorpay keys configured"
        : "Not connected",
    },
    {
      key: "sms",
      name: "SMS Gateway",
      connected: Boolean(env.SMS_API_KEY && env.SMS_SENDER_ID),
      mode: env.SMS_API_KEY ? "live" : "mock_dev",
      detail: env.SMS_API_KEY ? "SMS configured" : "Not connected",
    },
  ];
}
