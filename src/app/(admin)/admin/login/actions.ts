"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { mongoConsumePasswordRecovery, mongoRequestPasswordRecovery, mongoSignIn, mongoSignOut, mongoUpdatePassword } from "@/lib/mongo-cms";

export interface AuthResult { error?: string; message?: string }

const email = z.email().max(254);
const loginCredentials = z.object({ email, password: z.string().min(1).max(512) });
const recoveryPassword = z.string().min(12).max(72).refine(value => new TextEncoder().encode(value).length <= 72);

export async function cmsSignIn(_state: AuthResult, form: FormData): Promise<AuthResult> {
  const parsed = loginCredentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Enter a valid email address and password." };
  const result = await mongoSignIn(parsed.data);
  if (result === "signed-in") redirect("/admin");
  if (result === "insecure") return { error: "Reload the sign-in page for a supported address." };
  if (result === "invalid") return { error: "The email or password could not be verified." };
  if (result === "rate-limited") return { error: "Too many sign-in attempts. Wait a few minutes, then try again." };
  if (result === "misconfigured") return { error: "Administrator sign-in is not configured correctly. Contact the site administrator." };
  if (result === "unavailable") return { error: "The sign-in service is temporarily unavailable. Try again shortly." };
  return { error: "The sign-in service returned an unexpected response. Try again shortly." };
}

export async function cmsUpdatePassword(_state: AuthResult, form: FormData): Promise<AuthResult> {
  await requireCmsAdmin();
  const parsed = recoveryPassword.safeParse(form.get("password"));
  if (!parsed.success || parsed.data !== form.get("confirm")) {
    return { error: "Enter matching passwords of at least 12 characters and at most 72 bytes." };
  }
  if (!await mongoUpdatePassword(parsed.data)) return { error: "The password could not be updated. Try again." };
  redirect("/admin/login?updated=1");
}

export async function cmsSignOut() {
  await mongoSignOut();
  redirect("/admin/login");
}

export async function cmsRequestPasswordRecovery(_state: AuthResult, form: FormData): Promise<AuthResult> {
  const parsed = email.safeParse(form.get("email"));
  if (!parsed.success) return { error: "Enter a valid email address." };
  await mongoRequestPasswordRecovery(parsed.data);
  return { message: "If account recovery delivery is configured for this address, instructions will be sent. Otherwise, contact the trusted operator." };
}

export async function cmsConsumePasswordRecovery(token: string, _state: AuthResult, form: FormData): Promise<AuthResult> {
  const parsed = recoveryPassword.safeParse(form.get("password"));
  if (!parsed.success || parsed.data !== form.get("confirm")) return { error: "Enter matching passwords of at least 12 characters and at most 72 bytes." };
  if (!await mongoConsumePasswordRecovery(token, parsed.data)) return { error: "The recovery link is invalid or has expired. Request a new recovery link or contact the trusted operator." };
  redirect("/admin/login?updated=1");
}
