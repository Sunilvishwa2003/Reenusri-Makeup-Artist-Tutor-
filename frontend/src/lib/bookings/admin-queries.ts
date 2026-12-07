import "server-only";
import { z } from "zod";
import { bookingStatusSchema } from "@reenusri/shared/lib/validation/booking";
import type { BookingListResult, CalendarResult } from "@reenusri/shared/types/booking";
import type { MongoCmsClient } from "@/lib/mongo-cms";
import type { AdminSearch } from "@/lib/cms/admin-content";

export const bookingListSize = 15;

export function parseBookingFilters(search: AdminSearch) {
  return {
    q: typeof search.q === "string" ? search.q.trim().slice(0, 100) : undefined,
    service: z.uuid().safeParse(search.service).data,
    artist: z.uuid().safeParse(search.artist).data,
    status: bookingStatusSchema.safeParse(search.status).data,
    from_date: z.iso.date().safeParse(search.from_date).data,
    to_date: z.iso.date().safeParse(search.to_date).data,
    sort: z.enum(["event","name"]).safeParse(search.sort).data,
    page: Math.max(1, Math.min(10000, typeof search.page === "string" ? Number.parseInt(search.page, 10) || 1 : 1)),
  };
}

export async function getAdminBookingOptions(db: MongoCmsClient) {
  const [services, artists, settings] = await Promise.all([
    db.from("services").select("id,title,archived_at").order("title"),
    db.from("artists").select("id,title,archived_at,publication_status").order("title"),
    db.from("site_settings").select("*").maybeSingle(),
  ]);
  return {
    services: services.data ?? [], artists: artists.data ?? [], settings: settings.data,
    error: Boolean(services.error || artists.error || settings.error),
  };
}

export async function listAdminBookings(db: MongoCmsClient, filters: ReturnType<typeof parseBookingFilters>) {
  const response = await db.rpc("cms_booking_list", { p_filters: filters });
  return response.data as unknown as BookingListResult | null;
}

export async function getBookingCalendar(db: MongoCmsClient, from: string, until: string, artist?: string, status?: string) {
  const response = await db.rpc("cms_booking_calendar", { p_from: from, p_until: until, p_artist: artist, p_status: status });
  return response.data as unknown as CalendarResult | null;
}
