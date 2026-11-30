import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { HomeEditor } from "@/components/admin/home-editor";
import { HomeSignIn } from "@/components/admin/home-sign-in";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { hasHomeAdminSession, isHomeAdminConfigured } from "@/lib/home-admin";
import { getHomeContent } from "@/lib/home-content";
import { cmsEnabled } from "@/lib/supabase/config";
import { signOut } from "./actions";

export const metadata: Metadata = {
  title: "Homepage editor",
  robots: { index: false, follow: false },
};

export default async function HomeAdminPage() {
  await connection();
  if (cmsEnabled()) redirect("/admin/homepage");
  const configured = isHomeAdminConfigured();
  const signedIn = configured && await hasHomeAdminSession();

  return (
    <main>
      <header className="border-b border-line bg-surface">
        <Container className="flex min-h-18 flex-wrap items-center justify-between gap-4 py-3">
          <span className="font-display text-2xl text-inverse">Reenusri Admin</span>
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/" size="sm" variant="link">View homepage</ButtonLink>
            {signedIn && <form action={signOut}>
              <Button size="sm" type="submit" variant="ghost">Sign out</Button>
            </form>}
          </div>
        </Container>
      </header>
      <Container className="py-10 sm:py-14">
        <SectionHeading as="h1" title="Homepage editor" />
        {signedIn ? (
          <HomeEditor initial={await getHomeContent()} />
        ) : configured ? (
          <HomeSignIn />
        ) : (
          <p className="mt-6 max-w-lg leading-relaxed text-muted">
            {process.env.NODE_ENV === "development"
              ? "Set HOME_ADMIN_PASSWORD to at least 16 characters in .env.local and restart the development server to enable the editor."
              : "The homepage editor is currently unavailable."}
          </p>
        )}
      </Container>
    </main>
  );
}
