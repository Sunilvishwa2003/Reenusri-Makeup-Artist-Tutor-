import "server-only";
import { z } from "zod";
import { bookingDay, localDateTimeValue } from "@/lib/bookings/time";
import { getAuthOrigin } from "@/lib/supabase/config";
import type { NotificationEvent } from "@/types/notification";
import { notificationEvents } from "@/types/notification";
import { emailConfig, emailRecipient, notificationMode, notificationTestRecipient, whatsAppRecipient, whatsappConfig } from "./config";
import { notificationWorkerDb } from "./database";
import { resendEmail, type ProviderResult } from "./providers/email";
import { sendWhatsApp } from "./providers/whatsapp";
import { defaultTemplate, renderEmail, whatsappParameters } from "./templates";

const preparedJob = z.object({
  event:z.enum(Object.keys(notificationEvents) as NotificationEvent[]),channel:z.enum(["email","whatsapp"]),
  audience:z.enum(["customer","admin"]),language:z.string(),recipient:z.string(),
  template:z.object({subject:z.string().nullable(),body:z.string(),provider_template:z.string().nullable(),
    provider_variables:z.array(z.string()),updated_at:z.string()}).nullable(),
  timezone:z.string(),appointment:z.string().nullable(),batch_date:z.string().nullable(),logo_path:z.string().nullable(),
  values:z.record(z.string(),z.string()),
});
type Job = z.infer<typeof preparedJob>;

function logoUrl(path: string | null) {
  const origin = getAuthOrigin();
  return origin?.startsWith("https://") && path && /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path)
    ? origin + "/api/media/" + path : undefined;
}

const mockFailures: Record<string,ProviderResult> = {
  transient:{outcome:"transient",code:"provider_temporarily_unavailable"},
  permanent:{outcome:"failed",code:"provider_rejected"},
  unknown:{outcome:"unknown",code:"ambiguous_provider_response"},
};

export async function dispatchNotification(job: Job, id: string, recheck: () => Promise<boolean>) {
  const mode = notificationMode();
  const simulated = mode === "mock";
  const provider = simulated ? "mock" : job.channel === "email" ? "resend" : "whatsapp";
  function result(outcome: ProviderResult) {
    return {provider,simulated,outcome:outcome.outcome,code:"code" in outcome ? outcome.code : null,
      message_id:"messageId" in outcome ? outcome.messageId : null};
  }
  const skip = (code: string) => result({ outcome:"skipped",code });
  if (mode==="off") return skip("delivery_disabled");
  const recipient = job.channel==="email" ? emailRecipient(job.recipient) : whatsAppRecipient(job.recipient);
  if (!recipient) return skip("recipient_unavailable");
  if ((mode==="test" || simulated) && recipient.toLowerCase()!==notificationTestRecipient(job.channel)?.toLowerCase()) return skip("test_recipient_not_allowed");
  const template = job.template ?? defaultTemplate(job.event,job.audience,job.channel);
  const values = {
    ...job.values,
    ...(job.appointment && { appointment_date:bookingDay(localDateTimeValue(job.appointment,job.timezone).slice(0,10)),
      appointment_time:localDateTimeValue(job.appointment,job.timezone).slice(11,16) + " " + job.timezone }),
    ...(job.batch_date && {batch_start_date:bookingDay(job.batch_date)}),
  };
  const simulate = () => result(mockFailures[process.env.NOTIFICATION_MOCK_RESULT ?? ""] ?? {outcome:"provider_accepted",messageId:"mock-"+id});
  if (job.channel==="email") {
    const config = emailConfig();
    if (!config && !simulated) return skip("provider_not_configured");
    const email = template.subject && renderEmail(template.subject,template.body,values,logoUrl(job.logo_path));
    if (!email) return skip("missing_template_variables");
    if (!await recheck()) return skip("eligibility_changed");
    return config && !simulated ? result(await resendEmail(config,recipient,email,id,emailRecipient(job.values.business_email))) : simulate();
  }
  const config = whatsappConfig();
  if (!config && !simulated) return skip("provider_not_configured");
  const parameters = whatsappParameters(template.provider_variables,values);
  if (!template.provider_template || !parameters) return skip("missing_template_variables");
  if (simulated) return await recheck() ? simulate() : skip("eligibility_changed");
  return result(await sendWhatsApp(config!,recipient,template.provider_template,job.language,parameters,id,fetch,recheck));
}

export async function processNotifications(db: NonNullable<ReturnType<typeof notificationWorkerDb>>) {
  const claim = await db.rpc("notification_claim",{p_limit:5});
  if (claim.error) return null;
  const jobs = claim.data ?? [];
  const settled = await Promise.allSettled(jobs.map(async job => {
    const args = {p_id:job.id,p_lease:job.lease_key};
    const prepared = await db.rpc("notification_prepare",args);
    if (prepared.error) throw new Error("Preparation unavailable.");
    if (!prepared.data) return false;
    const payload = preparedJob.parse(prepared.data);
    const delivery = await dispatchNotification(payload,job.id,async()=> {
      const current = await db.rpc("notification_prepare",{...args,p_recheck:true});
      const check = preparedJob.safeParse(current.data);
      return !current.error && check.success && check.data.recipient===payload.recipient
        && (check.data.template?.updated_at ?? "")===(payload.template?.updated_at ?? "") && check.data.language===payload.language;
    });
    const complete = await db.rpc("notification_finish",{...args,p_result:delivery});
    if (complete.error) throw new Error("The delivery result could not be saved.");
    return complete.data ?? false;
  }));
  const retention = await db.rpc("notification_prune",{});
  return { claimed:jobs.length, finalized:settled.filter(item=>item.status==="fulfilled" && item.value).length,
    errors:settled.filter(item=>item.status==="rejected").length + Number(Boolean(retention.error)) };
}
