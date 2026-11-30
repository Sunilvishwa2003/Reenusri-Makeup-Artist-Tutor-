import type { NotificationAudience, NotificationChannel, NotificationEvent } from "@/types/notification";
import { notificationEvents } from "@/types/notification";

export const templateVariables = [
  "customer_name","booking_reference","service_name","artist_name","appointment_date","appointment_time","venue",
  "course_name","batch_start_date","business_name","business_phone","business_email",
] as const;
export type TemplateVariable = typeof templateVariables[number];
export type TemplateValues = Partial<Record<TemplateVariable,string>>;
const allowed = new Set<string>(templateVariables);
const token = /\{\{\s*([a-z_]+)\s*\}\}/g;
const greeting = "Hello {{customer_name}},\n\n";

const defaults: Record<NotificationEvent, [subject: string, body: string]> = {
  booking_requested: ["We received your booking request", "We've received request {{booking_reference}}. The team will contact you to review availability."],
  booking_confirmed: ["Your makeup appointment is confirmed", "Appointment {{booking_reference}} is confirmed for {{appointment_date}} at {{appointment_time}}."],
  booking_rejected: ["Update on your booking request", "We couldn't accommodate booking request {{booking_reference}}. Contact the team if you would like to discuss alternatives."],
  reschedule_requested: ["An appointment time needs to change", "Booking {{booking_reference}} needs a new appointment time. The team will contact you to discuss available options."],
  booking_cancelled: ["Your makeup appointment was cancelled", "Appointment {{booking_reference}} has been cancelled. Contact the team with any questions."],
  booking_completed: ["Thank you for booking with {{business_name}}", "Thank you for choosing {{business_name}} for booking {{booking_reference}}."],
  booking_reminder: ["Makeup appointment reminder", "Your appointment {{booking_reference}} is scheduled for {{appointment_date}} at {{appointment_time}}."],
  enquiry_received: ["We received your enquiry", "Thank you for contacting {{business_name}}. Your enquiry reference is {{booking_reference}}."],
  course_enquiry_created: ["We received your course enquiry", "Thank you for asking about {{course_name}}. Your enquiry reference is {{booking_reference}}."],
  course_admission_confirmed: ["Your course admission is confirmed", "Your place in {{course_name}} is confirmed. Your batch starts on {{batch_start_date}}."],
  course_batch_reminder: ["Your course batch starts soon", "Your next {{course_name}} batch starts on {{batch_start_date}}. Contact the academy for help."],
  course_batch_changed: ["Your course batch schedule has changed", "The {{course_name}} batch schedule has changed. The current start date is {{batch_start_date}}. Contact the academy for the updated details."],
  course_batch_cancelled: ["Your course batch was cancelled", "The upcoming {{course_name}} batch has been cancelled. Contact the academy about next steps."],
};

export const adminEmailEvents: readonly NotificationEvent[] = ["booking_requested","enquiry_received","course_enquiry_created"];

export function defaultTemplate(event: NotificationEvent, audience: NotificationAudience, channel: NotificationChannel) {
  const label = notificationEvents[event];
  const [subject, body] = defaults[event];
  return {
    name: label,
    subject: channel === "email" ? audience === "admin" ? label : subject : null,
    body: audience === "admin" ? label + ". Open the dashboard and find reference {{booking_reference}}." : greeting + body,
    enabled: channel === "email" && (audience === "customer" || adminEmailEvents.includes(event)),
    provider_template: null, provider_variables: [],
  };
}

export function isPlainTemplate(value: string) {
  return [...value.matchAll(token)].every(match => allowed.has(match[1])) && !/[{}]/.test(value.replace(token,""));
}

export function interpolate(value: string, variables: TemplateValues) {
  if (!isPlainTemplate(value)) return null;
  let missing = false;
  const text = value.replace(token, (_match, name: TemplateVariable) => {
    const item = variables[name]?.trim();
    if (!item) missing = true;
    return item ?? "";
  });
  return missing ? null : text;
}

function escapeHtml(value: string) {
  const chars: Record<string,string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
  return value.replace(/[&<>"']/g, char=>chars[char]);
}

export function renderEmail(subjectTemplate: string, bodyTemplate: string, values: TemplateValues, logo?: string) {
  const subject = interpolate(subjectTemplate,values)?.replace(/[\r\n]+/g," ").slice(0,180);
  const body = interpolate(bodyTemplate,values);
  if (!subject || !body || !values.business_name) return null;
  const contact = [values.business_phone,values.business_email].filter(Boolean).join(" · ");
  const text = body + "\n\n" + values.business_name + (contact ? "\n" + contact : "");
  const logoUrl = logo?.startsWith("https://") ? logo : undefined;
  const html = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>'
    + '<body style="margin:0;background:#FFF8F3;color:#292323;font-family:Arial,sans-serif"><main style="max-width:580px;margin:0 auto;padding:24px">'
    + '<div style="border:1px solid #C6A15B;background:#fff;border-radius:12px;overflow:hidden">'
    + '<header style="padding:24px;background:#E8C4C4;font:24px Georgia,serif">'
    + (logoUrl ? '<img src="' + escapeHtml(logoUrl) + '" width="88" alt="" style="display:block;margin-bottom:12px;max-width:100%">' : "")
    + escapeHtml(values.business_name) + '</header><section style="padding:24px;line-height:1.6"><h1 style="font:26px Georgia,serif;margin:0 0 16px">'
    + escapeHtml(subject) + '</h1><div>' + escapeHtml(body).replace(/\r?\n/g,"<br>") + '</div>'
    + (contact ? '<p style="margin:24px 0 0;font-size:14px">' + escapeHtml(contact) + '</p>' : "")
    + '</section></div></main></body></html>';
  return { subject, text, html };
}

export function whatsappParameters(names: readonly string[], values: TemplateValues) {
  if (names.length>20 || names.some(name=>!allowed.has(name))) return null;
  const parameters = names.map(name => values[name as TemplateVariable]?.trim().replace(/\s+/g," ").slice(0,900));
  return parameters.every(Boolean) ? parameters.map(text => ({ type:"text" as const, text: text! })) : null;
}
