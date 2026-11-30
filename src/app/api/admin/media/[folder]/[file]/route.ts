import { getCmsAdmin } from "@/lib/cms/admin";
import { cmsMediaResponse } from "@/lib/cms/media-response";
import { mongoSelected } from "@/lib/deployment-env";
import { mongoCmsMediaResponse } from "@/lib/cms/cloudinary-media-response";

export async function GET(request: Request, { params }: { params: Promise<{ folder: string; file: string }> }) {
  const admin = await getCmsAdmin();
  const { folder, file } = await params;
  if (mongoSelected()) return admin ? mongoCmsMediaResponse(`${folder}/${file}`, admin.db, request.headers.get("range")) : new Response(null, { status: 401 });
  return cmsMediaResponse(admin?.db ?? null, `${folder}/${file}`);
}
