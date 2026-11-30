import { z } from "zod";
import "./browser-policy";
import { notificationEvents, notificationStatuses, type NotificationEvent, type NotificationStatus } from "@/types/notification";
import { isPlainTemplate, templateVariables } from "@/lib/notifications/templates";

export const notificationEventSchema=z.enum(Object.keys(notificationEvents) as NotificationEvent[]);
export const notificationChannelSchema=z.enum(["email","whatsapp"]);
export const notificationAudienceSchema=z.enum(["customer","admin"]);
export const notificationStatusSchema=z.enum(Object.keys(notificationStatuses) as NotificationStatus[]);
export const notificationLanguage=z.string().trim().regex(/^[a-z]{2,3}(_[A-Z]{2})?$/);

const hours=z.string().transform(value=>value.trim() ? value.trim().split(/[,\s]+/).map(Number) : [])
  .pipe(z.array(z.number().int().min(1).max(168)).max(8)).transform(items=>[...new Set(items)].sort((a,b)=>b-a));
export const notificationSettingsSchema=z.object({
  email_enabled:z.boolean(),whatsapp_enabled:z.boolean(),in_app_enabled:z.boolean(),failure_alerts:z.boolean(),
  disabled_events:z.array(notificationEventSchema),admin_recipients:z.array(z.uuid()).max(100),
  appointment_hours:hours,course_hours:hours,course_anchor:z.iso.time(),preferred_language:notificationLanguage,
  retry_limit:z.coerce.number().int().min(1).max(5),retention_days:z.coerce.number().int().min(30).max(730),
});

export const templateKeySchema=z.object({ event_type:notificationEventSchema,audience:notificationAudienceSchema,
  channel:notificationChannelSchema,language:notificationLanguage });

export const notificationTemplateSchema=templateKeySchema.extend({
  name:z.string().trim().min(1).max(120),subject:z.string().trim().max(180).refine(isPlainTemplate),
  body:z.string().trim().min(1).max(4000).refine(isPlainTemplate),
  enabled:z.boolean(),provider_template:z.string().trim().regex(/^[a-z0-9_]{0,100}$/),
  provider_variables:z.string().transform(value=>value.trim() ? value.trim().split(/[,\s]+/) : [])
    .pipe(z.array(z.enum(templateVariables)).max(20)),
}).refine(value=>value.channel==="email" ? Boolean(value.subject) : !value.enabled || Boolean(value.provider_template),{
  message:"Email requires a subject. Enabled WhatsApp templates require an approved provider name.",
});
