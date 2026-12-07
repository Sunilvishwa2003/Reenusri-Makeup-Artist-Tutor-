import { ButtonLink } from "@/components/ui/button";
import { getWhatsAppHref } from "@/components/layout/whatsapp-contact";
import { bookingDay } from "@reenusri/shared/lib/bookings/time";
import type { BookingArtistOption, BookingServiceOption } from "@reenusri/shared/types/booking";
import type { BookingInput } from "@reenusri/shared/lib/validation/booking";
import type { RefObject } from "react";

const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export const bookingMoney = (amount: number) => money.format(amount);

export function BookingReview({ request, services, artists }: Readonly<{ request: BookingInput; services: BookingServiceOption[]; artists: BookingArtistOption[] }>) {
  const selected = services.filter(item => request.service_ids.includes(item.id));
  const estimate = selected.length && selected.every(item => item.priceType === "fixed" && item.priceInr !== null)
    ? selected.reduce((sum, item) => sum + (item.priceInr ?? 0), 0) : null;
  const rows = [
    ["Services", selected.map(item => item.name).join(", ")], ["Preferred artist", artists.find(item => item.id === request.preferred_artist_id)?.name ?? "No preference"],
    ["Event", request.event_type + " · " + bookingDay(request.event_date)], ["Preferred start time", request.preferred_start_time?.slice(0, 5)],
    ["Location", request.event_location], ["Venue address", request.venue_address], ["Number of people", request.number_of_people],
    ["Full name", request.customer_name], ["Phone", request.customer_phone], ["Email", request.customer_email], ["Requirements", request.customer_requirements],
    ["Listed service estimate", estimate !== null ? bookingMoney(estimate) : "Discuss pricing with the team"],
  ] as const;
  return <>
    <dl className="grid gap-4 sm:grid-cols-2">
      {rows.filter(([, value]) => value).map(([label, value]) => <div className="min-w-0 [overflow-wrap:anywhere]" key={label}>
        <dt className="text-sm font-semibold">{label}</dt><dd className="mt-1 whitespace-pre-line text-muted">{value}</dd>
      </div>)}
    </dl>
    <p className="mt-5 text-sm text-muted">The team will review timing, availability, and the final price before confirming an appointment.</p>
  </>;
}

export function BookingSuccess({ reference, whatsapp, headingRef }: Readonly<{
  reference: string; whatsapp?: string | null; headingRef: RefObject<HTMLHeadingElement | null>;
}>) {
  const href = getWhatsAppHref("Hi, I would like to enquire about my makeup booking request. My booking reference is " + reference + ".", whatsapp ?? null);
  return <section aria-labelledby="booking-success" aria-live="polite" className="space-y-4 rounded-xl border border-line bg-surface p-5 sm:p-8">
    <h2 className="font-display text-3xl text-inverse" id="booking-success" ref={headingRef} tabIndex={-1}>Booking request received</h2>
    <p>Reference <strong className="break-all">{reference}</strong></p>
    <p>Status <strong>Pending</strong></p>
    <p className="text-muted">Keep the reference for your records. The team will contact you to discuss availability and confirm the appointment.</p>
    <div className="flex flex-wrap gap-3">
      <ButtonLink href="/">Return to homepage</ButtonLink>
      {href && <ButtonLink href={href} rel="noopener noreferrer" target="_blank" variant="outline">Ask about this request on WhatsApp</ButtonLink>}
    </div>
  </section>;
}
