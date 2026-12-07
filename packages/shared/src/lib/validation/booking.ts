import { z } from "zod";
import "./browser-policy";
import { bookingStatuses, offlineSources } from "@reenusri/shared/types/booking";

export const defaultBookingTimezone = "Asia/Kolkata";
export const bookingSlug = z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const optionalText = (max: number) => z.string().trim().max(max).transform(value => value || null);
export const optionalId = z.union([z.uuid(), z.literal("")]).transform(value => value || null);
export const optionalDate = z.union([z.iso.date(), z.literal("")]).transform(value => value || null);
export const localDateTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/)
  .refine(value => z.iso.date().safeParse(value.slice(0, 10)).success && z.iso.time().safeParse(value.slice(11)).success);
export const optionalLocalTime = z.union([localDateTime, z.literal("")]).transform(value => value || null);
export const contactName = z.string().trim().min(1, "Enter your full name.").max(100).regex(/^[^\p{Cc}]*$/u);
export const contactPhone = z.string().trim().max(30).transform(value => value.replace(/[\s()-]/g, ""))
  .pipe(z.string().regex(/^\+?[1-9]\d{7,14}$/, "Enter a valid mobile number."));
export const contactEmail = z.union([z.email().max(254), z.literal("")]).transform(value => value || null);
export const consentValue = z.string().transform(value => value === "on");
export const bookingStatusSchema = z.enum(Object.keys(bookingStatuses) as (keyof typeof bookingStatuses)[]);
export const offlineSource = z.enum(Object.keys(offlineSources) as (keyof typeof offlineSources)[]);

export function formStrings(form: FormData, names: readonly string[]) {
  return Object.fromEntries(names.map(name => [name, form.get(name) ?? ""]));
}

export const bookingServiceStep = z.object({
  service_ids: z.array(z.uuid()).min(1, "Select at least one service.").max(12, "Choose up to 12 services.").transform(ids => [...new Set(ids)].sort()),
  preferred_artist_id: optionalId,
});
export const bookingEventStep = z.object({
  event_type: z.string().trim().min(1, "Select an event type.").max(80),
  event_date: z.iso.date(),
  preferred_start_time: z.union([z.iso.time(), z.literal("")]).transform(value => value || null),
  event_location: z.string().trim().min(1, "Enter the city or area.").max(160),
  venue_address: optionalText(500),
  number_of_people: z.string().regex(/^\d{1,3}$/, "Enter a number from 1 to 100.").transform(Number).pipe(z.number().int().min(1).max(100)),
});
export const bookingCustomerStep = z.object({
  customer_name: contactName, customer_phone: contactPhone, customer_email: contactEmail,
  customer_requirements: optionalText(3000), consent: consentValue,
});
export const bookingInput = z.object({ ...bookingServiceStep.shape, ...bookingEventStep.shape, ...bookingCustomerStep.shape });
export type BookingInput = z.output<typeof bookingInput>;

export function readBookingForm(form: FormData) {
  return {
    ...formStrings(form, [...Object.keys(bookingEventStep.shape), ...Object.keys(bookingCustomerStep.shape), "preferred_artist_id"]),
    service_ids: form.getAll("service_ids"),
  };
}

export const enquiryInput = z.object({
  customer_name: contactName, customer_phone: contactPhone, customer_email: contactEmail,
  enquiry_type: z.enum(["general","service","bridal","other"]), service_id: optionalId, subject: optionalText(160),
  message: z.string().trim().min(1, "Enter your message.").max(2000), consent: consentValue.refine(Boolean, "Confirm that we may use your details to respond."),
});

export const bookingUpdate = z.object({
  status: bookingStatusSchema, assigned_artist_id: optionalId, event_date: optionalDate,
  start_local: optionalLocalTime, end_local: optionalLocalTime,
  final_amount_inr: z.string().refine(value => !value || /^\d{1,12}(\.\d{1,2})?$/.test(value), "Enter an amount in rupees.").transform(value => value ? Number(value) : null),
  admin_notes: optionalText(4000), reason: optionalText(500),
}).refine(value => Boolean(value.start_local) === Boolean(value.end_local), { path: ["end_local"], message: "Enter both appointment times." });

export const availabilityHours = z.object({
  artist_id: z.uuid(), day_of_week: z.enum(["0","1","2","3","4","5","6"]).transform(Number),
  working_start: z.iso.time(), working_end: z.iso.time(), is_available: consentValue,
  effective_from: optionalDate, effective_until: optionalDate,
}).refine(value => value.working_start < value.working_end, { path: ["working_end"], message: "End time must be after start time." })
  .refine(value => !value.effective_from || !value.effective_until || value.effective_until >= value.effective_from, { path: ["effective_until"], message: "End date must be on or after start date." });
export const availabilityBlock = z.object({
  artist_id: z.uuid(), start_local: localDateTime, end_local: localDateTime, reason: optionalText(500),
}).refine(value => value.end_local > value.start_local, { path: ["end_local"], message: "End time must be after start time." });

export const bookingSettingsInput = z.object({
  timezone: z.string().trim().max(80).refine(timezone => {
    try { new Intl.DateTimeFormat("en", { timeZone: timezone }); return true; }
    catch { return false; }
  }, "Enter an IANA timezone such as Asia/Kolkata."),
  event_types: z.string().transform(value => value.split(/\r?\n/).map(item => item.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(80).regex(/^[^\p{Cc}]*$/u)).min(1).max(20).refine(items => new Set(items.map(item => item.toLowerCase())).size === items.length, "Use distinct event types.")),
  map_url: optionalText(1500).refine(value => !value || isApprovedMapUrl(value), "Enter a Google Maps or OpenStreetMap embed URL."),
  retention_days: z.string().refine(value => !value || /^\d{1,4}$/.test(value) && Number(value) >= 1 && Number(value) <= 3650)
    .transform(value => value ? Number(value) : null),
  privacy_notice: optionalText(2000),
});

export function isApprovedMapUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port && Boolean(url.search)
      && (url.hostname === "www.google.com" && url.pathname === "/maps/embed"
        || url.hostname === "www.openstreetmap.org" && url.pathname === "/export/embed.html");
  } catch { return false; }
}
