import "server-only";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { deploymentStage, mongoApiConfig, readOrigin } from "@/lib/deployment-env";
import type { Database } from "@/types/database";

const cookieName = "reenusri-admin";

export type MongoMediaStatus = {
  provider: "gridfs" | "cloudinary";
  uploadsAvailable: boolean;
  message: string;
  cloudinary: "configured_not_verified" | "not_configured";
};

export async function mongoSignInConnection() {
  const request = await headers();
  const https = request.get("x-forwarded-proto") === "https";
  const local = deploymentStage() === "local";
  const secure = https || !local || process.env.NODE_ENV === "production";
  const loopback = local && Boolean(readOrigin("http://" + (request.get("host") ?? ""), true));
  const allowed = https || !secure || loopback;
  const requestPort = URL.parse("http://" + (request.get("host") ?? ""))?.port;
  const signInOrigin = local
    ? readOrigin(`http://127.0.0.1${requestPort ? `:${requestPort}` : ""}`, true)
    : readOrigin(process.env.SITE_URL);
  return { allowed, local, secure, signInHref: signInOrigin ? signInOrigin + "/admin/login" : null };
}

async function apiFetch(path: string, init?: RequestInit, session?: string) {
  const config = mongoApiConfig();
  if (!config) return null;
  const url = new URL(path, config.url);
  if (url.origin !== config.url) throw new Error("Invalid Express endpoint.");
  const headers = new Headers(init?.headers);
  headers.set("x-cms-key", config.key);
  if (session) headers.set("x-cms-session", session);
  try {
    return await fetch(url, { ...init, headers, redirect: "error", cache: "no-store" });
  } catch {
    return null;
  }
}

export async function mongoMediaStatus(): Promise<MongoMediaStatus | null> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const response = await apiFetch("/cms/media/status", undefined, token);
  if (!response?.ok) return null;
  const status: unknown = await response.json();
  if (!status || typeof status !== "object" || !("provider" in status) || !("uploadsAvailable" in status) || !("message" in status) || !("cloudinary" in status)) return null;
  if ((status.provider !== "gridfs" && status.provider !== "cloudinary") || typeof status.uploadsAvailable !== "boolean" || typeof status.message !== "string"
    || (status.cloudinary !== "configured_not_verified" && status.cloudinary !== "not_configured")) return null;
  return { provider: status.provider, uploadsAvailable: status.uploadsAvailable, message: status.message, cloudinary: status.cloudinary };
}

export function mongoCmsClient(session?: string) {
  const config = mongoApiConfig();
  if (!config) return null;
  // Keep the typed query surface used by the existing CMS. These requests go to the Express backend.
  return createClient<Database>(config.url, "reenusri-internal", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: async (input, init) => {
      const target = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const response = await apiFetch(target, init, session);
      return response ?? Response.json({ code: "58000", message: "The backend is temporarily unavailable." }, { status: 503 });
    } },
  });
}

export async function mongoAdministrator() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  const response = await apiFetch("/cms/auth/session", undefined, token);
  if (!response?.ok) return null;
  const user = await response.json() as { id: string; email: string };
  const db = mongoCmsClient(token);
  if (!db) return null;
  const { data: profile } = await db.from("admin_profiles").select("*").eq("id", user.id).eq("is_active", true).maybeSingle();
  return profile ? { db, profile, user } : null;
}

export async function mongoSignIn(credentials: { email: string; password: string }) {
  const connection = await mongoSignInConnection();
  if (!connection.allowed) return "insecure";
  const response = await apiFetch("/cms/auth/sign-in", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(credentials),
  });
  if (!response?.ok) return "invalid";
  const { token, expiresIn } = await response.json() as { token: string; expiresIn: number };
  (await cookies()).set(cookieName, token, {
    httpOnly: true, sameSite: "lax", secure: connection.secure, path: "/", maxAge: expiresIn,
  });
  return "signed-in";
}

export async function mongoSignOut() {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await apiFetch("/cms/auth/sign-out", { method: "POST" }, token);
  jar.delete(cookieName);
}

export async function mongoUpdatePassword(password: string) {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return false;
  const result = await apiFetch("/cms/auth/password", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
  }, token);
  if (!result?.ok) return false;
  (await cookies()).delete(cookieName);
  return true;
}
