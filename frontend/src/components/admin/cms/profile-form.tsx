"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form-field";
import { updateAdminProfile, type CmsFormResult } from "@/lib/cms/actions";

export function AdminProfileForm({ name }: Readonly<{ name: string }>) {
  const [result, save, pending] = useActionState<CmsFormResult, FormData>(updateAdminProfile, {});
  return <form action={save} className="space-y-4">
    <Input defaultValue={name} label="Display name" maxLength={100} name="display_name" required />
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
    {result.message && <p className="text-sm text-text" role="status">{result.message}</p>}
    <Button disabled={pending} type="submit">{pending ? "Saving…" : "Save profile"}</Button>
  </form>;
}
