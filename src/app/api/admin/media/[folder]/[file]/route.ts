import { getCmsAdmin } from "@/lib/cms/admin";
import { mongoCmsMediaResponse } from "@/lib/cms/cloudinary-media-response";

export async function GET(request: Request, { params }: { params: Promise<{ folder: string; file: string }> }) {
  const admin = await getCmsAdmin();
  const { folder, file } = await params;
  return admin ? mongoCmsMediaResponse(`${folder}/${file}`, admin.db, request.headers.get("range")) : new Response(null, { status: 401 });
}
