import type { MongoMediaStatus } from "@/lib/mongo-cms";

export function MediaStorageStatus({ status }: Readonly<{ status: MongoMediaStatus | null }>) {
  if (!status) return <p className="mt-2 text-sm text-error" role="status">Media storage status is unavailable. Uploads are disabled until the CMS connection is restored.</p>;
  return <p className="mt-2 text-sm text-muted" role="status">Provider: {status.provider === "gridfs" ? "GridFS" : "Cloudinary"}. {status.message} Cloudinary credentials: {status.cloudinary === "configured_not_verified" ? "configured; connection not checked" : "not configured"}.</p>;
}
