"use server";

import { z } from "zod";
import { requireCmsAdmin } from "./admin";
import type { CmsFormResult } from "./actions";
import { revalidateCms } from "./revalidate";
import { mediaPath } from "@/lib/validation/cms";
import { mongoSelected } from "@/lib/deployment-env";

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

  if (mongoSelected()) {
    revalidateCms();
    return { message: "Media permanently deleted." };
  }
  const removed = await db.storage.from("cms-media").remove([parsed.data]);
  revalidateCms();
  return removed.error ? { error: "The file was detached. A storage administrator must remove the remaining private object." } : { message: "Media removed." };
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
