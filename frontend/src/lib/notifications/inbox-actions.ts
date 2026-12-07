"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireCmsAdmin } from "@/lib/cms/admin";

export async function markNotificationRead(form: FormData) {
  const { db } = await requireCmsAdmin();
  const raw = form.get("id");
  const id = raw === null ? undefined : z.uuid().safeParse(raw).data;
  if (raw !== null && !id) return;
  const { error } = await db.rpc("cms_notification_read", { p_id: id });
  if (error) throw new Error("The notification could not be updated.");
  revalidatePath("/admin", "layout");
}

export async function revokeNotificationConsent(kind: "booking" | "enquiry", id: string, form: FormData) {
  const { db } = await requireCmsAdmin();
  if (form.get("confirm") !== "on" || !z.uuid().safeParse(id).success) return;
  const { error } = await db.rpc("cms_revoke_notification_consent", { p_kind: kind, p_id: id });
  if (error) throw new Error("The communication preference could not be updated.");
  revalidatePath("/admin", "layout");
}
