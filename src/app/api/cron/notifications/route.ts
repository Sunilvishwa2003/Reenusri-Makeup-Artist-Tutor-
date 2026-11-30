import { notificationWorkerDb } from "@/lib/notifications/database";
import { processNotifications } from "@/lib/notifications/processor";
import { authorizeNotificationCron } from "@/lib/notifications/signatures";

export const maxDuration=60;
const headers={"Cache-Control":"no-store"};

export async function POST(request: Request) {
  if (!authorizeNotificationCron(request.headers.get("authorization"),process.env.CRON_SECRET?.trim() ?? "")) {
    return Response.json({error:"Unauthorized."},{status:401,headers});
  }
  const db=notificationWorkerDb();
  if (!db) return Response.json({error:"Notification processing is not configured."},{status:503,headers});
  const result=await processNotifications(db);
  return result ? Response.json(result,{status:result.errors ? 503 : 200,headers})
    : Response.json({error:"Notification processing is unavailable."},{status:503,headers});
}
