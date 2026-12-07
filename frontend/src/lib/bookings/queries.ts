import "server-only";
import { cache } from "react";
import { getCmsArtists, getCmsPublicDb, getCmsSettings } from "@/lib/cms/public-content";
import { getCmsServices } from "@/lib/cms/public-services";
import { defaultBookingTimezone } from "@reenusri/shared/lib/validation/booking";
import type { BookingArtistOption, BookingServiceOption } from "@reenusri/shared/types/booking";
import type { Service } from "@/types/service";

export function toBookingService(service: Service): BookingServiceOption {
  return { id: service.id, name: service.name, slug: service.slug, priceInr: service.priceInr, priceType: service.priceType,
    coverImage: service.coverImage ? { src: service.coverImage.src, alt: service.coverImage.alt } : null };
}

export const getBookingOptions = cache(async () => {
  const db = await getCmsPublicDb();
  const [services, artists, settings, links] = await Promise.all([
    getCmsServices(), getCmsArtists(), getCmsSettings(), db?.from("artist_services").select("artist_id,service_id"),
  ]);
  const artistOptions: BookingArtistOption[] = artists.map(artist => ({
    id: artist.id, name: artist.title, slug: artist.slug,
    serviceIds: (links?.data ?? []).filter(item => item.artist_id === artist.id).map(item => item.service_id),
  }));
  return {
    services: services.filter(service => service.isBookable).map(toBookingService),
    artists: artistOptions, events: settings?.booking_event_types ?? [],
    timezone: settings?.booking_timezone ?? defaultBookingTimezone,
    whatsapp: settings?.whatsapp, privacyNotice: settings?.customer_privacy_notice,
  };
});
