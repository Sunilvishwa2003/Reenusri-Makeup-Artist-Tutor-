import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { publicPages, siteName } from "@/lib/site";
import { publishedSitePolicies } from "@/lib/site-policies";

const footerLinks = [publicPages.about, publicPages.courses, publicPages.testimonials, publicPages.contact];
const fallbackBusinessName = "Reensmakeover Bridal Studio And Saloon";
const fallbackAddress = "22-a 1st Floor, Ambedkar Street, Shivaprakasham Rice Mundy Building, Sathy Rd, Ganapathy, Coimbatore, Tamil Nadu 641006, India";

export function PublicFooter({ hasFloatingContact = false, businessName = siteName, businessDescription, logo, address }: Readonly<{ hasFloatingContact?: boolean; businessName?: string; businessDescription?: string | null; logo?: { src: string; alt: string }; address?: string | null }>) {
  return (
    <footer className="border-t border-line bg-surface">
      <Container className={`flex flex-wrap items-center justify-between gap-x-8 gap-y-3 pt-8 ${hasFloatingContact ? "pb-22" : "pb-8"}`}>
        <Link aria-label={`${businessName} home`} className="flex min-h-11 min-w-0 items-center font-display text-xl text-inverse [overflow-wrap:anywhere] hover:text-action" href="/"><BrandLogo businessName={businessName} compact logo={logo} /></Link>
        {businessDescription && <p className="w-full max-w-xl whitespace-pre-line text-sm leading-6 text-muted [overflow-wrap:anywhere]">{businessDescription}</p>}
        <nav aria-label="Footer">
          <ul className="flex flex-wrap gap-x-6">
            {[...footerLinks, ...publishedSitePolicies()].map(({ href, title }) => (
              <li key={href}>
                <Link
                  className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-action"
                  href={href}
                >
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <ButtonLink href="/admin" prefetch={false} size="sm" variant="outline">
          Admin Dashboard
        </ButtonLink>
        <address className="w-full border-t border-line pt-4 text-sm not-italic text-muted">
          <span className="font-semibold text-inverse">{address ? businessName : fallbackBusinessName}</span>
          <span className="block whitespace-pre-line [overflow-wrap:anywhere]">{address || fallbackAddress}</span>
        </address>
      </Container>
    </footer>
  );
}
