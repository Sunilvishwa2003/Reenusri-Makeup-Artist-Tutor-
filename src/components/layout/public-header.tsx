import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { PublicNavigation } from "@/components/layout/public-navigation";
import { Container } from "@/components/ui/container";
import { siteName } from "@/lib/site";

export function PublicHeader({ businessName = siteName, logo }: Readonly<{ businessName?: string; logo?: { src: string; alt: string } }>) {
  return (
    <header className="border-b border-line bg-surface">
      <Container className="relative flex min-h-18 items-center justify-between gap-3 py-3">
        <Link aria-label={`${businessName} home`} className="min-w-0 text-inverse" href="/">
          <BrandLogo businessName={businessName} logo={logo} />
        </Link>
        <PublicNavigation />
      </Container>
    </header>
  );
}
