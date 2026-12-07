import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { PublicNavigation } from "@/components/layout/public-navigation";
import { Container } from "@/components/ui/container";
import { siteName } from "@/lib/site";

export function PublicHeader({ businessName = siteName, logo, mobileLogo }: Readonly<{ businessName?: string; logo?: { src: string; alt: string }; mobileLogo?: { src: string; alt: string } }>) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 shadow-[0_6px_24px_-24px_rgba(50,21,33,0.4)] backdrop-blur-md">
      <Container className="relative flex min-h-18 items-center justify-between gap-3 py-3">
        <Link aria-label={`${businessName} home`} className="min-w-0 text-inverse" href="/">
          <BrandLogo businessName={businessName} logo={logo} mobileLogo={mobileLogo} />
        </Link>
        <PublicNavigation />
      </Container>
    </header>
  );
}
