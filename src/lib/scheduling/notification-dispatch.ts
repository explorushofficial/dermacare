import { getIntegrationStatuses } from "@/lib/env";
import type {
  NotificationChannel,
  NotificationChannelOutcome,
} from "@/types/scheduling";

export interface ExternalProviderCheck {
  emailConfigured: boolean;
  smsConfigured: boolean;
  whatsappConfigured: boolean;
}

export interface ExternalDispatchHooks {
  sendEmail?: (payload: {
    to: string;
    subject: string;
    body: string;
  }) => Promise<{ ok: boolean; detail?: string }>;
  sendSms?: (payload: {
    to: string;
    body: string;
  }) => Promise<{ ok: boolean; detail?: string }>;
  sendWhatsApp?: (payload: {
    to: string;
    body: string;
  }) => Promise<{ ok: boolean; detail?: string }>;
  writeInApp?: () => Promise<void>;
}

export function getConfiguredNotificationProviders(): ExternalProviderCheck {
  const statuses = getIntegrationStatuses();
  const findConnected = (key: string) =>
    statuses.some((s) => s.key === key && s.connected);

  return {
    emailConfigured: findConnected("email"),
    smsConfigured: findConnected("sms"),
    whatsappConfigured: findConnected("whatsapp"),
  };
}

/**
 * Dispatches multi-channel rescheduling notifications honestly:
 * - Never marks an external channel as "delivered" unless a real provider hook confirmed success.
 * - Clearly marks unconfigured providers as "unavailable".
 * - Marks thrown/rejected provider calls as "failed" while retaining the in-app notification.
 */
export async function dispatchReschedulingNotifications(params: {
  recipientEmail?: string;
  recipientMobile?: string;
  subject: string;
  message: string;
  providers?: ExternalProviderCheck;
  hooks?: ExternalDispatchHooks;
  nowIso?: string;
}): Promise<NotificationChannelOutcome[]> {
  const attemptedAt = params.nowIso ?? new Date().toISOString();
  const providers = params.providers ?? getConfiguredNotificationProviders();
  const outcomes: NotificationChannelOutcome[] = [];

  // 1. In-App Notification
  try {
    if (params.hooks?.writeInApp) {
      await params.hooks.writeInApp();
    }
    outcomes.push({
      channel: "in_app",
      status: "delivered",
      detail: "Saved to patient dashboard and Skin Passport notifications.",
      attemptedAt,
    });
  } catch (err) {
    outcomes.push({
      channel: "in_app",
      status: "failed",
      detail:
        err instanceof Error
          ? err.message
          : "Failed to persist in-app notification.",
      attemptedAt,
    });
  }

  // Helper for external providers
  const tryExternal = async (
    channel: Exclude<NotificationChannel, "in_app">,
    configured: boolean,
    destination: string | undefined,
    hook?: () => Promise<{ ok: boolean; detail?: string }>
  ) => {
    if (!configured) {
      outcomes.push({
        channel,
        status: "unavailable",
        detail: `${channel.toUpperCase()} provider not configured — retained in-app only.`,
        attemptedAt,
      });
      return;
    }
    if (!destination) {
      outcomes.push({
        channel,
        status: "unavailable",
        detail: `No patient ${channel === "email" ? "email" : "mobile"} on file.`,
        attemptedAt,
      });
      return;
    }
    if (!hook) {
      outcomes.push({
        channel,
        status: "queued_pending_provider",
        detail: `${channel.toUpperCase()} credentials present; outbound transport adapter pending.`,
        attemptedAt,
      });
      return;
    }
    try {
      const res = await hook();
      outcomes.push({
        channel,
        status: res.ok ? "delivered" : "failed",
        detail:
          res.detail ??
          (res.ok
            ? `${channel.toUpperCase()} delivery confirmed by provider.`
            : `${channel.toUpperCase()} delivery rejected by provider.`),
        attemptedAt,
      });
    } catch (err) {
      outcomes.push({
        channel,
        status: "failed",
        detail:
          err instanceof Error
            ? err.message
            : `${channel.toUpperCase()} dispatch failed.`,
        attemptedAt,
      });
    }
  };

  await tryExternal(
    "email",
    providers.emailConfigured,
    params.recipientEmail,
    params.hooks?.sendEmail && params.recipientEmail
      ? () =>
          params.hooks!.sendEmail!({
            to: params.recipientEmail!,
            subject: params.subject,
            body: params.message,
          })
      : undefined
  );

  await tryExternal(
    "sms",
    providers.smsConfigured,
    params.recipientMobile,
    params.hooks?.sendSms && params.recipientMobile
      ? () =>
          params.hooks!.sendSms!({
            to: params.recipientMobile!,
            body: params.message,
          })
      : undefined
  );

  await tryExternal(
    "whatsapp",
    providers.whatsappConfigured,
    params.recipientMobile,
    params.hooks?.sendWhatsApp && params.recipientMobile
      ? () =>
          params.hooks!.sendWhatsApp!({
            to: params.recipientMobile!,
            body: params.message,
          })
      : undefined
  );

  return outcomes;
}
