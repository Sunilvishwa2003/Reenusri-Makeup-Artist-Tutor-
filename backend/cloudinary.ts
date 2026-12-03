import { v2 as cloudinary } from "cloudinary";
import { z } from "zod";

const cloudName = z.string().trim().regex(/^[a-z0-9_-]+$/i);
const apiKey = z.string().trim().min(1).max(128);
// Cloudinary authenticates the secret; its documentation does not specify a
// minimum length. Reject blank, whitespace-containing or unreasonably long values.
const apiSecret = z.string().trim().min(1).max(512).regex(/^\S+$/);
const resourceType = z.enum(["image", "video"]);
type CloudinaryEnvironment = Readonly<Record<string, string | undefined>>;

const verifiedAsset = z.object({
  public_id: z.string(), asset_id: z.string().min(1), resource_type: resourceType,
  type: z.literal("authenticated"), format: z.string(), bytes: z.number().int().positive(),
  width: z.number().int().min(1).max(30000), height: z.number().int().min(1).max(30000),
  version: z.number().int().positive(),
}).passthrough();

export function verifyCloudinaryAsset(value: unknown, intent: { publicId: string; resourceType: "image" | "video"; mime: string; size: number }) {
  const parsed = verifiedAsset.safeParse(value);
  if (!parsed.success) return null;
  const asset = parsed.data;
  const expectedFormat: Record<string, string[]> = {
    "image/jpeg": ["jpg", "jpeg"], "image/png": ["png"], "image/webp": ["webp"], "image/avif": ["avif"],
    "video/mp4": ["mp4"], "video/webm": ["webm"],
  };
  return asset.public_id === intent.publicId && asset.resource_type === intent.resourceType && asset.bytes === intent.size
    && expectedFormat[intent.mime]?.includes(asset.format.toLowerCase()) ? asset : null;
}

export type CloudinaryUpload = {
  provider: "cloudinary";
  uploadUrl: string;
  fields: Record<string, string>;
  publicId: string;
  resourceType: "image" | "video";
};

function configuration(env: CloudinaryEnvironment = process.env) {
  const name = cloudName.safeParse(env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME);
  const key = apiKey.safeParse(env.CLOUDINARY_API_KEY);
  const secret = apiSecret.safeParse(env.CLOUDINARY_API_SECRET);
  if (!name.success || !key.success || !secret.success) return null;
  return { cloudName: name.data, apiKey: key.data, apiSecret: secret.data };
}

export function cloudinaryConfigured(env: CloudinaryEnvironment = process.env) {
  return Boolean(configuration(env));
}

export function cloudinaryPrivateDownloadUrl(publicId: string, format: string, type: "image" | "video") {
  const configured = client();
  if (!configured || !/^reenusri\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/i.test(publicId)
    || !["jpg", "jpeg", "png", "webp", "avif", "mp4", "webm"].includes(format)) return null;
  return configured.api.utils.private_download_url(publicId, format, {
    resource_type: type, type: "authenticated", expires_at: Math.floor(Date.now() / 1000) + 60, attachment: false,
  });
}

function client() {
  const config = configuration();
  if (!config) return null;
  cloudinary.config({ cloud_name: config.cloudName, api_key: config.apiKey, api_secret: config.apiSecret, secure: true });
  return { api: cloudinary, config };
}

export function signedCloudinaryUpload(input: { actor: string; id: string; mime: string }): CloudinaryUpload | null {
  const configured = client();
  if (!configured) return null;
  const type = resourceType.parse(input.mime.startsWith("video/") ? "video" : "image");
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `reenusri/${input.actor}`;
  const publicId = `${folder}/${input.id}`;
  const signature = configured.api.utils.api_sign_request({ folder, public_id: input.id, timestamp, type: "authenticated", overwrite: false }, configured.config.apiSecret);
  return {
    provider: "cloudinary",
    uploadUrl: `https://api.cloudinary.com/v1_1/${configured.config.cloudName}/${type}/upload`,
    fields: { api_key: configured.config.apiKey, timestamp: String(timestamp), signature, folder, public_id: input.id, type: "authenticated", overwrite: "false" },
    publicId,
    resourceType: type,
  };
}

export async function getCloudinaryAsset(publicId: string, type: "image" | "video", delivery: "upload" | "authenticated" = "upload") {
  return (await getCloudinaryAssetStatus(publicId, type, delivery)).asset;
}

/** Keeps a provider outage distinct from a confirmed 404. Reconciliation must
 * never treat an unavailable provider as permission to remove a database row. */
export async function getCloudinaryAssetStatus(publicId: string, type: "image" | "video", delivery: "upload" | "authenticated" = "upload") {
  const configured = client();
  if (!configured) return { asset: null, status: "unavailable" as const };
  try {
    return { asset: await configured.api.api.resource(publicId, { resource_type: type, type: delivery, image_metadata: false }), status: "available" as const };
  } catch (error) {
    const code = typeof error === "object" && error && "http_code" in error ? Number(error.http_code) : 0;
    return { asset: null, status: code === 404 ? "missing" as const : "unavailable" as const };
  }
}

export async function deleteCloudinaryAsset(publicId: string, type: "image" | "video", delivery: "upload" | "authenticated" = "upload") {
  const configured = client();
  if (!configured) return { ok: false, reason: "unconfigured" as const };
  try {
    const result = await configured.api.uploader.destroy(publicId, { resource_type: type, type: delivery, invalidate: true });
    return { ok: result.result === "ok" || result.result === "not found", reason: result.result };
  } catch {
    return { ok: false, reason: "failed" as const };
  }
}
