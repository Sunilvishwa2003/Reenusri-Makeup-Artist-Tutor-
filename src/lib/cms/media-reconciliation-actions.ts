"use server";

import { z } from "zod";
import type { CmsFormResult } from "./actions";
import { requireCmsAdmin } from "./admin";
import { revalidateCms } from "./revalidate";

export type ReconciliationCandidate = {
  key: string;
  kind: "expired_upload" | "stale_deletion" | "provider_missing";
  action: "clean_upload" | "retry_deletion" | "manual_review";
  path: string;
  provider: "gridfs" | "cloudinary";
  safe: boolean;
  references: number;
  reason: string;
  status: string;
  operation_at: string | null;
  upload_id: string | null;
};

export type ReconciliationFormResult = CmsFormResult & { candidates?: ReconciliationCandidate[]; scannedAt?: string; graceHours?: number; outcomes?: { key: string; outcome: string; message: string }[] };

const hours = z.coerce.number().int().min(1).max(24 * 14);
const key = z.string().regex(/^(?:upload:[a-f0-9-]{36}|asset:[a-f0-9-]{36}\/[a-f0-9-]{36}(?:-preview)?\.(?:jpg|png|webp|avif|mp4|webm))$/i);

function response(value: unknown, fallback: ReconciliationFormResult) {
  const parsed = z.object({ scanned_at: z.string(), grace_hours: z.number().int(), candidates: z.array(z.object({
    key, kind: z.enum(["expired_upload", "stale_deletion", "provider_missing"]), action: z.enum(["clean_upload", "retry_deletion", "manual_review"]),
    path: z.string(), provider: z.enum(["gridfs", "cloudinary"]), safe: z.boolean(), references: z.number().int(), reason: z.string(),
    status: z.string(), operation_at: z.string().nullable(), upload_id: z.string().nullable(),
  })) }).safeParse(value);
  return parsed.success ? { candidates: parsed.data.candidates, scannedAt: parsed.data.scanned_at, graceHours: parsed.data.grace_hours } : fallback;
}

export async function scanCmsMediaReconciliation(_state: ReconciliationFormResult, form: FormData): Promise<ReconciliationFormResult> {
  const p_grace_hours = hours.safeParse(form.get("grace_hours") ?? 24);
  if (!p_grace_hours.success) return { error: "Choose a grace period between 1 hour and 14 days." };
  const { db } = await requireCmsAdmin();
  const result = await db.rpc("cms_media_reconciliation_scan", { p_grace_hours: p_grace_hours.data });
  if (result.error) return { error: "The reconciliation scan could not be completed. Try again." };
  return response(result.data, { error: "The reconciliation scan returned an invalid result." });
}

export async function cleanCmsMediaReconciliation(_state: ReconciliationFormResult, form: FormData): Promise<ReconciliationFormResult> {
  const p_grace_hours = hours.safeParse(form.get("grace_hours") ?? 24);
  const p_candidates = z.array(key).min(1).max(20).safeParse(form.getAll("candidates"));
  if (!p_grace_hours.success || !p_candidates.success) return { error: "Choose up to 20 eligible cleanup items." };
  if (form.get("confirm") !== "on") return { error: "Confirm the safe cleanup before continuing." };
  const { db } = await requireCmsAdmin();
  const result = await db.rpc("cms_media_reconciliation_cleanup", { p_grace_hours: p_grace_hours.data, p_candidates: [...new Set(p_candidates.data)] });
  revalidateCms();
  if (result.error) return { error: result.error.code === "23503" ? "The selection changed or is no longer safe. Run the scan again." : "Cleanup could not be verified. Run another scan before retrying." };
  const values = z.object({ results: z.array(z.object({ key, outcome: z.string(), message: z.string() })) }).safeParse(result.data);
  if (!values.success) return { error: "Cleanup finished but its results could not be verified. Run another scan." };
  const cleaned = values.success ? values.data.results.filter(item => item.outcome === "cleaned").length : 0;
  const failed = values.success ? values.data.results.length - cleaned : 0;
  return { message: failed ? `${cleaned} cleanup item(s) completed; ${failed} item(s) need review.` : `${cleaned} safe cleanup item(s) completed.`, outcomes: values.data.results };
}
