import "server-only";
import { cache } from "react";
import { getCmsAdmin } from "@/lib/cms/admin";
import type { AdminNotification } from "@reenusri/shared/types/notification";

export interface InboxSummary { unread: number; items: AdminNotification[] }

export const getInboxSummary = cache(async (): Promise<InboxSummary | null> => {
  const admin = await getCmsAdmin();
  if (!admin) return null;
  const db = admin.db;
  const [count, recent] = await Promise.all([
    db.from("notifications").select("id", { head: true, count: "exact" }).is("read_at", null),
    db.from("notifications").select("*").order("created_at", { ascending: false }).order("id").limit(5),
  ]);
  return { unread: count.count ?? 0, items: recent.data ?? [] };
});
