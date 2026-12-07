import { CardMedia } from "@/components/business/content-card";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { getServiceBookingHref } from "@/lib/booking-query";
import { publicPages } from "@/lib/site";
import { formatServicePrice, servicePhotoCaption } from "@/lib/service-catalog";
import type { Service } from "@/types/service";

export function ServiceDetails({ service }: Readonly<{ service: Service }>) {
  const cover = service.coverImage;
  const caption = cover && servicePhotoCaption(cover);
  const duration = service.isApproved && service.durationMinutes !== null
    && Number.isFinite(service.durationMinutes) && service.durationMinutes > 0
    ? service.durationMinutes
    : null;
  const inclusions = service.isApproved ? service.inclusions : [];

  return (
    <section aria-labelledby="service-overview" className="bg-surface">
      <Container className={`grid gap-8 py-12 sm:py-16 ${cover ? "md:grid-cols-2 lg:gap-14" : ""}`}>
        {cover && (
          <figure className="min-w-0">
            <CardMedia className="aspect-[4/3] rounded-tl-[3rem] rounded-br-[3rem]" image={cover} priority sizes="(min-width: 1280px) 560px, (min-width: 768px) 46vw, calc(100vw - 2rem)" />
            {caption && <figcaption className="mt-2 text-sm text-muted">{caption}</figcaption>}
          </figure>
        )}
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <div className="mb-4 flex flex-wrap gap-2">
            <Badge>{service.category}</Badge>
            {!service.isApproved && <Badge tone="neutral">Provisional service</Badge>}
          </div>
          <SectionHeading description={service.description ?? undefined} id="service-overview" title="Service details" />
          <dl className="mt-6 flex flex-wrap gap-x-9 gap-y-4 border-y border-line py-4 text-sm">
            <div>
              <dt className="font-semibold text-text">Pricing</dt>
              <dd className="mt-1 text-muted">{formatServicePrice(service, service.isApproved)}</dd>
            </div>
            {duration !== null && (
              <div>
                <dt className="font-semibold text-text">Duration</dt>
                <dd className="mt-1 text-muted">{duration} minutes</dd>
              </div>
            )}
          </dl>
          {inclusions.length > 0 && (
            <div className="mt-6">
              <h3 className="font-display text-2xl text-inverse">Service inclusions</h3>
              <ul className="mt-2 list-disc space-y-1 ps-5 leading-relaxed text-muted">
                {inclusions.map((inclusion) => <li key={inclusion}>{inclusion}</li>)}
              </ul>
            </div>
          )}
          {Boolean(service.artists?.length) && <div className="mt-6">
            <h3 className="font-display text-2xl text-inverse">Makeup artists</h3>
            <ul className="mt-2 flex flex-wrap gap-2">{service.artists?.map(artist =>
              <li key={artist.slug}><ButtonLink href={`/about#artist-${artist.slug}`} size="sm" variant="outline">{artist.name}</ButtonLink></li>)}</ul>
          </div>}
          {service.isBookable === false
            ? <ButtonLink className="mt-6" href={publicPages.contact.href}>Enquire</ButtonLink>
            : <ButtonLink className="mt-6" href={getServiceBookingHref(service.slug)}>Book Now</ButtonLink>}
        </div>
      </Container>
    </section>
  );
}
