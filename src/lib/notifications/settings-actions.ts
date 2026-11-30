"use server";

import { revalidatePath } from "next/cache";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { emailConfig, notificationMode, providerConfigId, whatsappConfig } from "./config";
import { notificationWorkerDb } from "./database";
import { checkResend } from "./providers/email";
import { checkWhatsApp } from "./providers/whatsapp";
import { notificationChannelSchema, notificationSettingsSchema, notificationTemplateSchema, templateKeySchema } from "@/lib/validation/notification";
import { formStrings } from "@/lib/validation/booking";
import { notificationEvents } from "@/types/notification";
import type { Json } from "@/types/database";
import { z } from "zod";

export type NotificationActionResult = { message?:string; error?:string };
const settingsPath="/admin/settings/notifications";
function saveError(error: { code?:string }) {
  return { error:error.code==="40001" ? "Another edit was saved. Reload before trying again." : "The change could not be saved. Review the selected values." };
}

export async function saveNotificationSettings(version:string,_previous:NotificationActionResult,form:FormData):Promise<NotificationActionResult> {
  const {db}=await requireCmsAdmin();
  const fields=["email_enabled","whatsapp_enabled","in_app_enabled","failure_alerts"];
  const values=notificationSettingsSchema.safeParse({
    ...formStrings(form,["appointment_hours","course_hours","course_anchor","preferred_language","retry_limit","retention_days"]),
    ...Object.fromEntries(fields.map(key=>[key,form.get(key)==="on"])),
    disabled_events:Object.keys(notificationEvents).filter(key=>!form.getAll("enabled_events").includes(key)),
    admin_recipients:form.getAll("admin_recipients"),
  });
  if (!values.success) return {error:"Check the language, reminder hours, retention period and selected recipients."};
  const result=await db.rpc("cms_notification_settings",{p_expected:version,p_values:values.data});
  if (result.error) return saveError(result.error);
  revalidatePath(settingsPath);
  return {message:"Notification settings saved."};
}

export async function saveNotificationTemplate(version:string|null,_previous:NotificationActionResult,form:FormData):Promise<NotificationActionResult> {
  const {db}=await requireCmsAdmin();
  const restore=form.get("restore")==="yes";
  const key=templateKeySchema.safeParse(formStrings(form,["event_type","audience","channel","language"]));
  if (!key.success) return {error:"Choose a valid template."};
  let values:Json=key.data;
  if (!restore) {
    const parsed=notificationTemplateSchema.safeParse({
      ...key.data,...formStrings(form,["name","subject","body","provider_template","provider_variables"]),enabled:form.get("enabled")==="on",
    });
    if (!parsed.success) return {error:"Check the template name, message fields, language, and allowed variables."};
    values={...parsed.data,provider_template:parsed.data.provider_template || null};
  }
  const result=await db.rpc("cms_notification_template",{p_values:values,p_expected:version ?? undefined,p_restore:restore});
  if (result.error) return saveError(result.error);
  revalidatePath(settingsPath);
  return {message:restore ? "Default template restored." : "Template saved."};
}

export async function verifyNotificationProvider(_previous:NotificationActionResult,form:FormData):Promise<NotificationActionResult> {
  await requireCmsAdmin();
  const channel=notificationChannelSchema.safeParse(form.get("channel")).data;
  if (!channel) return {error:"Choose an available provider."};
  const db=notificationWorkerDb();
  const configId=providerConfigId(channel);
  if (!db || !configId) return {error:"Configure the provider and server worker credentials first."};
  if (notificationMode()==="mock") return {error:"Provider verification is unavailable in simulation mode."};
  const email=channel==="email" ? emailConfig() : null;
  const whatsapp=channel==="whatsapp" ? whatsappConfig() : null;
  const verified=email ? await checkResend(email) : whatsapp ? await checkWhatsApp(whatsapp) : false;
  const result=await db.rpc("notification_provider_check",{p_channel:channel,p_config_id:configId,p_status:verified ? "verified" : "error"});
  if (result.error) return saveError(result.error);
  revalidatePath(settingsPath);
  return verified ? {message:"Provider configuration verified."} : {error:"The provider could not verify the configured sender. Check the provider account and permissions."};
}

export async function retryNotification(_previous:NotificationActionResult,form:FormData):Promise<NotificationActionResult> {
  const {db}=await requireCmsAdmin();
  const id=z.uuid().safeParse(form.get("id")).data;
  if (!id) return {error:"Select a valid delivery."};
  const result=await db.rpc("cms_notification_retry",{p_id:id});
  if (result.error) return saveError(result.error);
  if (!result.data) return {error:"This delivery is no longer eligible for retry."};
  revalidatePath("/admin/notifications");
  return {message:"A retry is queued. Consent and relevance will be checked before sending."};
}
