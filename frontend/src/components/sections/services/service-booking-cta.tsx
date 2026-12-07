import { BookingCTA } from "@/components/sections/booking-cta";
import { getServiceBookingHref } from "@/lib/booking-query";
import { publicPages } from "@/lib/site";
import type { Service } from "@/types/service";

export function ServiceBookingCTA({ service }: Readonly<{ service: Service }>) {
  return (
    <BookingCTA
      bookingAction={service.isBookable === false ? { href: publicPages.contact.href, label: "Enquire" } : { href: getServiceBookingHref(service.slug), label: "Book Now" }}
      description="Find booking information or ask for more details about this service."
      headline={`Enquire about ${service.name}`}
      whatsappMessage={`Hi, I would like to enquire about your ${service.name} service. Please share more details.`}
    />
  );
}
