import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { ResilientImage } from "@/components/ui/resilient-image";
import { getServiceBookingHref } from "@/lib/booking-query";
import { formatServicePrice } from "@/lib/service-catalog";
import type { ServicePackage } from "@/types/service";

interface ServicePackageCardProps {
  option: ServicePackage;
  bookingHref?: string;
}

export function ServicePackageCard({ option, bookingHref }: Readonly<ServicePackageCardProps>) {
  if (!option.isApproved) return null;
  return (
    <Card as="li" className="motion-card overflow-hidden p-6 sm:p-7">
      {option.coverImage && <div className="relative mb-5 aspect-[4/3] overflow-hidden rounded-lg bg-background">
        <ResilientImage alt={option.coverImage.alt} className="motion-card-image object-cover" fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, calc(100vw - 4rem)"
          src={option.coverImage.src} unoptimized={option.coverImage.src.startsWith("/api/media/")} />
      </div>}
      <h3 className="font-display text-2xl text-inverse">{option.name}</h3>
      {option.description && <p className="mt-2 leading-relaxed text-muted">{option.description}</p>}
      {option.inclusions.length > 0 && (
        <ul className="mt-3 list-disc space-y-1 ps-5 text-sm leading-relaxed text-muted">
          {option.inclusions.map((item) => <li key={item}>{item}</li>)}
        </ul>
      )}
      <p className="mt-4 text-sm font-semibold text-inverse">{formatServicePrice(option, option.isApproved)}</p>
      {option.durationMinutes && <p className="mt-2 text-sm text-muted">{option.durationMinutes} minutes</p>}
      {bookingHref && <ButtonLink aria-label={`Book Now for ${option.name}`} className="mt-4" href={bookingHref} size="sm">Book Now</ButtonLink>}
    </Card>
  );
}

export function ServicePackages({ packages, slug, bookable = true }: Readonly<{ packages: readonly ServicePackage[]; slug: string; bookable?: boolean }>) {
  const approved = packages.filter(({ isApproved }) => isApproved);
  if (!approved.length) return null;
  return (
    <section aria-labelledby="service-packages-title" className="bg-surface">
      <Container className="py-14 sm:py-20">
        <SectionHeading id="service-packages-title" title="Service packages" />
        <ul className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {approved.map((option) => <ServicePackageCard bookingHref={bookable ? getServiceBookingHref(slug) : undefined} key={option.id} option={option} />)}
        </ul>
      </Container>
    </section>
  );
}
