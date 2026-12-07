export const bookingStatuses = {
  pending: "Pending", confirmed: "Confirmed", reschedule_requested: "Reschedule requested",
  rejected: "Rejected", cancelled: "Cancelled", completed: "Completed",
} as const;

export type BookingStatus = keyof typeof bookingStatuses;

export const bookingTransitions: Record<BookingStatus, readonly BookingStatus[]> = {
  pending: ["confirmed", "reschedule_requested", "rejected", "cancelled"],
  confirmed: ["reschedule_requested", "cancelled", "completed"],
  reschedule_requested: ["confirmed", "cancelled", "rejected"],
  rejected: [], cancelled: [], completed: [],
};

export const offlineSources = {
  whatsapp: "WhatsApp", phone: "Phone", instagram: "Instagram", walk_in: "Walk-in", other: "Other",
} as const;

export type OfflineBookingSource = keyof typeof offlineSources;
export type BookingSource = "website" | OfflineBookingSource;

export const enquiryTypes = { general: "General enquiry", service: "Makeup service enquiry", bridal: "Bridal makeup enquiry",
  course: "Course admission enquiry", other: "Other enquiry" } as const;
export type EnquiryType = keyof typeof enquiryTypes;

export interface BookingServiceOption {
  id: string;
  name: string;
  slug: string;
  priceInr: number | null;
  priceType: "fixed" | "from" | "enquire";
  coverImage: { src: string; alt: string } | null;
}

export interface BookingArtistOption { id: string; name: string; slug: string; serviceIds: string[] }

export interface BookingListItem {
  id: string; booking_reference: string; customer_name: string; event_date: string | null;
  status: BookingStatus; created_at: string; assigned_artist: string | null; services: string[];
}

export interface BookingListResult {
  rows: BookingListItem[];
  count: number;
  stats: Record<"total" | "pending" | "confirmed" | "upcoming" | "completed" | "cancelled", number>;
}

export interface CalendarItem {
  id: string; booking_reference: string; status: BookingStatus; event_date: string | null;
  scheduled_start_at: string | null; scheduled_end_at: string | null; artist: string | null;
}

export interface CalendarBlock { id: string; start_at: string; end_at: string; reason: string | null; artist: string }
export interface CalendarResult { appointments: CalendarItem[]; unscheduled: CalendarItem[]; blocks: CalendarBlock[] }
