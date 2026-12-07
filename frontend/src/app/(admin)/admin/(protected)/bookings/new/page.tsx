import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { CmsHeading } from "@/components/admin/cms/page-heading";
import { BookingForm } from "@/components/sections/booking/booking-form";
import { EmptyState } from "@/components/ui/empty-state";
import { getBookingOptions } from "@/lib/bookings/queries";
import { bookingToday } from "@reenusri/shared/lib/bookings/time";
import { requireCmsAdmin } from "@/lib/cms/admin";

export default async function NewBookingPage({ searchParams }: { searchParams: Promise<{ enquiry?: string }> }) {
  const { db } = await requireCmsAdmin();
  const { enquiry } = await searchParams;
  if (enquiry && !z.uuid().safeParse(enquiry).success) notFound();
  const [options, source, prior] = await Promise.all([
    getBookingOptions(),
    enquiry ? db.from("enquiries").select("id,updated_at,customer_name,customer_phone,customer_email,message,service_id,enquiry_type").eq("id", enquiry).maybeSingle() : null,
    enquiry ? db.from("bookings").select("id").eq("enquiry_id", enquiry).maybeSingle() : null,
  ]);
  if (prior?.data) redirect("/admin/bookings/" + prior.data.id);
  if (source?.error || prior?.error) return <><CmsHeading title="New booking" /><EmptyState title="Enquiry unavailable" description="Reload the page to try again." /></>;
  const record = source?.data;
  if (enquiry && (!record || !["service","bridal"].includes(record.enquiry_type))) notFound();
  const initialService = options.services.find(item => item.id === record?.service_id);
  return <>
    <CmsHeading parent={{ label: "Bookings", href: "/admin/bookings" }} title={record ? "Convert enquiry to booking" : "Add manual booking"} />
    <p className="mb-5 text-sm text-muted">Save the request first, then confirm timing and artist availability from the booking details.</p>
    {options.services.length && options.events.length ? <BookingForm artists={options.artists}
      defaults={record ? { name: record.customer_name, phone: record.customer_phone ?? undefined, email: record.customer_email ?? undefined, requirements: record.message ?? undefined } : undefined}
      events={options.events} initialService={initialService?.id} offline={record ? { enquiry: { id: record.id, version: record.updated_at } } : {}}
      request={randomUUID()} services={options.services} today={bookingToday(options.timezone)} />
      : <EmptyState title="No services available for booking" description="Publish a bookable service before recording a new request." />}
  </>;
}
