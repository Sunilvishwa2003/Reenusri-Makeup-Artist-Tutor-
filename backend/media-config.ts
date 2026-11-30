import { cloudinaryConfigured } from "./cloudinary";

export interface MediaPolicy {
  provider: "gridfs" | "cloudinary";
  uploadsAvailable: boolean;
  message: string;
  cloudinaryConfigured: boolean;
}

/** Snapshot deployment settings at process startup; the test override is guarded by createApplication. */
export function mediaPolicy(env: Readonly<Record<string, string | undefined>> = process.env, isolatedTest = false): MediaPolicy {
  const provider = env.MEDIA_STORAGE_PROVIDER?.trim() || "gridfs";
  const enabled = env.CLOUDINARY_UPLOADS_ENABLED?.trim() || "false";
  if (provider !== "gridfs" && provider !== "cloudinary") throw new Error("Set MEDIA_STORAGE_PROVIDER to gridfs or cloudinary.");
  if (enabled !== "true" && enabled !== "false") throw new Error("Set CLOUDINARY_UPLOADS_ENABLED to true or false.");
  const configured = cloudinaryConfigured(env);
  if (provider === "cloudinary" && enabled === "true" && !configured) throw new Error("Set valid Cloudinary credentials before requesting uploads.");
  if (isolatedTest) {
    if (!configured) throw new Error("Set valid Cloudinary credentials for the isolated test.");
    return { provider: "cloudinary", uploadsAvailable: true, message: "Cloudinary uploads available in the isolated test.", cloudinaryConfigured: true };
  }
  if (provider === "gridfs") return { provider, uploadsAvailable: true, message: "GridFS uploads are available.", cloudinaryConfigured: configured };
  return enabled === "true"
    ? { provider, uploadsAvailable: true, message: "Cloudinary uploads are available.", cloudinaryConfigured: configured }
    : { provider, uploadsAvailable: false, message: "Cloudinary uploads are disabled by server configuration.", cloudinaryConfigured: configured };
}
