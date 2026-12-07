import { mongoCmsMediaResponse } from "@/lib/cms/cloudinary-media-response";

export async function GET(request: Request, { params }: { params: Promise<{ folder: string; file: string }> }) {
  const { folder, file } = await params;
  return mongoCmsMediaResponse(`${folder}/${file}`, undefined, request.headers.get("range"));
}
