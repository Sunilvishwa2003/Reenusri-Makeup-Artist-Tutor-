import { randomUUID } from "node:crypto";
import { publicMetadata } from "@/lib/public-metadata";
import { BookingForm } from "@/components/sections/booking/booking-form";
import { publicPages } from "@/lib/site";
import { CmsPublicListing } from "@/components/sections/cms/listing-page";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getBookingOptions } from "@/lib/bookings/queries";
import { bookingToday } from "@reenusri/shared/lib/bookings/time";
import { bookingSlug } from "@reenusri/shared/lib/validation/booking";
import { getCmsImage, getCmsSettings } from "@/lib/cms/public-content";

const page = publicPages.booking;

export const metadata = publicMetadata("/booking", page.title, "Request a makeup appointment and share your preferred event details.");

export default async function BookingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [options, query, settings] = await Promise.all([getBookingOptions(), searchParams, getCmsSettings()]);
  const banner = settings?.booking_banner_path ? await getCmsImage(settings.booking_banner_path, "Booking appointment") : undefined;
  const serviceSlug = bookingSlug.safeParse(query.service).data;
  const artistSlug = bookingSlug.safeParse(query.artist).data;
  const service = options.services.find(item => item.slug === serviceSlug);
  const artist = options.artists.find(item => item.slug === artistSlug && (!service || item.serviceIds.includes(service.id)));

  return <CmsPublicListing page={{ ...page, description: "Share your event details and request a makeup appointment." }} photo={banner}>
    {options.services.length > 0 && options.events.length > 0 ? <>
      {query.service && !service && <p className="mb-4 text-sm text-muted" role="status">That service is currently unavailable. Choose an available service below.</p>}
      {query.artist && !artist && <p className="mb-4 text-sm text-muted" role="status">That artist is unavailable for this selection. Choose an available artist or leave your preference open.</p>}
      <BookingForm artists={options.artists} events={options.events} initialArtist={artist?.id} initialService={service?.id}
        notice={options.privacyNotice} request={randomUUID()} services={options.services} today={bookingToday(options.timezone)} whatsapp={options.whatsapp} />
    </> : <EmptyState title="Online booking is currently unavailable" description="Contact the team to discuss makeup services and availability."
      action={<ButtonLink href="/contact" variant="outline">Contact Reenusri</ButtonLink>} />}
  </CmsPublicListing>;
}
