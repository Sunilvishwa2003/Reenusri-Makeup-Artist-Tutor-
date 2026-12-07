export const notificationEvents = {
  booking_requested: "Booking requested", booking_confirmed: "Booking confirmed", booking_rejected: "Booking declined",
  reschedule_requested: "Booking reschedule requested", booking_cancelled: "Booking cancelled", booking_completed: "Booking completed",
  booking_reminder: "Appointment reminder", enquiry_received: "Customer enquiry", course_enquiry_created: "Course enquiry",
  course_admission_confirmed: "Course admission confirmed", course_batch_reminder: "Course batch reminder",
  course_batch_changed: "Course schedule changed", course_batch_cancelled: "Course batch cancelled",
} as const;
export type NotificationEvent = keyof typeof notificationEvents;

export const notificationCategories = {
  bookings: "Bookings", enquiries: "Enquiries", courses: "Courses", reminders: "Reminders", system: "System alerts", failures: "Delivery failures",
} as const;
export type NotificationCategory = keyof typeof notificationCategories;
export type NotificationChannel = "email" | "whatsapp";
export type NotificationAudience = "customer" | "admin";
export const notificationStatuses = {
  queued: "Queued", processing: "Processing", provider_accepted: "Provider accepted", delivered: "Delivered", failed: "Failed",
  retry_scheduled: "Retry scheduled", cancelled: "Cancelled", skipped: "Skipped", unknown: "Unknown",
} as const;
export type NotificationStatus = keyof typeof notificationStatuses;
export type ProviderCheckStatus = "unconfigured" | "unverified" | "verified" | "error";

export type AdminNotification = {
  id: string; event_id: string | null; recipient_id: string; event_type: string; category: NotificationCategory;
  title: string; reference: string | null; related_id: string | null; read_at: string | null; created_at: string; dedupe_key: string;
};

export type NotificationSettings = {
  id: string; email_enabled: boolean; whatsapp_enabled: boolean; in_app_enabled: boolean;
  disabled_events: NotificationEvent[]; admin_recipients: string[]; appointment_hours: number[]; course_hours: number[]; course_anchor: string;
  failure_alerts: boolean; preferred_language: string; retry_limit: number; retention_days: number;
  provider_checks: Partial<Record<NotificationChannel, { status: ProviderCheckStatus; checkedAt: string; configId: string }>>;
  created_at: string; updated_at: string;
};

export type NotificationTemplate = {
  id: string; event_type: NotificationEvent; audience: NotificationAudience; channel: NotificationChannel;
  name: string; subject: string | null; body: string; language: string; enabled: boolean; provider_template: string | null;
  provider_variables: string[]; created_at: string; updated_at: string;
};

export type NotificationDelivery = {
  id: string; event_id: string; event_type: NotificationEvent; reference: string | null; channel: NotificationChannel;
  admin_id: string | null; status: NotificationStatus; provider: "resend" | "whatsapp" | "mock" | null;
  masked_recipient: string | null; attempt_count: number; available_at: string; last_attempt_at: string | null;
  failure_code: string | null; simulated: boolean; manual_retry_used: boolean; created_at: string; updated_at: string;
};

export type NotificationDeliveryLog = { id: string; outbox_id: string; status: NotificationStatus; code: string | null; created_at: string }
export type NotificationConsent = {
  id: string; booking_id: string | null; enquiry_id: string | null;
  email_allowed: boolean; whatsapp_allowed: boolean; reminders_allowed: boolean; captured_at: string; revoked_at: string | null;
};

export function notificationRelatedHref(item: Pick<AdminNotification,"category"|"event_type"|"related_id">) {
  if (!item.related_id) return undefined;
  if (item.category === "failures") return "/admin/notifications?delivery=" + item.related_id + "#delivery-history";
  return item.event_type.startsWith("booking_") || item.event_type === "reschedule_requested"
    ? "/admin/bookings/" + item.related_id : "/admin/enquiries/" + item.related_id + "/edit";
}
