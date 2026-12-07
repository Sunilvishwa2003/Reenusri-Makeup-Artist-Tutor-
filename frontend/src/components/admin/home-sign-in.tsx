"use client";

import { useActionState } from "react";
import { signIn } from "@/app/(admin)/admin/home/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";

export function HomeSignIn() {
  const [error, action, pending] = useActionState(signIn, "");
  return (
    <form action={action} className="mt-7 grid max-w-md gap-4 rounded-2xl border border-line bg-surface p-6 shadow-soft sm:p-8">
      <Input autoComplete="current-password" error={error || undefined} label="Editor password" maxLength={512} name="password" required type="password" />
      <Button disabled={pending} type="submit">
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
