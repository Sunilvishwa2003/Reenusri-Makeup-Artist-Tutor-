import type { ReactNode } from "react";
import type { Metadata } from "next";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicHeader } from "@/components/layout/public-header";
import { SkipLink } from "@/components/layout/skip-link";
import { getWhatsAppHref, WhatsAppContact } from "@/components/layout/whatsapp-contact";
import { getCmsImage, getCmsSettings } from "@/lib/cms/public-content";
import { cmsEnabled } from "@/lib/supabase/config";
import { siteName } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCmsSettings();
  if (!settings) return {};
  return {
    title: { default: settings.seo_title ?? settings.business_name, template: `%s | ${settings.business_name}` },
    description: settings.seo_description ?? undefined,
  };
}

export default async function PublicLayout({ children }: Readonly<{ children: ReactNode }>) {
  const settings = await getCmsSettings();
  const logo = settings?.logo_path ? await getCmsImage(settings.logo_path, settings.business_name) : undefined;
  const businessName = settings?.business_name || siteName;
  const whatsappHref = getWhatsAppHref(undefined, cmsEnabled() ? settings?.whatsapp ?? null : undefined);
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <PublicHeader businessName={businessName} logo={logo} />
      <main className="flex-1" id="main-content" tabIndex={-1}>
        {children}
      </main>
      <PublicFooter businessName={businessName} hasFloatingContact={Boolean(whatsappHref)} logo={logo} />
      {whatsappHref && <WhatsAppContact href={whatsappHref} />}
    </div>
  );
}
