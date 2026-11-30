import { MessageCircle } from "lucide-react";
import { getWhatsAppHref } from "@/components/layout/whatsapp-contact";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { publicPages } from "@/lib/site";
import { getCmsSettings } from "@/lib/cms/public-content";
import { cmsEnabled } from "@/lib/supabase/config";

interface BookingCTAProps {
  headline: string;
  description: string;
  bookingAction?: { href: string; label: string };
  secondaryAction?: { href: string; label: string };
  whatsappMessage?: string;
}

export async function BookingCTA({
  headline,
  description,
  bookingAction = { href: publicPages.booking.href, label: "Book Appointment" },
  secondaryAction,
  whatsappMessage,
}: Readonly<BookingCTAProps>) {
  const settings = await getCmsSettings();
  const whatsappHref = getWhatsAppHref(whatsappMessage, cmsEnabled() ? settings?.whatsapp ?? null : undefined);
  return (
    <section aria-labelledby="booking-title" className="on-inverse bg-inverse">
      <Container className="flex flex-wrap items-center justify-between gap-6 py-14 sm:py-20">
        <SectionHeading description={description} id="booking-title" title={headline} tone="inverse" />
        <div className="flex flex-wrap gap-3">
          <ButtonLink href={bookingAction.href} variant="inverse">{bookingAction.label}</ButtonLink>
          {secondaryAction && (
            <ButtonLink href={secondaryAction.href} variant="inverse-outline">{secondaryAction.label}</ButtonLink>
          )}
          {whatsappHref && (
            <ButtonLink aria-label="WhatsApp (opens in a new tab)" href={whatsappHref} prefetch={false} rel="noopener noreferrer" target="_blank" variant="inverse-outline">
              <MessageCircle aria-hidden="true" size={17} /> WhatsApp
            </ButtonLink>
          )}
        </div>
      </Container>
    </section>
  );
}
