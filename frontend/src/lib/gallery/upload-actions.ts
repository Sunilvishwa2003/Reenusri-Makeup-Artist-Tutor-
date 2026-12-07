"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { readMediaBudget, mediaExtensions } from "@reenusri/shared/lib/cms/media-policy";
import type { CmsFormResult } from "@/lib/cms/actions";
import { revalidateCms } from "@/lib/cms/revalidate";
import { uuid } from "@reenusri/shared/lib/validation/cms";
import { getGalleryUploadLimits } from "./upload-limits";
import { prepareGalleryMedia } from "./prepare-media";
import type { Rows } from "@reenusri/shared/types/database";

const incomingBucket = "cms-media-incoming";
const assetBucket = "cms-media";

type AdminDb = Awaited<ReturnType<typeof requireCmsAdmin>>["db"];
type Job = Rows["media_uploads"];
type FinishResult = { ok: true } | { ok: false; error: string; retrySame?: boolean };
export type MediaUploadTarget = { id: string; url: string; fields?: Record<string, string> };

const descriptor = z.object({
  name: z.string().min(1).max(255),
  mime: z.string().max(24),
  size: z.number().int().positive(),
  alt: z.string().trim().max(240),
  gallery: z.boolean(),
  hasPermission: z.literal(true),
});

export async function beginGalleryUpload(input: unknown): Promise<MediaUploadTarget | { error: string }> {
  const { db, user } = await requireCmsAdmin();
  const parsed = descriptor.safeParse(input);
  if (!parsed.success) return { error: "Confirm permission to use the selected media and keep the description within 240 characters." };
  const { name, mime, size, alt, gallery } = parsed.data;
  const budget = readMediaBudget(mime, getGalleryUploadLimits());
  if (!budget || size > budget) return { error: "The file type or size exceeds the configured upload limits." };

  const id = randomUUID();
  const title = name.replace(/\.[^.]*$/, "").replace(/\p{Cc}/gu, "").trim().slice(0, 160) || "Untitled media";
  const job = await db.rpc("cms_begin_media_upload", { p_id: id, p_title: title, p_alt: alt, p_mime: mime, p_size: size, p_gallery: gallery });
  if (job.error) return { error: job.error.code === "55000" ? "Uploads are disabled by the media storage configuration. Contact the administrator." : "The upload could not be started. Try again." };
  if (job.data?.provider === "cloudinary") return { id, url: job.data.uploadUrl, fields: job.data.fields };
  const path = `${user.id}/${id}.${mediaExtensions[mime as keyof typeof mediaExtensions]}`;
  const signed = await db.storage.from(incomingBucket).createSignedUploadUrl(path, { upsert: false });
  if (signed.error) {
    await db.rpc("cms_cancel_media_upload", { p_id: id });
    return { error: "Storage is unavailable. Try again." };
  }
  return { id, url: signed.data.signedUrl };
}

async function removeObjects(db: AdminDb, job: Job, includeOutput: boolean) {
  try {
    const [incoming, output] = await Promise.all([
      db.storage.from(incomingBucket).remove([job.source_path]),
      includeOutput ? db.storage.from(assetBucket).remove([job.output_path, ...(job.preview_path ? [job.preview_path] : [])]) : null,
    ]);
    return !incoming.error && !output?.error;
  } catch {
    return false;
  }
}

async function cancelClaim(db: AdminDb, job: Job, claim: string, error: string): Promise<FinishResult> {
  const result = await db.rpc("cms_cancel_media_upload", { p_id: job.id, p_claim: claim });
  if (result.data) {
    await removeObjects(db, job, true);
    return { ok: false, error };
  }
  const current = await db.from("media_uploads").select("state").eq("id", job.id).maybeSingle();
  if (current.data?.state === "complete") {
    revalidateCms();
    return { ok: true };
  }
  return { ok: false, error: "The upload result could not be confirmed. Retry to check it.", retrySame: true };
}

