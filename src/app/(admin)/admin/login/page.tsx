import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminAuthForm } from "@/components/admin/cms/auth-form";
import { AdminAuthShell } from "@/components/admin/cms/auth-shell";
import { getCmsAdmin } from "@/lib/cms/admin";
import { cmsConfigured, cmsEnabled } from "@/lib/supabase/config";
import { mongoSelected } from "@/lib/deployment-env";
import { mongoSignInConnection } from "@/lib/mongo-cms";

export default async function AdminLoginPage({ searchParams }: Readonly<{ searchParams: Promise<{ recovery?: string; updated?: string }> }>) {
  const params = await searchParams;
  if (await getCmsAdmin()) redirect("/admin");
  const configured = cmsConfigured();
  const mongo = mongoSelected();
  if (configured && mongo) {
    const connection = await mongoSignInConnection();
    if (!connection.allowed && connection.local && connection.signInHref) redirect(connection.signInHref);
    if (!connection.allowed) return (
      <AdminAuthShell title="Administrator sign-in">
        <p className="text-sm leading-relaxed text-muted">
          This network address uses HTTP. Open the dashboard over HTTPS, or use the local link on the computer running the site.
        </p>
        {connection.signInHref && (
          <a className="mt-4 inline-flex min-h-11 items-center text-sm text-action underline underline-offset-4" href={connection.signInHref}>
            {connection.local ? "Open local administrator sign-in" : "Open administrator sign-in over HTTPS"}
          </a>
        )}
      </AdminAuthShell>
    );
  }

  return (
    <AdminAuthShell title="Administrator sign-in">
      {params.recovery === "invalid" && <p className="mb-5 text-sm text-error" role="alert">The recovery link could not be verified. Request a new one.</p>}
      {params.updated === "1" && <p className="mb-5 text-sm text-text" role="status">Password updated. Sign in with your new password.</p>}
      {configured ? (
        <>
          <AdminAuthForm mode="login" />
          {!mongo && <Link className="mt-4 inline-flex min-h-11 items-center text-sm text-action underline underline-offset-4" href="/admin/reset-password">Forgot password?</Link>}
        </>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-muted">Connect the CMS backend to enable administrator sign-in.</p>
          {!cmsEnabled() && <Link className="mt-4 inline-flex min-h-11 items-center text-sm text-action underline underline-offset-4" href="/admin/home">Open the existing homepage editor</Link>}
        </>
      )}
    </AdminAuthShell>
  );
}
