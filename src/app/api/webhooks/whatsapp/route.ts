import { notificationWorkerDb } from "@/lib/notifications/database";
import { secureEqual, verifyMetaSignature, webhookBody } from "@/lib/notifications/signatures";
import { parseWebhookJson, whatsappObservations } from "@/lib/notifications/webhooks";

export function GET(request: Request) {
  const query=new URL(request.url).searchParams;
  const token=process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN?.trim();
  const challenge=query.get("hub.challenge");
  return token && /^\d{1,30}$/.test(challenge ?? "") && query.get("hub.mode")==="subscribe"
    && secureEqual(query.get("hub.verify_token") ?? "",token)
    ? new Response(challenge,{headers:{"Content-Type":"text/plain","Cache-Control":"no-store"}})
    : new Response(null,{status:403});
}

export async function POST(request: Request) {
  const raw=await webhookBody(request);
  if (!raw) return new Response(null,{status:413});
  if (!verifyMetaSignature(raw,request.headers.get("x-hub-signature-256"),process.env.WHATSAPP_APP_SECRET?.trim() ?? "")) {
    return new Response(null,{status:401});
  }
  const account=process.env.WHATSAPP_BUSINESS_ACCOUNT_ID?.trim() ?? "";
  const phone=process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? "";
  if (!/^\d{5,32}$/.test(account) || !/^\d{5,32}$/.test(phone)) return new Response(null,{status:503});
  const events=whatsappObservations(parseWebhookJson(raw),account,phone);
  if (!events) return new Response(null,{status:400});
  if (!events.length) return new Response(null,{status:204});
  const db=notificationWorkerDb();
  if (!db) return new Response(null,{status:503});
  const result=await db.rpc("notification_webhook",{p_provider:"whatsapp",p_events:events});
  return new Response(null,{status:result.error ? 503 : 204});
}
