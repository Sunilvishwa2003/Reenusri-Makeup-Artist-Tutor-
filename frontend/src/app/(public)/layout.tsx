import type { ReactNode } from "react";
import type { Metadata } from "next";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicHeader } from "@/components/layout/public-header";
import { SkipLink } from "@/components/layout/skip-link";
import { getWhatsAppHref, WhatsAppContact } from "@/components/layout/whatsapp-contact";
import { getCmsImage, getCmsSettings } from "@/lib/cms/public-content";
import { cmsEnabled } from "@/lib/cms/config";
import { siteName } from "@/lib/site";
import { getSiteOrigin } from "@/lib/site-origin";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCmsSettings();
  if (!settings) return {};
  const origin = getSiteOrigin();
  const [favicon, socialImage] = await Promise.all([
    settings.favicon_path ? getCmsImage(settings.favicon_path, `${settings.business_name} icon`) : undefined,
    settings.social_image_path ? getCmsImage(settings.social_image_path, settings.business_name) : undefined,
  ]);
  const sharingImage = origin && socialImage ? { url: new URL(socialImage.src, origin).href, alt: socialImage.alt } : undefined;
  return {
    title: { default: settings.seo_title ?? settings.business_name, template: `%s | ${settings.business_name}` },
    description: settings.seo_description ?? undefined,
    ...(favicon && { icons: { icon: favicon.src } }),
    ...(sharingImage && { openGraph: { images: [{ url: sharingImage.url, alt: sharingImage.alt }] }, twitter: { card: "summary_large_image", images: [sharingImage.url] } }),
  };
}

export default async function PublicLayout({ children }: Readonly<{ children: ReactNode }>) {
  const settings = await getCmsSettings();
  const [logo, mobileLogo, footerLogo] = await Promise.all([
    settings?.logo_path ? getCmsImage(settings.logo_path, settings.business_name) : undefined,
    settings?.mobile_logo_path ? getCmsImage(settings.mobile_logo_path, settings.business_name) : undefined,
    settings?.footer_logo_path ? getCmsImage(settings.footer_logo_path, settings.business_name) : undefined,
  ]);
  const businessName = settings?.business_name || siteName;
  const whatsappHref = getWhatsAppHref(undefined, cmsEnabled() ? settings?.whatsapp ?? null : undefined);
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <PublicHeader businessName={businessName} logo={logo} mobileLogo={mobileLogo} />
      <main className="flex-1" id="main-content" tabIndex={-1}>
        {children}
      </main>
      <PublicFooter address={settings?.address} businessDescription={settings?.business_description} businessName={businessName} hasFloatingContact={Boolean(whatsappHref)} logo={footerLogo ?? logo} />
      {whatsappHref && <aside aria-label="Quick contact"><WhatsAppContact href={whatsappHref} /></aside>}
    </div>
  );
}
