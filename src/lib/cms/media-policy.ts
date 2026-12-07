export type MediaLimits = { image: number; video: number };
export const defaultMediaLimits: Readonly<MediaLimits> = { image: 10, video: 50 };
export const mediaExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "video/mp4": "mp4",
  "video/webm": "webm",
} as const;

export function readMediaBudget(type: string, limits: MediaLimits) {
  return Object.hasOwn(mediaExtensions, type) ? limits[type.startsWith("video/") ? "video" : "image"] * 1024 * 1024 : 0;
}

export async function validateMedia(file: File, limits: MediaLimits = defaultMediaLimits) {
  if (file.size <= 0 || file.size > readMediaBudget(file.type, limits)) return null;
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const matches = (offset: number, ...values: number[]) => values.every((value, index) => bytes[offset + index] === value);
  const text = (offset: number, signature: string) => matches(offset, ...Array.from(signature, char => char.charCodeAt(0)));
  const type = file.type as keyof typeof mediaExtensions;
  const valid = {
    "image/jpeg": matches(0, 0xff, 0xd8, 0xff),
    "image/png": matches(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a),
    "image/webp": text(0, "RIFF") && text(8, "WEBP"),
    "image/avif": text(4, "ftyp") && text(8, "avif"),
    "video/mp4": text(4, "ftyp") && bytes.length >= 12,
    "video/webm": matches(0, 0x1a, 0x45, 0xdf, 0xa3),
  };
  return valid[type] ? { type, extension: mediaExtensions[type] } : null;
}
