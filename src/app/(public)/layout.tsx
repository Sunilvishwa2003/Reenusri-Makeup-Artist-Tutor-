import type { ReactNode } from "react";
import { PublicFooter } from "@/components/layout/public-footer";
import { PublicHeader } from "@/components/layout/public-header";
import { SkipLink } from "@/components/layout/skip-link";
import { getWhatsAppHref, WhatsAppContact } from "@/components/layout/whatsapp-contact";

export default function PublicLayout({ children }: Readonly<{ children: ReactNode }>) {
  const whatsappHref = getWhatsAppHref();
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <PublicHeader />
      <main className="flex-1" id="main-content" tabIndex={-1}>
        {children}
      </main>
      <PublicFooter hasFloatingContact={Boolean(whatsappHref)} />
      {whatsappHref && <WhatsAppContact href={whatsappHref} />}
    </div>
  );
}
