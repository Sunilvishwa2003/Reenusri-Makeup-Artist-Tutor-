import "server-only";
import sharp from "sharp";

const maxImageEdge = 2000;
const maxInputPixels = 32_000_000;

export async function optimizeCmsImage(file: File, includePreview = false) {
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: maxInputPixels });
  const metadata = await image.metadata();
  if ((metadata.pages ?? 1) > 1) return null;
  async function render(maxEdge: number, quality: number) {
    const { data, info } = await image.clone().rotate().resize({
      width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true,
    }).webp({ quality }).toBuffer({ resolveWithObject: true });
    return { file: new File([new Uint8Array(data)], file.name, { type: "image/webp" }), width: info.width, height: info.height };
  }
  const full = await render(maxImageEdge, 86);
  const preview = includePreview && Math.max(full.width, full.height) > 800 ? await render(800, 80) : undefined;
  return { ...full, preview };
}
