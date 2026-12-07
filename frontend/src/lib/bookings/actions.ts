"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCmsAdmin } from "@/lib/cms/admin";
import { createCmsPublicClient } from "@/lib/cms/client";
import { readCommunicationPreferences } from "@/lib/notifications/consent";
import {
  availabilityBlock, availabilityHours, bookingInput, bookingSettingsInput, bookingUpdate,
  enquiryInput, formStrings, offlineSource, readBookingForm,
} from "@reenusri/shared/lib/validation/booking";

export interface RequestResult { error?: string; fields?: Record<string, string>; reference?: string; saved?: boolean }
export type OfflineContext = { enquiry?: { id: string; version: string } };

function validationError(error: z.ZodError): RequestResult {
  return { error: "Review the highlighted fields.", fields: Object.fromEntries(error.issues.map(issue => [
    String(issue.path[0]), issue.message.startsWith("Invalid") || issue.message.startsWith("Too ") ? "Enter a valid value." : issue.message,
  ])) };
}

const safeMessages = new Set([
  "Choose an available event type and a future event date.", "A selected service is unavailable.",
  "The selected artist does not offer every selected service.", "Assign an artist and a valid future appointment time.",
  "The assigned artist must offer every selected service.", "The appointment is shorter than the saved service durations.",
  "The appointment is outside the artist working hours.", "The artist has a blocked period at that time.",
  "The appointment end must be after its start.", "Request a reschedule before moving a confirmed appointment.",
  "This booking status change is not allowed.", "Closed appointments are locked.", "The appointment has not ended.",
  "Enter a reason for changing the booking status.", "Choose valid working hours and effective dates.",
  "Choose a valid blocked time range.", "Select an active artist.", "Choose a valid local time.",
  "Resolve confirmed appointments before blocking this time.",
]);

function databaseError(error: { code?: string; message?: string } | null): RequestResult {
  if (error?.code === "P0429") return { error: "Please wait before sending another request." };
  if (error?.code === "40001") return { error: "The record changed. Reload it before saving again." };
  if (error?.code === "42501") return { error: "Administrator access is required. Sign in and try again." };
  if (error?.message && safeMessages.has(error.message)) return { error: error.message };
  if (error?.code === "23P01") return { error: "The artist already has a confirmed appointment at that time." };
  return { error: "The request could not be saved. Check your connection and try again." };
}

export async function submitBooking(offline: OfflineContext | null, _previous: RequestResult, form: FormData): Promise<RequestResult> {
  const key = z.uuid().safeParse(form.get("request_key"));
  if (!key.success || form.get("website")) return { error: "Refresh the form and try again." };
  const result = bookingInput.safeParse(readBookingForm(form));
  if (!result.success) return validationError(result.error);
  if (!offline) {
    if (!result.data.consent) return { error: "Confirm that we may use your details for this request.", fields: { consent: "Consent is required." } };
    const db = createCmsPublicClient();
    if (!db) return { error: "Booking requests are temporarily unavailable." };
    const { data, error } = await db.rpc("submit_notification_intake", {
      p_kind:"booking",p_request:key.data,p_values:result.data,p_preferences:readCommunicationPreferences(form),
    });
    return !error && data ? { reference: data } : databaseError(error);
  }

  const admin = await getCmsAdmin();
  if (!admin) return databaseError({ code: "42501" });
  const source = offlineSource.safeParse(form.get("booking_source"));
  if (!source.success) return { error: "Choose the source of this offline booking.", fields: { booking_source: "Choose a booking source." } };
  const payload = { p_request: key.data, p_values: result.data, p_source: source.data };
  const response = offline.enquiry
    ? await admin.db.rpc("cms_convert_enquiry", { p_id: offline.enquiry.id, p_expected: offline.enquiry.version, ...payload })
    : await admin.db.rpc("cms_create_booking", payload);
  if (response.error || !response.data) return databaseError(response.error);
  revalidatePath("/admin", "layout");
  redirect("/admin/bookings/" + response.data + "?saved=1");
}

export async function submitEnquiry(_previous: RequestResult, form: FormData): Promise<RequestResult> {
  const key = z.uuid().safeParse(form.get("request_key"));
  if (!key.success || form.get("website")) return { error: "Refresh the form and try again." };
  const parsed = enquiryInput.safeParse(formStrings(form, Object.keys(enquiryInput.shape)));
  if (!parsed.success) return validationError(parsed.error);
  const db = createCmsPublicClient();
  if (!db) return { error: "Enquiries are temporarily unavailable." };
  const { data, error } = await db.rpc("submit_notification_intake", {
    p_kind:"enquiry",p_request:key.data,p_values:parsed.data,p_preferences:readCommunicationPreferences(form),
  });
  return !error && data ? { reference: data } : databaseError(error);
}

export async function saveBooking(id: string, version: string, currentStatus: string, _previous: RequestResult, form: FormData): Promise<RequestResult> {
  const admin = await getCmsAdmin();
  if (!admin) return databaseError({ code: "42501" });
  const fields = ["status", "assigned_artist_id", "event_date", "start_local", "end_local", "final_amount_inr", "admin_notes", "reason"];
  const parsed = bookingUpdate.safeParse(formStrings(form, fields));
  if (!parsed.success) return validationError(parsed.error);
  if (parsed.data.status !== currentStatus && form.get("approve_change") !== "on") return { error: "Confirm the status change before saving." };
  const { error } = await admin.db.rpc("cms_update_booking", { p_id: id, p_expected: version, p_values: parsed.data });
  if (error) return databaseError(error);
  revalidatePath("/admin", "layout");
  redirect("/admin/bookings/" + id + "?saved=1");
}

export async function saveBookingSettings(version: string, _previous: RequestResult, form: FormData): Promise<RequestResult> {
  const admin = await getCmsAdmin();
  if (!admin) return databaseError({ code: "42501" });
  const parsed = bookingSettingsInput.safeParse(formStrings(form, Object.keys(bookingSettingsInput.shape)));
  if (!parsed.success) return validationError(parsed.error);
  const { error } = await admin.db.rpc("cms_booking_settings", { p_expected: version, p_values: parsed.data });
  if (error) return databaseError(error);
  revalidatePath("/booking");
  revalidatePath("/contact");
  redirect("/admin/availability?saved=1");
}

export async function saveAvailability(kind: "hours" | "block", id: string | undefined, version: string | undefined,
  _previous: RequestResult, form: FormData): Promise<RequestResult> {
  const admin = await getCmsAdmin();
  if (!admin) return databaseError({ code: "42501" });
  const remove = form.get("remove") === "yes";
  if (remove && (!id || form.get("approve_remove") !== "on")) return { error: "Confirm removal before continuing." };
  const fields = kind === "hours" ? availabilityHours : availabilityBlock;
  const parsed = fields.safeParse(formStrings(form, Object.keys(fields instanceof z.ZodObject ? fields.shape : {})));
  if (!remove && !parsed.success) return validationError(parsed.error);
  const response = await admin.db.rpc("cms_save_artist_availability", {
    p_kind: kind, p_id: id, p_expected: version, p_values: remove || !parsed.success ? {} : parsed.data, p_remove: remove,
  });
  if (response.error || !response.data) return databaseError(response.error);
  const artist = z.uuid().safeParse(form.get("artist_id"));
  revalidatePath("/admin/calendar");
  redirect("/admin/availability?saved=1" + (artist.success ? "&artist=" + artist.data : ""));
}
