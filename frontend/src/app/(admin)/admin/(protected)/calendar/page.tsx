import Link from "next/link";
import { z } from "zod";
import { CmsHeading } from "@/components/admin/cms/page-heading";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select } from "@/components/ui/form-field";
import { getAdminBookingOptions, getBookingCalendar } from "@/lib/bookings/admin-queries";
import { bookingDay, bookingTimestamp, bookingToday, calendarPeriod, localDateTimeValue, offsetDay } from "@reenusri/shared/lib/bookings/time";
import { requireCmsAdmin } from "@/lib/cms/admin";
import { bookingStatusSchema, defaultBookingTimezone } from "@reenusri/shared/lib/validation/booking";
import { bookingStatuses } from "@reenusri/shared/types/booking";

const supportedViews = ["month","week","day"] as const;
const monthDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default async function BookingCalendarPage({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const { db } = await requireCmsAdmin();
  const [options, query] = await Promise.all([getAdminBookingOptions(db), searchParams]);
  const zone = options.settings?.booking_timezone ?? defaultBookingTimezone;
  const today = bookingToday(zone);
  const date = z.iso.date().refine(value => value >= "1901-01-01" && value <= "9998-12-31").safeParse(query.date).data ?? today;
  const view = z.enum(supportedViews).safeParse(query.view).data ?? "month";
  const artist = z.uuid().safeParse(query.artist).data;
  const status = bookingStatusSchema.safeParse(query.status).data;
  const period = calendarPeriod(date, view);
  const result = await getBookingCalendar(db, period.from, period.until, artist, status);
  const days: string[] = [];
  for (let day = period.from; day < period.until; day = offsetDay(day, 1)) days.push(day);
  const offset = view === "month" ? (new Date(period.from + "T00:00:00Z").getUTCDay() + 6) % 7 : 0;
  const heading = view === "month"
    ? new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(period.from + "T00:00:00Z"))
    : view === "day" ? bookingDay(date) : bookingDay(period.from) + " through " + bookingDay(offsetDay(period.until, -1));
  function calendarHref(day: string, nextView: typeof view = view) {
    const params = new URLSearchParams({ date: day, view: nextView });
    if (artist) params.set("artist", artist);
    if (status) params.set("status", status);
    return "/admin/calendar?" + params;
  }
  const appointments = (result?.appointments ?? []).map(item => ({
    ...item, day: item.scheduled_start_at ? localDateTimeValue(item.scheduled_start_at, zone).slice(0,10) : item.event_date,
  }));
  const blocks = (result?.blocks ?? []).map(item => ({ ...item,
    first: localDateTimeValue(item.start_at, zone).slice(0,10),
    last: localDateTimeValue(new Date(Date.parse(item.end_at) - 1), zone).slice(0,10),
  }));
  return <>
    <CmsHeading actions={<ButtonLink href="/admin/availability" variant="outline">Artist availability</ButtonLink>} title="Booking calendar" />
    <p className="mb-4 text-sm text-muted">Calendar times use {zone}.</p>
    <form className="mb-4 grid items-end gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4" role="search">
      <Input defaultValue={date} label="Calendar date" name="date" type="date" />
      <Select defaultValue={view} label="Calendar view" name="view">{supportedViews.map(item => <option className="capitalize" key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</Select>
      <Select defaultValue={artist ?? ""} label="Artist" name="artist"><option value="">All artists</option>
        {options.artists.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</Select>
      <Select defaultValue={status ?? ""} label="Booking status" name="status"><option value="">Active calendar</option>
        {Object.entries(bookingStatuses).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</Select>
      <Button className="justify-self-start" type="submit" variant="outline">Apply calendar filters</Button>
    </form>
    <nav aria-label="Calendar navigation" className="mb-5 flex flex-wrap gap-2">
      <ButtonLink href={calendarHref(period.previous)} size="sm" variant="outline">Previous</ButtonLink>
      <ButtonLink href={calendarHref(today)} size="sm" variant="outline">Today</ButtonLink>
      <ButtonLink href={calendarHref(period.next)} size="sm" variant="outline">Next</ButtonLink>
    </nav>
    {!result || options.error ? <EmptyState title="Calendar unavailable" description="Reload the calendar to try again." /> : <>
      <section aria-labelledby="calendar-period" className="rounded-xl border border-line bg-surface p-3 sm:p-4">
        <h2 className="mb-4 font-display text-2xl text-inverse" id="calendar-period">{heading}</h2>
        {view === "month" && <div aria-hidden="true" className="mb-2 hidden grid-cols-7 gap-1 text-center text-xs text-muted xl:grid">
          {monthDays.map(item => <span key={item}>{item}</span>)}
        </div>}
        <ol className={"grid gap-2 " + (view === "month" ? "sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7" : "")}>
          {view === "month" && Array.from({ length: offset }, (_, index) => <li aria-hidden="true" className="hidden xl:block" key={"spacer" + index} />)}
          {days.map(day => {
            const visits = appointments.filter(item => item.day === day);
            const leave = blocks.filter(item => item.first <= day && item.last >= day);
            return <li className="min-w-0 rounded-lg border border-line bg-background p-2 [overflow-wrap:anywhere]" key={day}>
              <Link aria-current={day === today ? "date" : undefined} className="inline-flex min-h-11 items-center text-sm font-semibold text-action underline underline-offset-4"
                href={calendarHref(day, "day")}>{bookingDay(day)}</Link>
              {visits.length > 0 && <ul className="space-y-2">
                {visits.map(item => <li className="space-y-1 rounded-md bg-surface p-2 text-sm" key={item.id}>
                  <Link className="inline-flex min-h-11 items-center text-action underline" href={"/admin/bookings/" + item.id}>{item.booking_reference}</Link>
                  <p>{item.artist ?? "Unassigned"}</p>
                  {item.scheduled_start_at && <p>{localDateTimeValue(item.scheduled_start_at, zone).slice(11,16)}–{item.scheduled_end_at && localDateTimeValue(item.scheduled_end_at, zone).slice(11,16)}</p>}
                  <Badge tone="neutral">{bookingStatuses[item.status]}</Badge>
                </li>)}
              </ul>}
              {leave.map(item => <div className="mt-2 rounded-md bg-secondary/45 p-2 text-sm" key={item.id}>
                <p className="font-semibold">{item.artist} · Blocked</p>
                <p>{bookingTimestamp(item.start_at, zone)} to {bookingTimestamp(item.end_at, zone)}</p>
                {item.reason && <p className="text-muted">{item.reason}</p>}
              </div>)}
              {!visits.length && !leave.length && <p className="text-xs text-muted">No appointments or blocks</p>}
            </li>;
          })}
        </ol>
      </section>
      <section aria-labelledby="unscheduled-requests" className="mt-5 rounded-xl border border-line bg-surface p-4">
        <h2 className="font-display text-2xl text-inverse" id="unscheduled-requests">Requests awaiting confirmation</h2>
        {result.unscheduled.length ? <ul className="mt-3 divide-y divide-line">
          {result.unscheduled.map(item => <li className="flex min-w-0 flex-wrap items-center gap-3 py-2 text-sm [overflow-wrap:anywhere]" key={item.id}>
            <Link className="inline-flex min-h-11 items-center font-semibold text-action underline" href={"/admin/bookings/" + item.id}>{item.booking_reference}</Link>
            <span>{item.event_date && bookingDay(item.event_date)} · {item.artist ?? "No artist assigned"}</span><Badge tone="neutral">{bookingStatuses[item.status]}</Badge>
          </li>)}
        </ul> : <p className="mt-2 text-sm text-muted">No pending or reschedule requests in this period.</p>}
      </section>
    </>}
  </>;
}
