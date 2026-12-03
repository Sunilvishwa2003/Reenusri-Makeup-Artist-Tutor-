import { GridFSBucket, type Db, type MongoClient } from "mongodb";
import { z } from "zod";
import { deleteCloudinaryAsset, getCloudinaryAssetStatus } from "./cloudinary";
import { audit, CmsError, timestamp, writeAtomically } from "./database";
import { deleteMediaSafely } from "./media-lifecycle";
import { mediaPathPattern, mediaReferences } from "./queries";

const candidateKey = z.string().regex(/^(?:upload|asset):[a-f0-9-]{36}(?:\/[a-f0-9-]{36}(?:-preview)?\.(?:jpg|png|webp|avif|mp4|webm))?$/i);
const scanInput = z.object({ p_grace_hours: z.number().int().min(1).max(24 * 14).optional() });
const cleanupInput = scanInput.extend({ p_candidates: z.array(candidateKey).min(1).max(20) });
const leaseMs = 5 * 60_000;

export type MediaReconciliationCandidate = {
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

export type MediaReconciliationReport = { scanned_at: string; grace_hours: number; candidates: MediaReconciliationCandidate[] };

function cutoff(graceHours: number) { return new Date(Date.now() - graceHours * 60 * 60_000).toISOString(); }

function validUploadOwnership(job: Record<string, unknown>) {
  const owner = z.uuid().safeParse(job.owner_id);
  const id = z.uuid().safeParse(job.id);
  if (!owner.success || !id.success || ![undefined, null, "gridfs", "cloudinary"].includes(job.provider as string | null | undefined)) return false;
  const sourcePrefix = `${owner.data}/${id.data}.`;
  if (typeof job.source_path !== "string" || !mediaPathPattern.test(job.source_path) || !job.source_path.startsWith(sourcePrefix)
    || typeof job.output_path !== "string" || !mediaPathPattern.test(job.output_path) || !job.output_path.startsWith(sourcePrefix)) return false;
  if (job.preview_path != null && (typeof job.preview_path !== "string" || !mediaPathPattern.test(job.preview_path)
    || !job.preview_path.startsWith(`${owner.data}/`))) return false;
  return true;
}

async function referenceCount(db: Db, path: string) {
  const counts = await Promise.all(mediaReferences.map(([table, field]) => db.collection(table).countDocuments({ [field]: path })));
  return counts.reduce((sum, value) => sum + value, 0);
}

async function assetPathsReferenced(db: Db, paths: readonly (string | null | undefined)[], jobId: string) {
  const valid = paths.filter((path): path is string => typeof path === "string" && mediaPathPattern.test(path));
  if (!valid.length) return 0;
  const assets = await db.collection("media_assets").countDocuments({ path: { $in: valid } }, { limit: 1 });
  if (assets) return assets;
  if (await db.collection("media_uploads").findOne({ id: { $ne: jobId }, cleaned_at: null,
    $or: [{ source_path: { $in: valid } }, { output_path: { $in: valid } }, { preview_path: { $in: valid } }] }, { projection: { _id: 1 } })) return 1;
  const counts = await Promise.all(valid.map(path => referenceCount(db, path)));
  return counts.reduce((sum, value) => sum + value, 0);
}

/** Read-only inspection. It intentionally does not delete unreferenced library
 * assets: an administrator must select permanent deletion through the existing
 * reference-protected flow. */
export async function scanMediaReconciliation(db: Db, input: unknown): Promise<MediaReconciliationReport> {
  const { p_grace_hours = 24 } = scanInput.parse(input);
  const before = cutoff(p_grace_hours);
  const now = timestamp();
  const candidates: MediaReconciliationCandidate[] = [];
  const uploads = await db.collection("media_uploads").find({ cleaned_at: null, expires_at: { $lte: before }, state: { $in: ["queued", "working", "cancelled"] } }).limit(100).toArray();
  for (const job of uploads) {
    if (job.state === "working" && typeof job.lease_until === "string" && job.lease_until > now) continue;
    if (typeof job.cleanup_lease_until === "string" && job.cleanup_lease_until > now) continue;
    const references = await assetPathsReferenced(db, [job.source_path, job.output_path, job.preview_path], String(job.id));
    const owned = validUploadOwnership(job);
    const id = String(job.id);
    if (!z.uuid().safeParse(id).success) continue;
    candidates.push({ key: `upload:${id}`, kind: "expired_upload", action: "clean_upload", path: String(job.output_path),
      provider: job.provider === "cloudinary" ? "cloudinary" : "gridfs", safe: references === 0 && owned, references,
      status: String(job.state), operation_at: typeof job.expires_at === "string" ? job.expires_at : null, upload_id: id,
      reason: !owned ? "Upload ownership or provider identifiers could not be verified; manual review is required."
        : references ? "A media asset, upload, or content reference still exists; no cleanup can run." : "Expired incomplete upload with no registered media reference." });
  }
  const assets = await db.collection("media_assets").find({ lifecycle_status: { $in: ["deletion_pending", "deletion_failed"] } }).limit(100).toArray();
  for (const asset of assets) {
    const requested = typeof asset.deletion_requested_at === "string" ? asset.deletion_requested_at : "";
    if (asset.lifecycle_status === "deletion_pending" && requested > before) continue;
    const path = String(asset.path);
    if (!mediaPathPattern.test(path)) continue;
    const references = await referenceCount(db, path);
    candidates.push({ key: `asset:${path}`, kind: "stale_deletion", action: "retry_deletion", path,
      provider: asset.provider === "cloudinary" ? "cloudinary" : "gridfs", safe: references === 0, references,
      status: String(asset.lifecycle_status), operation_at: requested || null, upload_id: null,
      reason: references ? "The file is still referenced and cannot be deleted." : "A previous deletion attempt did not finish; retry is safe." });
  }
  // A missing Cloudinary object is never auto-deleted from MongoDB. This makes
  // provider mistakes visible without losing the content record or audit trail.
  const cloudAssets = await db.collection("media_assets").find({ provider: "cloudinary", lifecycle_status: { $nin: ["deleted"] } }).limit(50).toArray();
  for (const asset of cloudAssets) {
    if (typeof asset.path !== "string" || !mediaPathPattern.test(asset.path) || !["image", "video"].includes(asset.resource_type)) continue;
    const [owner, file] = asset.path.split("/");
    if (asset.cloudinary_public_id !== `reenusri/${owner}/${file.split(".")[0]}`) continue;
    const found = await getCloudinaryAssetStatus(asset.cloudinary_public_id, asset.resource_type, "authenticated");
    if (found.status !== "missing") continue;
    candidates.push({ key: `asset:${asset.path}`, kind: "provider_missing", action: "manual_review", path: asset.path,
      provider: "cloudinary", safe: false, references: await referenceCount(db, asset.path),
      status: String(asset.lifecycle_status ?? "active"), operation_at: typeof asset.created_at === "string" ? asset.created_at : null, upload_id: null,
      reason: "Cloudinary confirmed that this authenticated provider object is missing. Review before repairing or removing its record." });
  }
  return { scanned_at: now, grace_hours: p_grace_hours, candidates };
}

async function deleteGridfsObjects(db: Db, paths: readonly (string | null | undefined)[]) {
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  for (const path of paths) {
    if (!path || !mediaPathPattern.test(path)) continue;
    for (const prefix of ["cms-media-incoming", "cms-media"]) {
      const file = await bucket.find({ filename: `${prefix}/${path}` }).limit(1).next();
      if (file) await bucket.delete(file._id);
    }
  }
}

async function cleanExpiredUpload(client: MongoClient, db: Db, actor: string, id: string, graceHours: number) {
  const before = cutoff(graceHours);
  const now = timestamp();
  const job = await db.collection("media_uploads").findOneAndUpdate({ id, cleaned_at: null, expires_at: { $lte: before },
    state: { $in: ["queued", "working", "cancelled"] },
    $and: [{ $or: [{ state: { $ne: "working" } }, { lease_until: null }, { lease_until: { $lte: now } }] },
      { $or: [{ cleanup_lease_until: null }, { cleanup_lease_until: { $lte: now } }] }] },
  { $set: { cleanup_state: "running", cleanup_requested_at: now, cleanup_lease_until: new Date(Date.now() + leaseMs).toISOString(), cleanup_error: null }, $inc: { cleanup_attempts: 1 } }, { returnDocument: "after" });
  if (!job) return { key: `upload:${id}`, outcome: "skipped", message: "The upload is no longer eligible for cleanup." };
  const references = await assetPathsReferenced(db, [job.source_path, job.output_path, job.preview_path], id);
  if (references || !validUploadOwnership(job)) {
    await db.collection("media_uploads").updateOne({ id, cleanup_state: "running", cleanup_requested_at: now }, { $set: { cleanup_state: "failed", cleanup_lease_until: null, cleanup_error: "A media asset or content reference appeared during cleanup." } });
    return { key: `upload:${id}`, outcome: "blocked", message: "Ownership or references changed while cleanup was starting." };
  }
  let ok = false;
  try {
    if (job.provider === "cloudinary") {
      const expected = `reenusri/${job.owner_id}/${job.id}`;
      if (job.cloudinary_public_id !== expected || !["image", "video"].includes(job.cloudinary_resource_type)) throw new Error("Unsafe provider identifier.");
      ok = (await deleteCloudinaryAsset(job.cloudinary_public_id, job.cloudinary_resource_type, "authenticated")).ok;
    } else { await deleteGridfsObjects(db, [job.source_path, job.output_path, job.preview_path]); ok = true; }
  } catch { ok = false; }
  await writeAtomically(client, db, async session => {
    const result = await db.collection("media_uploads").updateOne({ id, cleanup_state: "running", cleanup_requested_at: now }, { $set: ok
      ? { state: "cancelled", cleaned_at: timestamp(), cleanup_state: "completed", cleanup_lease_until: null, cleanup_error: null, claim: null, lease_until: null }
      : { cleanup_state: "failed", cleanup_lease_until: null, cleanup_error: "Storage deletion could not be verified." } }, { session });
    if (!result.matchedCount) throw new CmsError("40001", "Cleanup status changed. Scan again before retrying.", 409);
    await audit(db, actor, "media_uploads", ok ? "reconciliation_cleaned" : "reconciliation_cleanup_failed", id, session);
  });
  return { key: `upload:${id}`, outcome: ok ? "cleaned" : "failed", message: ok ? "Expired upload removed." : "Storage removal could not be verified." };
}

export async function cleanMediaReconciliation(client: MongoClient, db: Db, actor: string, input: unknown) {
  const { p_candidates, p_grace_hours = 24 } = cleanupInput.parse(input);
  const report = await scanMediaReconciliation(db, { p_grace_hours });
  const selected = new Set(p_candidates);
  const safe = report.candidates.filter(candidate => selected.has(candidate.key) && candidate.safe && candidate.action !== "manual_review");
  if (!safe.length) throw new CmsError("23503", "No selected item is currently safe to clean.", 409);
  const results: { key: string; outcome: string; message: string }[] = [];
  for (const key of selected) {
    if (!safe.some(candidate => candidate.key === key)) results.push({ key, outcome: "skipped", message: "The item is no longer eligible or requires manual review." });
  }
  for (const candidate of safe) {
    if (candidate.action === "clean_upload") results.push(await cleanExpiredUpload(client, db, actor, candidate.key.slice("upload:".length), p_grace_hours));
    else {
      try { await deleteMediaSafely(client, db, actor, candidate.path); results.push({ key: candidate.key, outcome: "cleaned", message: "Deletion retry completed." }); }
      catch (error) { results.push({ key: candidate.key, outcome: "failed", message: error instanceof CmsError ? error.message : "Deletion retry failed." }); }
    }
  }
  return { scanned_at: timestamp(), results };
}
