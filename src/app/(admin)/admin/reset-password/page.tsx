import Link from "next/link";
import { AdminAuthForm } from "@/components/admin/cms/auth-form";
import { AdminAuthShell } from "@/components/admin/cms/auth-shell";
import { getCmsConfig } from "@/lib/supabase/config";

export default function ResetPasswordPage() {
  return (
    <AdminAuthShell title="Reset password">
      {getCmsConfig() ? <AdminAuthForm mode="reset" /> : <p className="text-muted">Password reset is unavailable.</p>}
      <Link className="mt-4 inline-flex min-h-11 items-center text-sm text-action underline underline-offset-4" href="/admin/login">Return to sign-in</Link>
    </AdminAuthShell>
  );
}
