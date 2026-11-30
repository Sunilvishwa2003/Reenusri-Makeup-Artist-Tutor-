import { getCmsPublicDb } from "@/lib/cms/public-content";
import { cmsEnabled } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET() {
  let ready = !cmsEnabled();
  if (!ready) {
    try {
      const db = await getCmsPublicDb();
      const result = await db?.from("site_settings").select("id").limit(1).abortSignal(AbortSignal.timeout(4_000));
      ready = Boolean(result?.data?.length && !result.error);
    } catch {
      ready = false;
    }
  }
  return Response.json({ status: ready ? "ok" : "unavailable" }, {
    status: ready ? 200 : 503,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}
