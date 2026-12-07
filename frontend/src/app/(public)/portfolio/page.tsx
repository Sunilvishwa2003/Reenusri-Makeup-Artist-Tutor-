import type { Metadata } from "next";
import { BookingCTA } from "@/components/sections/booking-cta";
import { CmsPublicListing } from "@/components/sections/cms/listing-page";
import { PortfolioFilters } from "@/components/sections/portfolio/portfolio-filters";
import { PortfolioGrid } from "@/components/sections/portfolio/portfolio-grid";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { getCmsCategories, getCmsSettings } from "@/lib/cms/public-content";
import { getPortfolioPage } from "@/lib/gallery/queries";
import { publicPages, siteName } from "@/lib/site";
import { getSiteOrigin } from "@/lib/site-origin";
import { parsePortfolioFilters, portfolioHref, portfolioQuery } from "@/lib/validation/gallery";

const page = { ...publicPages.portfolio, description: "Explore makeup looks, bridal styling and training work through published photographs and videos." };

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCmsSettings();
  const origin = getSiteOrigin();
  return {
    title: "Makeup Portfolio", description: page.description,
    ...(origin && { alternates: { canonical: new URL("/portfolio", origin) } }),
    openGraph: {
      title: "Makeup Portfolio", description: page.description, type: "website", siteName: settings?.business_name ?? siteName,
      ...(origin && { url: new URL("/portfolio", origin) }),
    },
  };
}

export default async function PortfolioPage({ searchParams }: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  const filters = parsePortfolioFilters(await searchParams);
  const [result, categories] = await Promise.all([getPortfolioPage(filters), getCmsCategories("gallery")]);
  const filtered = Boolean(filters.q || filters.category || filters.service || filters.artist || filters.page > 1);

  return <>
    <CmsPublicListing page={page}>
      <section aria-labelledby="look-gallery">
        <h2 className="mb-5 font-display text-3xl text-inverse sm:text-4xl" id="look-gallery">Explore the looks</h2>
        <PortfolioFilters categories={categories} filters={filters} />
        {result.failed ? <EmptyState title="Portfolio unavailable" description="The gallery could not be loaded. Try again."
          action={<ButtonLink href={portfolioHref(filters)} variant="outline">Try again</ButtonLink>} /> :
          result.items.length ? <PortfolioGrid filters={filters} initial={result} key={portfolioQuery(filters)} /> :
          <EmptyState title={filtered ? "No matching looks" : "Portfolio coming soon"}
            description={filtered ? "Try another category or search term." : "Approved photographs and videos will appear here."}
            action={filtered ? <ButtonLink href="/portfolio" variant="outline">Show all looks</ButtonLink> : undefined} />}
      </section>
    </CmsPublicListing>
    <BookingCTA headline="Plan your makeup look" description="Browse the services and tell us which look you have in mind."
      secondaryAction={{ href: "/services", label: "Explore services" }} />
  </>;
}
