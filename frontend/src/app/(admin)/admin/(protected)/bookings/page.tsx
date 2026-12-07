import { CmsHeading } from "@/components/admin/cms/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/form-field";
import { bookingListSize, getAdminBookingOptions, listAdminBookings, parseBookingFilters } from "@/lib/bookings/admin-queries";
import { bookingDay, bookingTimestamp } from "@reenusri/shared/lib/bookings/time";
import { requireCmsAdmin } from "@/lib/cms/admin";
import type { AdminSearch } from "@/lib/cms/admin-content";
import { defaultBookingTimezone } from "@reenusri/shared/lib/validation/booking";
import { bookingStatuses } from "@reenusri/shared/types/booking";

const labels = { total: "Total bookings", pending: "Pending", confirmed: "Confirmed", upcoming: "Upcoming appointments", completed: "Completed", cancelled: "Cancelled" } as const;

export default async function AdminBookings({ searchParams }: { searchParams: Promise<AdminSearch> }) {
  const { db } = await requireCmsAdmin();
  const filters = parseBookingFilters(await searchParams);
  const [result, options] = await Promise.all([listAdminBookings(db, filters), getAdminBookingOptions(db)]);
  const zone = options.settings?.booking_timezone ?? defaultBookingTimezone;
  const pages = Math.max(1, Math.ceil((result?.count ?? 0) / bookingListSize));
  function pageHref(page: number) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({ ...filters, page })) if (value) params.set(key, String(value));
    return "/admin/bookings?" + params;
  }
  return <>
    <CmsHeading actions={<div className="flex flex-wrap gap-2"><ButtonLink href="/admin/calendar" variant="outline">Calendar</ButtonLink><ButtonLink href="/admin/bookings/new">Add manual booking</ButtonLink></div>} title="Bookings" />
    {result && <dl className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
      {Object.entries(labels).map(([key,label]) => <div className="min-w-0 rounded-xl border border-line bg-surface p-3" key={key}>
        <dt className="text-sm text-muted">{label}</dt><dd className="mt-1 font-display text-2xl text-inverse">{result.stats[key as keyof typeof labels]}</dd>
      </div>)}
    </dl>}
    <form className="mb-5 grid items-end gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 xl:grid-cols-3" role="search">
      <Input defaultValue={filters.q} label="Search reference, name or phone" maxLength={100} name="q" type="search" />
      <Select defaultValue={filters.service ?? ""} label="Service" name="service"><option value="">All services</option>
        {options.services.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</Select>
      <Select defaultValue={filters.artist ?? ""} label="Assigned artist" name="artist"><option value="">All artists</option>
        {options.artists.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</Select>
      <Select defaultValue={filters.status ?? ""} label="Status" name="status"><option value="">All statuses</option>
        {Object.entries(bookingStatuses).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</Select>
      <Input defaultValue={filters.from_date} label="Event date from" name="from_date" type="date" />
      <Input defaultValue={filters.to_date} label="Event date through" name="to_date" type="date" />
      <Select defaultValue={filters.sort ?? ""} label="Sort by" name="sort"><option value="">Newest first</option><option value="event">Event date</option><option value="name">Customer name</option></Select>
      <div className="flex flex-wrap gap-2"><Button type="submit" variant="outline">Apply filters</Button><ButtonLink href="/admin/bookings" variant="ghost">Reset</ButtonLink></div>
    </form>
    {!result || options.error ? <EmptyState title="Bookings unavailable" description="Try reloading the booking list." />
      : result.rows.length ? <div className="space-y-4">
        <p className="text-sm text-muted">{result.count} {result.count === 1 ? "booking" : "bookings"}</p>
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {result.rows.map(item => <li className="min-w-0 p-4 [overflow-wrap:anywhere]" key={item.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-display text-xl text-inverse">{item.customer_name}</h2><p className="text-sm text-muted">{item.booking_reference}</p></div>
              <Badge>{bookingStatuses[item.status]}</Badge>
            </div>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div><dt className="font-semibold">Services</dt><dd>{item.services.join(", ") || "Unspecified"}</dd></div>
              <div><dt className="font-semibold">Assigned artist</dt><dd>{item.assigned_artist ?? "Unassigned"}</dd></div>
              <div><dt className="font-semibold">Event date</dt><dd>{item.event_date ? bookingDay(item.event_date) : "Unspecified"}</dd></div>
              <div><dt className="font-semibold">Received</dt><dd>{bookingTimestamp(item.created_at, zone)}</dd></div>
            </dl>
            <ButtonLink aria-label={"Open booking " + item.booking_reference} className="mt-3" href={"/admin/bookings/" + item.id} size="sm" variant="outline">View booking</ButtonLink>
          </li>)}
        </ul>
        <nav aria-label="Booking pages" className="flex flex-wrap items-center gap-3 text-sm">
          {filters.page > 1 && <ButtonLink href={pageHref(filters.page - 1)} size="sm" variant="outline">Previous</ButtonLink>}
          <span>Page {filters.page} of {pages}</span>
          {filters.page < pages && <ButtonLink href={pageHref(filters.page + 1)} size="sm" variant="outline">Next</ButtonLink>}
        </nav>
      </div> : <EmptyState title="No matching bookings" description="Change the filters or create a booking request." action={filters.page > 1 ? <ButtonLink href={pageHref(1)}>First page</ButtonLink> : undefined} />}
  </>;
}
