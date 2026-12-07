import { notFound } from "next/navigation";
import { z } from "zod";
import { BookingStatusEditor } from "@/components/admin/bookings/status-editor";
import { ConsentSummary } from "@/components/admin/notifications/consent-summary";
import { CmsHeading } from "@/components/admin/cms/page-heading";
import { getWhatsAppHref } from "@/components/layout/whatsapp-contact";
import { bookingMoney } from "@/components/sections/booking/booking-review";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getAdminBookingOptions } from "@/lib/bookings/admin-queries";
import { bookingDay, bookingTimestamp, localDateTimeValue } from "@reenusri/shared/lib/bookings/time";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { defaultBookingTimezone } from "@reenusri/shared/lib/validation/booking";
import { bookingStatuses, offlineSources } from "@reenusri/shared/types/booking";

export default async function BookingDetailPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }>;
}) {
  const { db } = await requireCmsAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const [record, services, history, options] = await Promise.all([
    db.from("bookings").select("*").eq("id", id).maybeSingle(),
    db.from("booking_services").select("*").eq("booking_id", id).order("service_name"),
    db.from("booking_status_history").select("*").eq("booking_id", id).order("created_at").order("id"),
    getAdminBookingOptions(db),
  ]);
  if (record.error || options.error || services.error || history.error) return <><CmsHeading title="Booking" /><EmptyState title="Booking unavailable" description="Reload the page before making changes." /></>;
  if (!record.data) notFound();
  const booking = record.data;
  const zone = options.settings?.booking_timezone ?? defaultBookingTimezone;
  const phone = /^\+?[1-9]\d{7,14}$/.test(booking.customer_phone ?? "") ? booking.customer_phone : null;
  const email = z.email().safeParse(booking.customer_email).data;
  const whatsapp = getWhatsAppHref("Hi, I’m following up on makeup booking request " + booking.booking_reference + ".", phone);
  const nameOf = (artist: string | null) => options.artists.find(item => item.id === artist)?.title;
  const ids = [...new Set(history.data.flatMap(item => item.changed_by ? [item.changed_by] : []))];
  const authors = ids.length ? await db.from("admin_profiles").select("id,display_name").in("id", ids) : null;
  const details = [
    ["Customer", booking.customer_name], ["Mobile", booking.customer_phone], ["Email", booking.customer_email],
    ["Source", booking.booking_source === "website" ? "Website" : booking.booking_source ? offlineSources[booking.booking_source] : "Imported request"],
    ["Preferred artist", nameOf(booking.preferred_artist_id) || "No preference"], ["Assigned artist", nameOf(booking.assigned_artist_id) || "Unassigned"],
    ["Event type", booking.event_type], ["Event date", booking.event_date && bookingDay(booking.event_date)], ["Preferred start time", booking.preferred_start_time],
    ["City or area", booking.event_location], ["Venue", booking.venue_address], ["Number of people", booking.number_of_people],
    ["Requirements", booking.customer_requirements ?? booking.message],
    ["Appointment start", booking.scheduled_start_at && bookingTimestamp(booking.scheduled_start_at, zone)],
    ["Appointment end", booking.scheduled_end_at && bookingTimestamp(booking.scheduled_end_at, zone)],
    ["Listed service estimate", booking.estimated_amount_inr === null ? "Awaiting a quote" : bookingMoney(booking.estimated_amount_inr)],
    ["Final approved amount", booking.final_amount_inr === null ? "Awaiting approval" : bookingMoney(booking.final_amount_inr)],
    ["Privacy consent", booking.privacy_consent_at ? bookingTimestamp(booking.privacy_consent_at, zone) : "No booking consent recorded"],
  ] as const;
  const artists = options.artists.filter(item => item.id === booking.assigned_artist_id || (!item.archived_at && item.publication_status === "published"));
  return <>
    <CmsHeading actions={<Badge>{bookingStatuses[booking.status]}</Badge>} parent={{ label: "Bookings", href: "/admin/bookings" }} title={booking.booking_reference} />
    {query.saved === "1" && <p className="mb-4 rounded-xl bg-surface p-3 text-sm" role="status">Booking saved.</p>}
    <section aria-labelledby="booking-request" className="mb-6 space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <h2 className="font-display text-2xl text-inverse" id="booking-request">Request details</h2>
      <dl className="grid gap-4 sm:grid-cols-2">
        {details.filter(([, value]) => value !== null).map(([label, value]) => <div className="min-w-0 [overflow-wrap:anywhere]" key={label}>
          <dt className="text-sm font-semibold">{label}</dt><dd className="mt-1 whitespace-pre-line text-muted">{value}</dd>
        </div>)}
      </dl>
      <h3 className="font-display text-xl text-inverse">Selected services</h3>
      {services.data.length ? <ul className="list-disc space-y-2 ps-5 [overflow-wrap:anywhere]">
        {services.data.map(item => <li key={item.id}>{item.service_name}
          {item.price_inr !== null && item.price_type !== "enquire" && <span className="text-sm text-muted"> · {item.price_type === "from" && "From "}{bookingMoney(item.price_inr)}</span>}
          {item.duration_minutes !== null && <span className="text-sm text-muted"> · {item.duration_minutes} min</span>}</li>)}
      </ul> : <p className="text-sm text-muted">{options.services.find(item => item.id === booking.service_id)?.title ?? "No services recorded."}</p>}
      <div className="flex flex-wrap gap-2">
        {phone && <ButtonLink href={"tel:" + phone} size="sm" variant="outline">Call customer</ButtonLink>}
        {email && <ButtonLink href={"mailto:" + email} size="sm" variant="outline">Email customer</ButtonLink>}
        {whatsapp && <ButtonLink href={whatsapp} rel="noopener noreferrer" size="sm" target="_blank" variant="outline">Contact on WhatsApp</ButtonLink>}
        {booking.enquiry_id && <ButtonLink href={"/admin/enquiries/" + booking.enquiry_id + "/edit"} size="sm" variant="outline">View source enquiry</ButtonLink>}
      </div>
    </section>
    <ConsentSummary id={id} kind="booking" />
    <BookingStatusEditor artists={artists} booking={{
      id: booking.id, updated_at: booking.updated_at, status: booking.status, event_date: booking.event_date,
      assigned_artist_id: booking.assigned_artist_id, final_amount_inr: booking.final_amount_inr, admin_notes: booking.admin_notes,
    }} end={booking.scheduled_end_at ? localDateTimeValue(booking.scheduled_end_at, zone) : undefined} key={booking.updated_at}
      start={booking.scheduled_start_at ? localDateTimeValue(booking.scheduled_start_at, zone) : undefined} timezone={zone} />
    <section aria-labelledby="booking-history" className="mt-6 rounded-xl border border-line bg-surface p-4 sm:p-6">
      <h2 className="font-display text-2xl text-inverse" id="booking-history">Status history</h2>
      {history.data.length ? <ol className="mt-3 divide-y divide-line">
        {history.data.map(item => <li className="space-y-1 py-3 text-sm [overflow-wrap:anywhere]" key={item.id}>
          <p className="font-semibold">{item.previous_status && bookingStatuses[item.previous_status] + " → "}{bookingStatuses[item.new_status]}</p>
          <p className="text-muted">{bookingTimestamp(item.created_at, zone)} · {item.changed_by ? authors?.data?.find(author => author.id === item.changed_by)?.display_name ?? "Administrator" : "Website or imported record"}</p>
          {item.reason && <p>{item.reason}</p>}
        </li>)}
      </ol> : <p className="mt-3 text-sm text-muted">No status changes recorded.</p>}
    </section>
  </>;
}
