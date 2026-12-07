"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { cmsConsumePasswordRecovery, cmsRequestPasswordRecovery, cmsSignIn, cmsUpdatePassword, type AuthResult } from "@/app/(admin)/admin/login/actions";

export type AuthMode = "login" | "update" | "recovery-request" | "recovery-reset";
const actions = {
  login: { action: cmsSignIn, label: "Sign in" },
  update: { action: cmsUpdatePassword, label: "Update password" },
  "recovery-request": { action: cmsRequestPasswordRecovery, label: "Request recovery" },
};

export function AdminAuthForm({ mode, token }: Readonly<{ mode: AuthMode; token?: string }>) {
  const config = mode === "recovery-reset" && token ? { action: cmsConsumePasswordRecovery.bind(null, token), label: "Reset password" } : actions[mode as keyof typeof actions];
  const { action, label } = config;
  const [state, submit, pending] = useActionState<AuthResult, FormData>(action, {});
  return (
    <form action={submit} className="space-y-4">
      {(mode === "login" || mode === "recovery-request") && <Input autoComplete="email" label="Email address" maxLength={254} name="email" required type="email" />}
      {mode !== "recovery-request" && <Input autoComplete={mode === "update" || mode === "recovery-reset" ? "new-password" : "current-password"} label={mode === "update" || mode === "recovery-reset" ? "New password" : "Password"} maxLength={mode === "update" || mode === "recovery-reset" ? 72 : 512} minLength={mode === "update" || mode === "recovery-reset" ? 12 : undefined} name="password" required type="password" />}
      {(mode === "update" || mode === "recovery-reset") && <Input autoComplete="new-password" label="Confirm password" maxLength={72} minLength={12} name="confirm" required type="password" />}
      {state.error && <p className="text-sm text-error" role="alert">{state.error}</p>}
      {state.message && <p className="text-sm text-text" role="status">{state.message}</p>}
      <Button className="w-full" disabled={pending} type="submit">{pending ? "Please wait…" : label}</Button>
    </form>
  );
}
