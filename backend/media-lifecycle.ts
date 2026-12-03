import { GridFSBucket, type Db, type Document, type MongoClient } from "mongodb";
import { audit, CmsError, timestamp, writeAtomically } from "./database";
import { deleteCloudinaryAsset } from "./cloudinary";
import { mediaReferences } from "./queries";

const unavailable = () => new CmsError("23503", "The media is unavailable or is still referenced.", 409);
const leaseMs = 5 * 60_000;

async function removeStoredMedia(db: Db, asset: Document, path: string) {
  if (asset.provider === "cloudinary") {
    return (await deleteCloudinaryAsset(asset.cloudinary_public_id, asset.resource_type, "authenticated")).ok;
  }
  const bucket = new GridFSBucket(db, { bucketName: "cms_files" });
  const file = await bucket.find({ filename: `cms-media/${path}` }).limit(1).next();
  if (file) await bucket.delete(file._id);
  return true;
}

/** Reserve in a transaction before talking to storage; the write guard also serializes content saves. */
export async function deleteMediaSafely(client: MongoClient, db: Db, actor: string, path: string,
  remove: (db: Db, asset: Document, path: string) => Promise<boolean> = removeStoredMedia) {
  const reservation = await writeAtomically(client, db, async session => {
    const collection = db.collection("media_assets");
    const asset = await collection.findOne({ path }, { session });
    if (!asset) throw unavailable();
    if (asset.lifecycle_status === "deleted") return { done: true as const };
    if (asset.lifecycle_status === "deletion_pending" && Date.parse(String(asset.deletion_requested_at)) > Date.now() - leaseMs) {
      throw new CmsError("40001", "Deletion is already in progress.", 409);
    }
    for (const [table, field] of mediaReferences) {
      if (await db.collection(table).findOne({ [field]: path }, { session, projection: { _id: 1 } })) throw unavailable();
    }
    const provider = asset.provider ?? "gridfs";
    if (provider !== "gridfs" && provider !== "cloudinary") throw unavailable();
    if (provider === "cloudinary") {
      const [owner, file] = path.split("/");
      const expected = `reenusri/${owner}/${file?.split(".")[0]}`;
      if (asset.cloudinary_public_id !== expected || typeof asset.cloudinary_asset_id !== "string" || !asset.cloudinary_asset_id
        || !["image", "video"].includes(asset.resource_type) || asset.delivery_type !== "authenticated") throw unavailable();
    }
    const requested = timestamp();
    await collection.updateOne({ path }, { $set: { lifecycle_status: "deletion_pending", deletion_requested_at: requested,
      deletion_error: null, updated_at: requested }, $inc: { deletion_retry_count: 1 } }, { session });
    await audit(db, actor, "media_assets", "deletion_requested", path, session);
    return { done: false as const, asset, requested };
  });
  if (!reservation || reservation.done) return null;

  const { asset, requested } = reservation;
  let success = false;
  try {
    success = await remove(db, asset, path);
  } catch { success = false; }

  await writeAtomically(client, db, async session => {
    const now = timestamp();
    const changed = await db.collection("media_assets").updateOne({ path, lifecycle_status: "deletion_pending", deletion_requested_at: requested },
      { $set: { lifecycle_status: success ? "deleted" : "deletion_failed", deletion_error: success ? null : "Storage deletion could not be verified.",
        ...(success ? { deleted_at: now } : {}), updated_at: now } }, { session });
    if (!changed.matchedCount) throw new CmsError("40001", "Deletion status changed. Check the media library.", 409);
    await audit(db, actor, "media_assets", success ? "deleted" : "deletion_failed", path, session);
  });
  if (!success) throw new CmsError("58000", "Storage deletion could not be verified. Retry from the media library.", 503);
  return null;
}
