import Link from "next/link";
import { AdminAuthForm } from "@/components/admin/cms/auth-form";
import { AdminAuthShell } from "@/components/admin/cms/auth-shell";
import { tokenSchema } from "@/lib/validation/auth";

export default async function ResetPasswordPage({ searchParams }: Readonly<{ searchParams: Promise<{ token?: string }> }>) {
  const { token } = await searchParams;
  if (!tokenSchema.safeParse(token).success) return <AdminAuthShell title="Recovery link unavailable"><p className="text-sm text-error" role="alert">The recovery link is invalid or incomplete.</p><Link className="mt-5 inline-flex min-h-11 items-center text-sm text-action underline" href="/admin/forgot-password">Request a new recovery link</Link></AdminAuthShell>;
  return <AdminAuthShell title="Set a new password"><p className="mb-5 text-sm text-muted">Choose a new administrator password. This link can be used only once.</p><AdminAuthForm mode="recovery-reset" token={token} /></AdminAuthShell>;
}
