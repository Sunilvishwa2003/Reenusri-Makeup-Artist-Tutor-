import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import type { Service } from "@/types/service";
import { ServiceListingCard } from "./service-listing-card";
import { ServicesGrid } from "./services-grid";

export function RelatedServices({ items }: Readonly<{ items: readonly Service[] }>) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="related-services-title" className="bg-background">
      <Container className="py-14 sm:py-20">
        <SectionHeading className="mb-7" id="related-services-title" title="Related services" />
        <ServicesGrid>
          {items.map((service) => <ServiceListingCard key={service.id} reserveMedia service={service} />)}
        </ServicesGrid>
      </Container>
    </section>
  );
}
