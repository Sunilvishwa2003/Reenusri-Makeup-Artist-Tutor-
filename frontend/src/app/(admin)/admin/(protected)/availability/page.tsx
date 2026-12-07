import { z } from "zod";
import { AvailabilityEditor, BookingSettingsEditor } from "@/components/admin/bookings/availability-editor";
import { CmsHeading } from "@/components/admin/cms/page-heading";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/form-field";
import { getAdminBookingOptions } from "@/lib/bookings/admin-queries";
import { bookingTimestamp, localDateTimeValue } from "@reenusri/shared/lib/bookings/time";
import { requireCmsAdmin } from "@/lib/cms/admin";

const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<{ artist?: string; saved?: string }> }) {
  const { db } = await requireCmsAdmin();
  const query = await searchParams;
  const artist = z.uuid().safeParse(query.artist).data;
  let working = db.from("artist_availability").select("*");
  let blocked = db.from("artist_blocked_dates").select("*");
  if (artist) {
    working = working.eq("artist_id", artist);
    blocked = blocked.eq("artist_id", artist);
  }
  const [options, rules, blocks] = await Promise.all([
    getAdminBookingOptions(db), working.order("day_of_week").order("start_time"), blocked.order("start_at", { ascending: false }),
  ]);
  const settings = options.settings;
  if (!settings || options.error || rules.error || blocks.error) return <><CmsHeading title="Artist availability" /><EmptyState title="Availability unavailable" description="Try reloading the page." /></>;
  const zone = settings.booking_timezone;
  const active = options.artists.filter(item => !item.archived_at);
  const artistName = (id: string) => options.artists.find(item => item.id === id)?.title ?? "Artist";
  return <>
    <CmsHeading actions={<ButtonLink href="/admin/calendar" variant="outline">View calendar</ButtonLink>} title="Artist availability" />
    {query.saved === "1" && <p className="mb-4 rounded-xl bg-surface p-3 text-sm" role="status">Availability settings saved.</p>}
    <p className="mb-4 text-sm text-muted">Set recurring hours in {zone}. Use effective dates for temporary changes and blocked periods for time off.</p>
    <form className="mb-5 flex flex-wrap items-end gap-2" role="search">
      <Select defaultValue={artist ?? ""} label="Filter by artist" name="artist"><option value="">All artists</option>
        {options.artists.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</Select>
      <Button type="submit" variant="outline">Apply artist filter</Button>
    </form>
    <div className="grid gap-6 xl:grid-cols-2">
      <section aria-labelledby="work-hours" className="space-y-4 rounded-xl border border-line bg-surface p-4">
        <h2 className="font-display text-2xl text-inverse" id="work-hours">Working hours</h2>
        {active.length ? <AvailabilityEditor artist={artist} artists={active} key={"hours-" + (artist ?? "")} kind="hours" timezone={zone} />
          : <p className="text-sm text-muted">Add an artist profile to configure hours.</p>}
        {rules.data.length ? <ul className="space-y-3">
          {rules.data.map(item => <li key={item.id}>
            <details className="rounded-lg border border-line bg-background p-3">
              <summary className="min-h-11 cursor-pointer pt-2 text-sm font-semibold [overflow-wrap:anywhere]">{artistName(item.artist_id)} · {days[item.day_of_week]} · {item.start_time.slice(0,5)}–{item.end_time.slice(0,5)} · {item.is_available ? "Available" : "Unavailable"}</summary>
              <AvailabilityEditor artists={options.artists} key={item.updated_at} kind="hours" timezone={zone} values={{
                id: item.id, version: item.updated_at, artistId: item.artist_id, day: item.day_of_week, start: item.start_time, end: item.end_time,
                available: item.is_available, effectiveFrom: item.effective_from, effectiveUntil: item.effective_until,
              }} />
            </details>
          </li>)}
        </ul> : <p className="text-sm text-muted">No working hours are configured for this selection.</p>}
      </section>
      <section aria-labelledby="blocked-periods" className="space-y-4 rounded-xl border border-line bg-surface p-4">
        <h2 className="font-display text-2xl text-inverse" id="blocked-periods">Blocked periods and leave</h2>
        {active.length ? <AvailabilityEditor artist={artist} artists={active} key={"block-" + (artist ?? "")} kind="block" timezone={zone} />
          : <p className="text-sm text-muted">Add an artist profile to create a blocked period.</p>}
        {blocks.data.length ? <ul className="space-y-3">
          {blocks.data.map(item => <li key={item.id}>
            <details className="rounded-lg border border-line bg-background p-3">
              <summary className="min-h-11 cursor-pointer pt-2 text-sm font-semibold [overflow-wrap:anywhere]">{artistName(item.artist_id)} · {bookingTimestamp(item.start_at, zone)} to {bookingTimestamp(item.end_at, zone)}</summary>
              <AvailabilityEditor artists={options.artists} key={item.updated_at} kind="block" timezone={zone} values={{
                id: item.id, version: item.updated_at, artistId: item.artist_id, start: localDateTimeValue(item.start_at, zone),
                end: localDateTimeValue(item.end_at, zone), reason: item.reason,
              }} />
            </details>
          </li>)}
        </ul> : <p className="text-sm text-muted">No blocked periods are configured for this selection.</p>}
      </section>
    </div>
    <section aria-labelledby="booking-settings" className="mt-6 space-y-4 rounded-xl border border-line bg-surface p-4">
      <h2 className="font-display text-2xl text-inverse" id="booking-settings">Booking settings</h2>
      <BookingSettingsEditor key={settings.updated_at} settings={{
        zone, events: settings.booking_event_types, map: settings.contact_map_url,
        retention: settings.customer_retention_days, notice: settings.customer_privacy_notice,
      }} version={settings.updated_at} />
    </section>
  </>;
}
