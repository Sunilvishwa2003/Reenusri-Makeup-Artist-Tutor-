import { Brush, Camera, Heart, Layers, Scissors, Sparkles } from "lucide-react";
import { ServiceCard } from "@/components/business/service-card";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeading } from "@/components/ui/section-heading";
import { publicPages } from "@/lib/site";
import type { HomeItem } from "@/lib/validation/home-content";
import { toCardContent } from "./card-content";

const serviceIcons = [Brush, Heart, Sparkles, Camera, Layers, Scissors];

interface FeaturedServicesProps {
  items: readonly HomeItem[];
}

export function FeaturedServices({ items }: Readonly<FeaturedServicesProps>) {
  return (
    <section aria-labelledby="services-title" id="featured-services">
      <Container className="py-14 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading id="services-title" title="Featured makeup services" />
          <ButtonLink href={publicPages.services.href} variant="outline">View All Services</ButtonLink>
        </div>
        {items.length ? (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, index) => {
              const Icon = serviceIcons[index % serviceIcons.length];
              return (
                <ServiceCard
                  as="li"
                  bookingCta={{ href: publicPages.booking.href, label: "Book Appointment" }}
                  cta={{ href: publicPages.services.href, label: "View Details" }}
                  icon={<Icon size={23} strokeWidth={1.55} />}
                  key={item.id}
                  {...toCardContent(item)}
                />
              );
            })}
          </ul>
        ) : <EmptyState className="mt-6" description={publicPages.services.description} title="Service details coming soon" />}
      </Container>
    </section>
  );
}
