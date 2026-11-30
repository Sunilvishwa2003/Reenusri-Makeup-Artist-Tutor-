"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { retryNotification } from "@/lib/notifications/settings-actions";

export function RetryDelivery({ id }: Readonly<{id:string}>) {
  const [result,submit,pending]=useActionState(retryNotification,{});
  return <form action={submit} className="mt-2 space-y-2">
    <input name="id" type="hidden" value={id} />
    <Button disabled={pending} size="sm" type="submit" variant="outline">{pending ? "Queueing…" : "Retry eligible failure"}</Button>
    {result.message && <p className="text-sm" role="status">{result.message}</p>}
    {result.error && <p className="text-sm text-error" role="alert">{result.error}</p>}
  </form>;
}
