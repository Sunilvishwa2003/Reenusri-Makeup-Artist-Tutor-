"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { cmsRequestReset, cmsSignIn, cmsUpdatePassword, type AuthResult } from "@/app/(admin)/admin/login/actions";

export type AuthMode = "login" | "reset" | "update";
const actions = {
  login: { action: cmsSignIn, label: "Sign in" },
  reset: { action: cmsRequestReset, label: "Send reset link" },
  update: { action: cmsUpdatePassword, label: "Update password" },
};

export function AdminAuthForm({ mode }: Readonly<{ mode: AuthMode }>) {
  const { action, label } = actions[mode];
  const [state, submit, pending] = useActionState<AuthResult, FormData>(action, {});
  return (
    <form action={submit} className="space-y-4">
      {mode !== "update" && <Input autoComplete="email" label="Email address" maxLength={254} name="email" required type="email" />}
      {mode !== "reset" && <Input autoComplete={mode === "update" ? "new-password" : "current-password"} label={mode === "update" ? "New password" : "Password"} maxLength={mode === "update" ? 72 : 512} minLength={mode === "update" ? 12 : undefined} name="password" required type="password" />}
      {mode === "update" && <Input autoComplete="new-password" label="Confirm password" maxLength={72} minLength={12} name="confirm" required type="password" />}
      {state.error && <p className="text-sm text-error" role="alert">{state.error}</p>}
      {state.message && <p className="text-sm text-text" role="status">{state.message}</p>}
      <Button className="w-full" disabled={pending} type="submit">{pending ? "Please wait…" : label}</Button>
    </form>
  );
}
