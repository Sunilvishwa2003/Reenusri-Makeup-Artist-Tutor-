import "server-only";
import { deploymentStage, mongoApiConfig, mongoSelected, readOrigin, supabasePublicKey, supabaseTargetMatches } from "@/lib/deployment-env";

export interface SupabaseConfig {
  url: string;
  key: string;
}

export const cmsEnabled = () => mongoSelected() || deploymentStage() !== "local" || Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());

export function getCmsConfig(): SupabaseConfig | null {
  if (mongoSelected() || !supabaseTargetMatches()) return null;
  const url = readOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL, deploymentStage() === "local");
  const key = supabasePublicKey();
  return url && key ? { url, key } : null;
}

export const cmsConfigured = () => Boolean(mongoSelected() ? mongoApiConfig() : getCmsConfig());

export function getAuthOrigin() {
  const origin = process.env.SITE_URL?.trim() || (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");
  return readOrigin(origin, deploymentStage() === "local") ?? null;
}
