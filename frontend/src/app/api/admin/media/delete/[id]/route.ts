import { z } from "zod";
import { getCmsAdmin } from "@/lib/cms/admin";
import { revalidateCms } from "@/lib/cms/revalidate";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getCmsAdmin();
  if (!admin) return Response.json({ error: "Administrator access is required." }, { status: 401 });
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return Response.json({ error: "Invalid media ID." }, { status: 400 });
  const body = await request.json().catch(() => null);
  if (!body || body.confirm !== true) return Response.json({ error: "Confirm permanent deletion." }, { status: 400 });
  const asset = await admin.db.from("media_assets").select("path").eq("id", id.data).maybeSingle();
  if (asset.error || !asset.data) return Response.json({ error: "Media is unavailable." }, { status: 404 });
  const result = await admin.db.rpc("cms_remove_media", { p_path: asset.data.path });
  if (result.error) return Response.json({ error: result.error.code === "23503" ? "This media is still used by website content." : "Media could not be permanently deleted." }, { status: result.error.code === "23503" ? 409 : 503 });
  revalidateCms();
  return Response.json({ ok: true });
}
