import { NextResponse, type NextRequest } from "next/server";
import { getAuthOrigin } from "@/lib/supabase/config";
import { createCmsServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const origin = getAuthOrigin() ?? request.nextUrl.origin;
  const redirectTo = (path: string) => NextResponse.redirect(new URL(path, origin), {
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
  const invalid = () => redirectTo("/admin/login?recovery=invalid");
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const token = params.get("token_hash");
  if ((!code && !token) || (token && params.get("type") !== "recovery")) return invalid();
  const db = await createCmsServerClient();
  if (!db) return invalid();
  const result = code
    ? await db.auth.exchangeCodeForSession(code)
    : await db.auth.verifyOtp({ token_hash: token!, type: "recovery" });

  if (result.error || !result.data.user) return invalid();
  const { data: profile } = await db.from("admin_profiles").select("id").eq("id", result.data.user.id).eq("is_active", true).maybeSingle();
  if (!profile) {
    await db.auth.signOut({ scope: "local" });
    return invalid();
  }
  return redirectTo("/admin/reset-password/update");
}
