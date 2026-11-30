"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createCmsServerClient } from "@/lib/supabase/server";
import { getAuthOrigin } from "@/lib/supabase/config";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { mongoSelected } from "@/lib/deployment-env";
import { mongoSignIn, mongoSignOut, mongoUpdatePassword } from "@/lib/mongo-cms";

export interface AuthResult { error?: string; message?: string }

const email = z.email().max(254);
const loginCredentials = z.object({ email, password: z.string().min(1).max(512) });
const recoveryPassword = z.string().min(12).max(72).refine(value => new TextEncoder().encode(value).length <= 72);

export async function cmsSignIn(_state: AuthResult, form: FormData): Promise<AuthResult> {
  const parsed = loginCredentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Enter a valid email address and password." };
  if (mongoSelected()) {
    const result = await mongoSignIn(parsed.data);
    if (result === "signed-in") redirect("/admin");
    if (result === "insecure") return { error: "Reload the sign-in page for a supported address." };
    return { error: "The credentials could not be verified for an administrator account." };
  }
  const db = await createCmsServerClient();
  if (!db) return { error: "Admin sign-in is unavailable." };
  const { data, error } = await db.auth.signInWithPassword(parsed.data);
  if (!error && data.user) {
    const { data: profile } = await db.from("admin_profiles").select("id")
      .eq("id", data.user.id).eq("is_active", true).maybeSingle();
    if (profile) redirect("/admin");
    await db.auth.signOut({ scope: "local" });
  }
  return { error: "The credentials could not be verified for an administrator account." };
}

export async function cmsRequestReset(_state: AuthResult, form: FormData): Promise<AuthResult> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: "Enter a valid email address." };
  const db = await createCmsServerClient();
  const origin = getAuthOrigin();
  if (!db || !origin) return { error: "Password reset is unavailable. Contact the site administrator." };
  await db.auth.resetPasswordForEmail(parsed.data, { redirectTo: new URL("/api/admin/auth/callback", origin).href });
  return { message: "If the account is eligible, a reset link will arrive by email." };
}

export async function cmsUpdatePassword(_state: AuthResult, form: FormData): Promise<AuthResult> {
  const { db } = await requireCmsAdmin();
  const parsed = recoveryPassword.safeParse(form.get("password"));
  if (!parsed.success || parsed.data !== form.get("confirm")) {
    return { error: "Enter matching passwords of at least 12 characters and at most 72 bytes." };
  }
  if (mongoSelected()) {
    if (!await mongoUpdatePassword(parsed.data)) return { error: "The password could not be updated. Try again." };
    redirect("/admin/login?updated=1");
  }
  const { error } = await db.auth.updateUser({ password: parsed.data });
  if (error) return { error: "The password could not be updated. Try a new password or request a fresh reset link." };
  await db.auth.signOut({ scope: "global" });
  redirect("/admin/login?updated=1");
}

export async function cmsSignOut() {
  if (mongoSelected()) {
    await mongoSignOut();
    redirect("/admin/login");
  }
  const db = await createCmsServerClient();
  if (db) await db.auth.signOut({ scope: "local" });
  redirect("/admin/login");
}
