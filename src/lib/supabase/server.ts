import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getCmsConfig } from "./config";
import { mongoSelected } from "@/lib/deployment-env";
import { mongoCmsClient } from "@/lib/mongo-cms";
import type { Database } from "@/types/database";

export const cmsCookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" };

export async function createCmsServerClient() {
  const config = getCmsConfig();
  if (!config) return null;
  const jar = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: cmsCookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          for (const { name, value, options } of values) jar.set(name, value, { ...options, ...cmsCookieOptions });
        } catch {
          // The admin Proxy refreshes cookies before Server Components render.
        }
      },
    },
  });
}

export function createCmsPublicClient() {
  if (mongoSelected()) return mongoCmsClient();
  const config = getCmsConfig();
  if (!config) return null;
  return createClient<Database>(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}
