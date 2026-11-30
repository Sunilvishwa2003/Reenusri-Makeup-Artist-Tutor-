import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getCmsConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database";

export async function proxy(request: NextRequest) {
  const config = getCmsConfig();
  let response = NextResponse.next({ request });
  if (!config) {
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }

  const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" };
  const supabase = createServerClient<Database>(config.url, config.key, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values, headers) {
        for (const { name, value } of values) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of values) response.cookies.set(name, value, { ...options, ...cookieOptions });
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  const authCookie = new URL(config.url).hostname.split(".")[0];
  if (request.cookies.getAll().some(({ name }) => name.startsWith(`sb-${authCookie}-auth-token`) && !name.endsWith("code-verifier"))) {
    await supabase.auth.getClaims().catch(() => null);
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };
