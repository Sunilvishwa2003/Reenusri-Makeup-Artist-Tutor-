import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { mediaPath } from "@/lib/validation/cms";

export function cmsMediaHref(path: string) {
  return `/api/media/${path}`;
}

export async function cmsMediaResponse(db: SupabaseClient<Database> | null, path: string) {
  if (!db || !mediaPath.safeParse(path).success) return new Response(null, { status: 404 });
  const { data: asset } = await db.from("media_assets").select("path").eq("path", path).maybeSingle();
  if (!asset) return new Response(null, { status: 404 });

  const { data } = await db.storage.from("cms-media").createSignedUrl(path, 90);
  if (!data) return new Response(null, { status: 404 });
  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}
