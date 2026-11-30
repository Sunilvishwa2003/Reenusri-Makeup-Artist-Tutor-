import { publicPages } from "@/lib/site";

export const bookingServiceQueryKey = "service";

export function getServiceBookingHref(slug: string) {
  const query = new URLSearchParams({ [bookingServiceQueryKey]: slug });
  return `${publicPages.booking.href}?${query}`;
}
