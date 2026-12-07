import "server-only";
import { defaultMediaLimits, type MediaLimits } from "@reenusri/shared/lib/cms/media-policy";

export function getGalleryUploadLimits(): MediaLimits {
  function read(raw: string | undefined, limit: number) {
    const amount = Number(raw);
    return raw?.trim() && Number.isFinite(amount) && amount >= 1 ? Math.min(Math.floor(amount), limit) : limit;
  }
  return {
    image: read(process.env.CMS_IMAGE_UPLOAD_MIB, defaultMediaLimits.image),
    video: read(process.env.CMS_VIDEO_UPLOAD_MIB, defaultMediaLimits.video),
  };
}
