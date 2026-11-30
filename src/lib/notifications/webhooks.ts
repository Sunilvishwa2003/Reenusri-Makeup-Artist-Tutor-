import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";

type ProviderStatus = "provider_accepted" | "delivered" | "failed";
type Observation = { event_key:string; message_id:string; status:ProviderStatus; observed_at:string };

const resendTypes: Record<string,ProviderStatus> = {
  "email.sent":"provider_accepted","email.delivered":"delivered","email.failed":"failed","email.bounced":"failed","email.suppressed":"failed",
};
const metaTypes: Record<string,ProviderStatus> = { sent:"provider_accepted",delivered:"delivered",read:"delivered",failed:"failed" };
const messageId=z.string().min(1).max(200).regex(/^[A-Za-z0-9_+.=:/-]+$/);

export function resendObservations(payload: unknown, id: string): Observation[] | null {
  const envelope=z.object({type:z.string().max(100)}).safeParse(payload);
  if (!envelope.success) return null;
  if (!Object.hasOwn(resendTypes,envelope.data.type)) return [];
  const body=z.object({created_at:z.iso.datetime({offset:true}),data:z.object({email_id:messageId})}).safeParse(payload);
  return body.success ? [{event_key:id,message_id:body.data.data.email_id,status:resendTypes[envelope.data.type],observed_at:body.data.created_at}] : null;
}

const metaPayload=z.object({
  object:z.literal("whatsapp_business_account"),
  entry:z.array(z.object({id:z.string(),changes:z.array(z.object({
    field:z.string(),
    value:z.object({
      metadata:z.object({phone_number_id:z.string()}).optional(),
      statuses:z.array(z.object({id:messageId,status:z.string().max(24),timestamp:z.string().regex(/^\d{9,12}$/)})).max(100).optional(),
    }),
  })).max(100)})).max(100),
});

export function whatsappObservations(payload: unknown, accountId: string, phoneId: string): Observation[] | null {
  const parsed=metaPayload.safeParse(payload);
  if (!parsed.success) return null;
  const results: Observation[]=[];
  for (const entry of parsed.data.entry) for (const change of entry.changes) {
    if (entry.id!==accountId || change.field!=="messages" || change.value.metadata?.phone_number_id!==phoneId) continue;
    for (const event of change.value.statuses ?? []) {
      if (!Object.hasOwn(metaTypes,event.status)) continue;
      if (results.length>=100) return null;
      const key=createHash("sha256").update(event.id+":"+event.status+":"+event.timestamp).digest("hex");
      results.push({event_key:key,message_id:event.id,status:metaTypes[event.status],observed_at:new Date(Number(event.timestamp)*1000).toISOString()});
    }
  }
  return results;
}

export function parseWebhookJson(raw: Uint8Array): unknown {
  try { return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw)); }
  catch { return null; }
}