export async function finishGalleryUpload(value: string): Promise<FinishResult> {
  const { db } = await requireCmsAdmin();
  const id = uuid.safeParse(value);
  if (!id.success) return { ok: false, error: "The upload is unavailable." };
  const { data: job, error } = await db.from("media_uploads").select("*").eq("id", id.data).maybeSingle();
  if (error) return { ok: false, error: "The upload could not be checked. Try again.", retrySame: true };
  if (!job) return { ok: false, error: "The upload is unavailable." };
  if (job.state === "complete") {
    revalidateCms();
    return { ok: true };
  }
  const claim = randomUUID();
  const lock = await db.rpc("cms_claim_media_upload", { p_id: id.data, p_claim: claim });
  if (!lock.data) {
    return { ok: false, error: "The upload could not be checked yet. Try again.",
      retrySame: Boolean(lock.error || (job.state === "working" && Date.parse(job.expires_at) > Date.now())) };
  }

  try {
    if (job.provider === "cloudinary") {
      // The backend fetches and validates Cloudinary metadata independently;
      // these legacy dimensions are not used for Cloudinary assets.
      const result = await db.rpc("cms_finish_media_upload", {
        p_id: id.data, p_claim: claim, p_size: job.size_bytes, p_width: 1, p_height: 1,
      });
      if (result.error?.code === "55000") return { ok: false, error: "Cloudinary uploads are disabled. This upload is retained for administrator review.", retrySame: true };
      if (result.error) return cancelClaim(db, job, claim, "Cloudinary could not verify or save this upload.");
      revalidateCms();
      return { ok: true };
    }
    const incoming = db.storage.from(incomingBucket);
    const info = await incoming.info(job.source_path);
    const limits = getGalleryUploadLimits();
    const budget = readMediaBudget(job.mime_type, limits);
    if (info.error || !budget || job.size_bytes > budget || (info.data.size !== undefined && info.data.size !== job.size_bytes)
      || (info.data.contentType && info.data.contentType !== job.mime_type)) {
      return cancelClaim(db, job, claim, "Storage could not verify the uploaded file or it exceeded the size limit.");
    }
    const source = await incoming.download(job.source_path);
    if (source.error || source.data.size !== job.size_bytes) {
      return cancelClaim(db, job, claim, "The uploaded file does not match its stated type or size.");
    }
    const file = new File([source.data], job.title, { type: job.mime_type });
    const asset = await prepareGalleryMedia(file, limits, Boolean(job.preview_path)).catch(() => null);
    if (!asset) return cancelClaim(db, job, claim, "The file is damaged or unsupported. Choose a still image or a valid MP4 or WebM video.");

    const destination = db.storage.from(assetBucket);
    const preview = "preview" in asset ? asset.preview : undefined;
    // Clear any unregistered copies from a previous expired attempt with the same ID.
    const paths = [job.output_path, ...(job.preview_path ? [job.preview_path] : [])];
    if (job.state === "working") {
      const discarded = await destination.remove(paths);
      if (discarded.error) return cancelClaim(db, job, claim, "The previous upload could not be cleared. Try again.");
    }
    const stored = await destination.upload(job.output_path, asset.file, { contentType: asset.file.type, upsert: false, cacheControl: "0" });
    const poster = !stored.error && preview && job.preview_path
      ? await destination.upload(job.preview_path, preview.file, { contentType: preview.file.type, upsert: false, cacheControl: "0" }) : null;
    if (stored.error || poster?.error) return cancelClaim(db, job, claim, "Storage could not save the validated file. Try again.");

    const registered = await db.rpc("cms_finish_media_upload", {
      p_id: id.data, p_claim: claim, p_size: asset.file.size, p_width: asset.width, p_height: asset.height,
      p_preview_size: preview?.file.size, p_preview_width: preview?.width, p_preview_height: preview?.height,
    });
    if (registered.error) return cancelClaim(db, job, claim, "The file could not be registered. Try again.");
    await removeObjects(db, job, false);
    revalidateCms();
    return { ok: true };
  } catch {
    return cancelClaim(db, job, claim, "The upload was interrupted. Try again.");
  }
}

export async function cancelGalleryUpload(value: string) {
  const { db } = await requireCmsAdmin();
  const id = uuid.safeParse(value);
  if (!id.success) return;
  const result = await db.rpc("cms_cancel_media_upload", { p_id: id.data });
  if (!result.data) return;
  const { data: job } = await db.from("media_uploads").select("*").eq("id", id.data).maybeSingle();
  if (job) await removeObjects(db, job, true);
}

export async function cleanExpiredGalleryUploads(): Promise<CmsFormResult> {
  const { db } = await requireCmsAdmin();
  const { data, error } = await db.from("media_uploads").select("*").is("cleaned_at", null)
    .lte("expires_at", new Date().toISOString()).order("expires_at").limit(20);
  if (error) return { error: "Expired uploads could not be checked." };
  let count = 0;
  for (const job of data) {
    if (job.state === "working" || job.state === "queued") {
      const cancelled = await db.rpc("cms_cancel_media_upload", { p_id: job.id });
      if (!cancelled.data) continue;
    }
    if (await removeObjects(db, job, job.state !== "complete")) {
      const cleaned = await db.rpc("cms_mark_media_upload_clean", { p_id: job.id });
      if (cleaned.data) count++;
    }
  }
  return count === data.length ? { message: count ? `Cleared ${count} expired upload(s).` : "No expired uploads to clear." } :
    { error: `Cleared ${count} of ${data.length} expired upload(s). Retry to clear the remaining files.` };
}
