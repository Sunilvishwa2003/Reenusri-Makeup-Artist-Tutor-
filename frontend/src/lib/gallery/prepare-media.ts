import "server-only";
import mediaInfoFactory from "mediainfo.js";
import { optimizeCmsImage } from "@/lib/cms/image-upload";
import { validateMedia, type MediaLimits } from "@reenusri/shared/lib/cms/media-policy";

export async function prepareGalleryMedia(file: File, limits: MediaLimits, preview: boolean) {
  const validated = await validateMedia(file, limits);
  if (!validated) return null;
  if (validated.type.startsWith("image/")) return optimizeCmsImage(file, preview);

  const parser = await mediaInfoFactory({ format: "object" });
  try {
    const result = await parser.analyzeData(file.size, async (size, offset) => new Uint8Array(await file.slice(offset, offset + size).arrayBuffer()));
    const video = result.media?.track.find(track => track["@type"] === "Video");
    if (!video?.Width || !video.Height) return null;
    const turn = Math.abs(Number(video.Rotation ?? 0)) % 180 === 90;
    const width = Number(turn ? video.Height : video.Width);
    const height = Number(turn ? video.Width : video.Height);
    if (![width, height].every(value => Number.isInteger(value) && value > 0 && value <= 16384)) return null;
    return { file, width, height };
  } finally {
    parser.close();
  }
}
