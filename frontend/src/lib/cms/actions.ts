"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCmsAdmin } from "./admin";
import { getCmsModule, getModuleFields, type CmsRecord } from "@reenusri/shared/lib/cms/modules";
import { cmsRecordId, readCmsField, uuid } from "@reenusri/shared/lib/validation/cms";
import { revalidateCms } from "./revalidate";
import type { Json } from "@reenusri/shared/types/database";

export interface CmsFormResult {
  error?: string;
  message?: string;
  fields?: Record<string, string>;
}

function databaseError(error: { code?: string; message?: string }) {
  switch (error.code) {
    case "23505": return "That URL slug or record already exists. Choose a unique value.";
    case "23001":
    case "23503": return "This record references an unavailable item or is still in use.";
    case "23514": return ["Confirm the catalogue title before publishing.", "Enter the confirmed full display title.",
      "Reassign or archive records using this category first.", "Select a category of the correct type.",
      "Assign the selected primary instructor first.", "A saved batch cannot be moved to another course.",
      "Capacity cannot be lower than confirmed admissions.", "Release the confirmed seat before changing its batch.",
      "Publish the course before confirming admissions.", "Select a published batch with open admissions.", "This batch has no seats left.",
      "Choose a thumbnail before publishing a video.", "Choose an image for the thumbnail."].find(message => message === error.message)
      ?? "Some fields are incompatible. Review the record and try again.";
    case "40001": return "Someone changed this record. Reload it before saving again.";
    case "42501": return "Your account does not have permission to make this change.";
    default: return "The change could not be saved. Try again in a moment.";
  }
}

export async function saveCmsRecord(key: string, id: string | null, version: string | null, _state: CmsFormResult, form: FormData): Promise<CmsFormResult> {
  const { db } = await requireCmsAdmin();
  const definition = getCmsModule(key);
  if (!definition || (!id && definition.existingOnly) || (id && !cmsRecordId.safeParse(id).success)) return { error: "This record is unavailable." };

  let record: CmsRecord | undefined;
  if (id && definition.table === "homepage_sections") {
    const { data } = await db.from("homepage_sections").select("*").eq("id", id).maybeSingle();
    if (!data) return { error: "This section is unavailable." };
    record = data;
  } else if (id && definition.table === "enquiries") {
    const { data } = await db.from("enquiries").select("*").eq("id", id).maybeSingle();
    if (!data) return { error: "This enquiry is unavailable." };
    record = data;
  }
  const fields = getModuleFields(definition, record);
  const values: Record<string, Json> = {};
  const errors: Record<string, string> = {};
  for (const field of fields) {
    const parsed = readCmsField(field, form);
    if (parsed.success) values[field.name] = parsed.data;
    else errors[field.name] = `Enter a valid value for ${field.label.toLowerCase()}.`;
  }

  if (values.price_type === "enquire") values.price_inr = null;
  if ((values.price_type === "fixed" || values.price_type === "from") && values.price_inr === null) errors.price_inr = "Enter the approved price.";
  if (definition.table === "courses") {
    values.duration_minutes = null;
    if (Boolean(values.duration_value) !== Boolean(values.duration_unit)) errors.duration_unit = "Enter both a duration and its unit, or leave both blank.";
    if (values._primary_artist_id && (!Array.isArray(values._artist_ids) || !values._artist_ids.includes(values._primary_artist_id))) {
      errors._primary_artist_id = "Assign the selected primary instructor first.";
    }
  }
  if (definition.table === "course_batches" && typeof values.start_date === "string" && typeof values.end_date === "string" && values.end_date < values.start_date) {
    errors.end_date = "The batch end must be on or after its start.";
  }
  if (definition.table === "testimonials" && values.publication_status === "published" && values.is_approved !== true) errors.is_approved = "Confirm the client approved this testimonial.";
  if (definition.table === "gallery" && values.publication_status === "published") {
    if (!values.media_path) errors.media_path = "Select a media file before publishing.";
    if (!values.alt_text) errors.alt_text = "Add a description of the image or video.";
  }
  const imageFields = fields.filter(field => field.kind === "image" && typeof values[field.name] === "string");
  if (imageFields.length) {
    const { data, error } = await db.from("media_assets").select("path, mime_type").in("path", imageFields.map(field => String(values[field.name])));
    if (error) return { error: "The media library could not be checked. Try again." };
    for (const field of imageFields) {
      if (!data.some(asset => asset.path === values[field.name] && asset.mime_type.startsWith("image/"))) errors[field.name] = "Select an image from the media library.";
    }
  }
  const originalTitle = definition.table === "services" ? z.string().trim().max(200).safeParse(form.get("source_title") ?? "") : null;
  if (originalTitle && !originalTitle.success) errors.source_title = "Enter at most 200 characters for the original title.";
  if (Object.keys(errors).length) return { error: "Review the marked fields and try again.", fields: errors };

  if (definition.table === "enquiries" && record?.course_id && id && version) {
    const { error } = await db.rpc("cms_update_course_enquiry", {
      p_id: id, p_expected: version, p_status: String(values.status),
      p_batch: typeof values.batch_id === "string" ? values.batch_id : undefined,
      p_notes: typeof values.admin_notes === "string" ? values.admin_notes : undefined,
    });
    if (error) return { error: databaseError(error) };
    revalidateCms();
    redirect(`/admin/enquiries/${id}/edit?saved=1`);
  }

  const { _artist_ids, _service_ids, _course_ids, ...payload } = values;
  const { data, error } = await db.rpc("cms_save", {
    p_table: definition.table,
    p_values: payload,
    p_id: id ?? undefined,
    p_expected: version ?? undefined,
    p_artist_ids: Array.isArray(_artist_ids) ? _artist_ids.map(String) : undefined,
    p_service_ids: Array.isArray(_service_ids) ? _service_ids.map(String) : undefined,
    p_course_ids: Array.isArray(_course_ids) ? _course_ids.map(String) : undefined,
    p_confirm_title: definition.table === "services" && form.get("confirm_title") === "on",
    p_source_title: originalTitle?.success ? originalTitle.data || undefined : undefined,
  });
  if (error || !data) return { error: databaseError(error ?? {}) };

  await revalidateCms();
  redirect(`/admin/${key}/${data}/edit?saved=1`);
}

export async function transitionCmsRecord(key: string, id: string, version: string, action: "archive" | "restore" | "delete", _state: CmsFormResult, form: FormData): Promise<CmsFormResult> {
  const { db } = await requireCmsAdmin();
  const definition = getCmsModule(key);
  if (!definition?.publishable || definition.existingOnly || definition.canArchive === false || !uuid.safeParse(id).success) return { error: "This record cannot be changed here." };
  if (action === "delete" && form.get("confirm") !== "on") return { error: "Confirm permanent deletion first." };
  const { error } = await db.rpc("cms_transition", { p_table: definition.table, p_id: id, p_expected: version, p_action: action });
  if (error) return { error: databaseError(error) };

  await revalidateCms();
  redirect(action === "delete" ? `/admin/${key}?deleted=1` : `/admin/${key}/${id}/edit?saved=1`);
}

export async function updateAdminProfile(_state: CmsFormResult, form: FormData): Promise<CmsFormResult> {
  const { db } = await requireCmsAdmin();
  const name = z.string().trim().min(1).max(100).safeParse(form.get("display_name"));
  if (!name.success) return { error: "Enter a display name of up to 100 characters." };
  const { error } = await db.rpc("cms_update_profile", { p_display_name: name.data });
  if (error) return { error: databaseError(error) };
  revalidatePath("/admin", "layout");
  return { message: "Profile saved." };
}
