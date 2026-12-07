import { Brush, Scissors, Sparkles } from "lucide-react";
import { ServiceCard } from "@/components/business/service-card";
import { getServiceBookingHref } from "@/lib/booking-query";
import { formatServicePrice, servicePhotoCaption } from "@/lib/service-catalog";
import { publicPages } from "@/lib/site";
import type { Service } from "@/types/service";

const categoryIcons: Record<string, typeof Brush> = { Bridal: Brush, Occasion: Sparkles, Styling: Scissors };

export function ServiceListingCard({ service, reserveMedia = false, imagePriority = false }: Readonly<{
  service: Service;
  reserveMedia?: boolean;
  imagePriority?: boolean;
}>) {
  const Icon = Object.hasOwn(categoryIcons, service.category) ? categoryIcons[service.category] : Sparkles;
  return (
    <ServiceCard
      as="li"
      bookingCta={service.isBookable !== false ? { href: getServiceBookingHref(service.slug), label: "Book Now" } : undefined}
      cta={{ href: `${publicPages.services.href}/${service.slug}`, label: "View Details" }}
      description={service.shortDescription}
      icon={<Icon size={25} strokeWidth={1.5} />}
      image={service.coverImage ?? undefined}
      imageCaption={service.coverImage ? servicePhotoCaption(service.coverImage) : undefined}
      imagePriority={imagePriority}
      isProvisional={!service.isApproved}
      metadata={service.category}
      priceLabel={formatServicePrice(service, service.isApproved)}
      reserveMedia={reserveMedia}
      title={service.name}
    />
  );
}
