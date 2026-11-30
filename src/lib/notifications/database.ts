import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseWorkerKey } from "@/lib/deployment-env";
import { getCmsConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database";

export function notificationWorkerDb() {
  const project = getCmsConfig();
  const key = supabaseWorkerKey();
  if (!project || !key) return null;
  return createClient<Database>(project.url,key,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:(input,init)=>fetch(input,{...init,cache:"no-store"})},
  });
}
