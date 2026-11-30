import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mongoCmsClient } from "@/lib/mongo-cms";
import { mediaPath } from "@/lib/validation/cms";
import type { Database } from "@/types/database";

export async function mongoCmsMediaResponse(path: string, adminDb?: SupabaseClient<Database>, range?: string | null) {
  if (!mediaPath.safeParse(path).success) return new Response(null, { status: 404 });
  const db = adminDb ?? mongoCmsClient();
  if (!db) return new Response(null, { status: 404 });
  const { data: asset } = await db.from("media_assets").select("path").eq("path", path).maybeSingle();
  if (!asset) return new Response(null, { status: 404 });
  const signed = await db.storage.from("cms-media").createSignedUrl(path, 90);
  if (!signed.data) return new Response(null, { status: 404 });
  try {
    const upstream = await fetch(signed.data.signedUrl, { headers: range ? { Range: range } : undefined, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(20000) });
    if (!upstream.ok) return new Response(null, { status: upstream.status === 404 ? 404 : upstream.status === 416 ? 416 : 503,
      headers: { "Cache-Control": "private, no-store" } });
    const headers = new Headers({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" });
    for (const name of ["content-type", "content-length", "content-range", "accept-ranges"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  } catch { return new Response(null, { status: 503 }); }
}
