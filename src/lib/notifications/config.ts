import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { deploymentStage, mongoSelected, supabaseTargetMatches } from "@/lib/deployment-env";
import type { NotificationChannel, NotificationSettings, ProviderCheckStatus } from "@/types/notification";

export interface EmailConfig { key: string; address: string; name: string }
export interface WhatsAppConfig { token: string; phoneId: string; accountId: string; version: string }

const env = (name: string) => process.env[name]?.trim() ?? "";
export const emailRecipient = (value: unknown) => z.email().max(254).safeParse(value).data;
export const whatsAppRecipient = (value: unknown) => typeof value === "string" && /^\+[1-9]\d{7,14}$/.test(value) ? value.slice(1) : undefined;

export function emailConfig(): EmailConfig | null {
  const key = env("RESEND_API_KEY");
  const address = emailRecipient(env("EMAIL_FROM_ADDRESS"));
  const name = env("EMAIL_FROM_NAME");
  return key && address && name && name.length<=100 && !/[<>\r\n]/.test(name) ? { key,address,name } : null;
}

export function whatsappConfig(): WhatsAppConfig | null {
  const token = env("WHATSAPP_ACCESS_TOKEN");
  const phoneId = env("WHATSAPP_PHONE_NUMBER_ID");
  const accountId = env("WHATSAPP_BUSINESS_ACCOUNT_ID");
  const version = env("WHATSAPP_API_VERSION");
  return token && /^\d{5,32}$/.test(phoneId) && /^\d{5,32}$/.test(accountId) && /^v\d{1,3}\.\d$/.test(version)
    ? { token,phoneId,accountId,version } : null;
}

export function notificationMode() {
  if (mongoSelected()) return "off";
  const configured = env("NOTIFICATIONS_MODE");
  const stage = deploymentStage();
  if (configured === "live" && stage === "production" && process.env.NODE_ENV === "production" && supabaseTargetMatches()) return "live";
  if (configured === "mock" && stage === "local" && process.env.NODE_ENV !== "production") return "mock";
  if (configured === "test" && stage && stage !== "production" && env("NOTIFICATIONS_ALLOW_TEST_SENDS") === "1") return "test";
  return "off";
}

export function notificationTestRecipient(channel: NotificationChannel) {
  return channel === "email" ? emailRecipient(env("NOTIFICATION_TEST_EMAIL")) : whatsAppRecipient(env("NOTIFICATION_TEST_WHATSAPP"));
}

export function providerConfigId(channel: NotificationChannel) {
  const config = channel === "email" ? emailConfig() : whatsappConfig();
  return config ? createHash("sha256").update(JSON.stringify(config)).digest("hex") : undefined;
}

export function providerStatus(channel: NotificationChannel, checks: NotificationSettings["provider_checks"]): ProviderCheckStatus {
  const id = providerConfigId(channel);
  const check = checks[channel];
  return !id ? "unconfigured" : check?.configId === id ? check.status : "unverified";
}
