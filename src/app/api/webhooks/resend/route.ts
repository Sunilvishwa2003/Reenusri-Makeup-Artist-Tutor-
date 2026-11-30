import { notificationWorkerDb } from "@/lib/notifications/database";
import { verifyResendSignature, webhookBody } from "@/lib/notifications/signatures";
import { parseWebhookJson, resendObservations } from "@/lib/notifications/webhooks";

export async function POST(request: Request) {
  const raw=await webhookBody(request);
  if (!raw) return new Response(null,{status:413});
  if (!verifyResendSignature(raw,request.headers,process.env.RESEND_WEBHOOK_SECRET?.trim() ?? "")) return new Response(null,{status:401});
  const events=resendObservations(parseWebhookJson(raw),request.headers.get("svix-id")!);
  if (!events) return new Response(null,{status:400});
  if (!events.length) return new Response(null,{status:204});
  const db=notificationWorkerDb();
  if (!db) return new Response(null,{status:503});
  const result=await db.rpc("notification_webhook",{p_provider:"resend",p_events:events});
  return new Response(null,{status:result.error ? 503 : 204});
}
