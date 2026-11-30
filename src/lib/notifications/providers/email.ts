import "server-only";
import { z } from "zod";
import type { EmailConfig } from "../config";

export type ProviderResult =
  | { outcome: "provider_accepted"; messageId: string }
  | { outcome: "transient" | "failed" | "unknown" | "skipped"; code: string };

export async function resendEmail(config: EmailConfig, to: string, message: { subject: string; html: string; text: string },
  id: string, replyTo?: string, request: typeof fetch = fetch): Promise<ProviderResult> {
  try {
    const response = await request("https://api.resend.com/emails", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(5000),
      headers: { Authorization: "Bearer "+config.key, "Content-Type":"application/json", "Idempotency-Key":"notification/"+id },
      body: JSON.stringify({ from: config.name+" <"+config.address+">", to: [to], ...message, reply_to: replyTo }),
    });
    if (response.status === 429 || response.status >= 500) return { outcome:"transient", code:"provider_temporarily_unavailable" };
    if (!response.ok) return { outcome:"failed", code:"provider_rejected" };
    const body = z.object({id:z.string().min(1).max(200)}).safeParse(await response.json());
    return body.success ? { outcome:"provider_accepted",messageId:body.data.id } : { outcome:"unknown",code:"invalid_provider_response" };
  } catch {
    return { outcome:"unknown",code:"ambiguous_provider_response" };
  }
}

export async function checkResend(config: EmailConfig, request: typeof fetch = fetch) {
  try {
    const domain = config.address.split("@").at(-1)?.toLowerCase();
    const response = await request("https://api.resend.com/domains?limit=100", {
      headers: { Authorization:"Bearer "+config.key },cache:"no-store",signal:AbortSignal.timeout(5000),
    });
    if (!response.ok) return false;
    const result = z.object({data:z.array(z.object({ name:z.string(),status:z.string() }))}).safeParse(await response.json());
    return result.success && result.data.data.some(item=>item.name.toLowerCase()===domain && item.status.toLowerCase()==="verified");
  } catch { return false; }
}
