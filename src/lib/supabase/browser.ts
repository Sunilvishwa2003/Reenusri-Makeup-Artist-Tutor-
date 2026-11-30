import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseConfig } from "./config";
import type { Database } from "@/types/database";

export function createCmsBrowserClient({ url, key }: SupabaseConfig) {
  return createBrowserClient<Database>(url, key);
}
