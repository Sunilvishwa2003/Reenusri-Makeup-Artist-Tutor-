import { createCmsPublicClient } from "@/lib/supabase/server";
import { cmsMediaResponse } from "@/lib/cms/media-response";
import { mongoSelected } from "@/lib/deployment-env";
import { mongoCmsMediaResponse } from "@/lib/cms/cloudinary-media-response";

export async function GET(request: Request, { params }: { params: Promise<{ folder: string; file: string }> }) {
  const { folder, file } = await params;
  if (mongoSelected()) return mongoCmsMediaResponse(`${folder}/${file}`, undefined, request.headers.get("range"));
  return cmsMediaResponse(createCmsPublicClient(), `${folder}/${file}`);
}
