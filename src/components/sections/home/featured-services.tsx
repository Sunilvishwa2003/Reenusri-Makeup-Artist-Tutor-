import { ServiceListingCard } from "@/components/sections/services/service-listing-card";
import { ServicesGrid } from "@/components/sections/services/services-grid";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { publicPages } from "@/lib/site";
import type { Service } from "@/types/service";

export function FeaturedServices({ items, title = "Featured makeup services", description, actionLabel = "View All Services" }: Readonly<{
  items: readonly Service[]; title?: string; description?: string; actionLabel?: string;
}>) {
  return (
    <section aria-labelledby="services-title" id="featured-services">
      <Container className="py-14 sm:py-20">
        <div className="editorial-reveal flex flex-wrap items-end justify-between gap-4">
          <SectionHeading description={description} id="services-title" title={title} />
          <ButtonLink href={publicPages.services.href} variant="outline">{actionLabel}</ButtonLink>
        </div>
        {items.length ? (
          <div className="mt-8">
            <ServicesGrid>
              {items.map((service) => <ServiceListingCard key={service.id} reserveMedia service={service} />)}
            </ServicesGrid>
          </div>
        ) : <EmptyState className="mt-6" description={publicPages.services.description} title="Service details coming soon" />}
      </Container>
    </section>
  );
}
