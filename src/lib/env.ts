import { z } from "zod";

const EnvSchema = z.object({
  MONGODB_URI: z.string().optional(),
  AUTH_SECRET: z.string().optional(),
  APP_BASE_URL: z.string().optional(),
  STORAGE_ENDPOINT: z.string().optional(),
  STORAGE_REGION: z.string().optional(),
  STORAGE_BUCKET: z.string().optional(),
  STORAGE_ACCESS_KEY: z.string().optional(),
  STORAGE_SECRET_KEY: z.string().optional(),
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

export function getIntegrationStatuses(): IntegrationStatusItem[] {
  const env = getEnv();
  return [
    {
      key: "database",
      name: "MongoDB Database",
      connected: Boolean(env.MONGODB_URI),
      mode: env.MONGODB_URI ? "live" : "not_configured",
      detail: env.MONGODB_URI
        ? "MONGODB_URI configured"
        : "Not connected — running Foundation Demo Workspace",
    },
    {
      key: "storage",
      name: "Private Object Storage (S3)",
      connected: Boolean(
        env.STORAGE_ENDPOINT &&
          env.STORAGE_BUCKET &&
          env.STORAGE_ACCESS_KEY &&
          env.STORAGE_SECRET_KEY
      ),
      mode: env.STORAGE_BUCKET ? "live" : "mock_dev",
      detail: env.STORAGE_BUCKET
        ? `Bucket: ${env.STORAGE_BUCKET}`
        : "Not connected — mock signed URLs in dev",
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
