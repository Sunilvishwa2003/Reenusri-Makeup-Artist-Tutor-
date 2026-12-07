import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getCmsAdmin } from "@/lib/cms/admin";
import { defaultMediaLimits, readMediaBudget } from "@reenusri/shared/lib/cms/media-policy";

const requestSchema = z.object({
  name: z.string().trim().min(1).max(255),
  mime: z.enum(["image/jpeg", "image/png", "image/webp", "image/avif", "video/mp4", "video/webm"]),
  size: z.number().int().positive(),
  alt: z.string().trim().max(240).default(""),
  gallery: z.boolean().default(false),
});

export async function POST(request: Request) {
  const admin = await getCmsAdmin();
  if (!admin) return Response.json({ error: "Administrator access is required." }, { status: 401 });
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.size > readMediaBudget(parsed.data.mime, defaultMediaLimits)) {
    return Response.json({ error: "Unsupported media type or size." }, { status: 400 });
  }
  const id = randomUUID();
  const title = parsed.data.name.replace(/\.[^.]*$/, "").replace(/\p{Cc}/gu, "").trim().slice(0, 160) || "Untitled media";
  const result = await admin.db.rpc("cms_begin_media_upload", {
    p_id: id, p_title: title, p_alt: parsed.data.alt, p_mime: parsed.data.mime, p_size: parsed.data.size, p_gallery: parsed.data.gallery,
  });
  if (result.error || !result.data || result.data.provider !== "cloudinary") {
    return Response.json({ error: "Cloudinary uploads are not configured." }, { status: 503 });
  }
  return Response.json({ id, uploadUrl: result.data.uploadUrl, fields: result.data.fields }, { headers: { "Cache-Control": "no-store" } });
}
