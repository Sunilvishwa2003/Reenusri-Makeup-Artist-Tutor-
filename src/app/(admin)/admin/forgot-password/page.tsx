import Link from "next/link";
import { AdminAuthForm } from "@/components/admin/cms/auth-form";
import { AdminAuthShell } from "@/components/admin/cms/auth-shell";

export default function ForgotPasswordPage() {
  return <AdminAuthShell title="Recover administrator access">
    <p className="mb-5 text-sm leading-relaxed text-muted">Enter your administrator email. For privacy, the response is the same whether or not an account exists.</p>
    <AdminAuthForm mode="recovery-request" />
    <p className="mt-5 text-sm text-muted">If delivery has not been configured, use the trusted operator reset command instead.</p>
    <Link className="mt-3 inline-flex min-h-11 items-center text-sm text-action underline underline-offset-4" href="/admin/login">Return to sign-in</Link>
  </AdminAuthShell>;
}
