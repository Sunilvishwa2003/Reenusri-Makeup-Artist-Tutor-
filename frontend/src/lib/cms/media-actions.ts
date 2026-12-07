"use server";

import { z } from "zod";
import { requireCmsAdmin } from "./admin";
import type { CmsFormResult } from "./actions";
import { revalidateCms } from "./revalidate";
import { mediaPath } from "@reenusri/shared/lib/validation/cms";

export async function removeCmsMedia(_state: CmsFormResult, form: FormData): Promise<CmsFormResult> {
  const { db } = await requireCmsAdmin();
  const parsed = mediaPath.safeParse(form.get("path"));
  if (!parsed.success) return { error: "Select a media file." };
  if (form.get("confirm") !== "on") return { error: "Confirm that you want to permanently remove the media." };

  const { error } = await db.rpc("cms_remove_media", { p_path: parsed.data });
  if (error) {
    revalidateCms();
    if (["23001", "23503"].includes(error.code)) return { error: "This file is still assigned to content or is unavailable. Detach it from all records first." };
    if (error.code === "58000") return { error: "Storage could not confirm deletion. The file is marked for retry; check the library and try again." };
    if (error.code === "40001") return { error: "Deletion is already in progress. Refresh the library before retrying." };
    return { error: "The media could not be removed. Refresh the library and try again." };
  }

  revalidateCms();
  return { message: "Media permanently deleted." };
}

/** Delete selected assets one at a time so every item retains the existing
 * transaction, reference-protection, and provider-confirmation safeguards. */
export async function removeCmsMediaBulk(_state: CmsFormResult, form: FormData): Promise<CmsFormResult> {
  const { db } = await requireCmsAdmin();
  const values = form.getAll("paths");
  const parsed = z.array(mediaPath).min(1).max(10).transform(paths => [...new Set(paths)]).safeParse(values);
  if (!parsed.success) return { error: "Choose between one and ten valid media files." };
  if (form.get("confirm") !== "on") return { error: "Confirm that you want to permanently remove the selected media." };

  let removed = 0;
  const blocked: string[] = [];
  for (const path of parsed.data) {
    const result = await db.rpc("cms_remove_media", { p_path: path });
    if (result.error) blocked.push(path);
    else removed++;
  }
  revalidateCms();
  if (blocked.length) return { error: `${removed} removed; ${blocked.length} could not be removed because it is referenced, pending, or storage could not confirm deletion.` };
  return { message: `${removed} media file${removed === 1 ? "" : "s"} permanently deleted.` };
}

export async function updateCmsMedia(_state: CmsFormResult, form: FormData): Promise<CmsFormResult> {
  const { db } = await requireCmsAdmin();
  const path = mediaPath.safeParse(form.get("path"));
  const title = z.string().trim().min(1).max(160).safeParse(form.get("title"));
  const alt = z.string().trim().max(240).safeParse(form.get("alt_text"));
  if (!path.success || !title.success || !alt.success) return { error: "Enter a title of up to 160 characters and alternative text of up to 240 characters." };
  const { error } = await db.rpc("cms_update_media", { p_path: path.data, p_title: title.data, p_alt: alt.data });
  if (error) return { error: "The media details could not be saved." };
  revalidateCms();
  return { message: "Media details saved." };
}
