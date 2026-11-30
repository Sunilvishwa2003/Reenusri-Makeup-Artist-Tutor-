# Notifications and communication

DEV-010 extends the existing booking and enquiry outbox. Customer transactions write event metadata atomically, including the event identifier, related record, and scheduled delivery time when applicable. The server worker claims delivery jobs from PostgreSQL and resolves contact details and template variables when it prepares a send. The public booking and enquiry forms finish independently of provider availability.

## Events

| Source | Events |
| --- | --- |
| Booking | Request received, confirmed, declined, reschedule requested, cancelled, completed, and appointment reminder |
| Contact | General and makeup enquiry acknowledgement and administrator alert |
| Courses | Enquiry acknowledgement, admission confirmation, batch reminder, approved schedule change, and batch cancellation |
| Operations | In-app delivery alerts and provider verification issues |

Historical DEV-009 events are preserved and marked processed during migration. New booking and enquiry activity appears in each eligible active administrator’s inbox. Opted-in appointment and course reminders are created from the current schedule.

## Administrator workflow

Use **Notifications** to read inbox updates, filter by category or read status, open related records, and mark one or all notifications as read. The header bell refreshes every 30 seconds while the tab is visible.

Open **Notification settings** to enable channels and events, select active administrators, set the language and reminder intervals, and manage notification history retention. With no administrator recipients selected, all active administrators receive new in-app events. Administrator emails require an explicit recipient selection. Provider badges distinguish configuration, a successful read check, and an error.

Open a template by event, audience, channel, and language. Edit plain text and whitelisted variables. The sample preview uses fictional data. Restore Default removes that override and returns to the built-in English email template or disabled WhatsApp starter. Other email languages require a saved template. For WhatsApp, edit the approved Meta template name and the ordered variable mapping. Meta supplies the final copy.

## Consent and reminders

Public forms offer separate optional email, WhatsApp, and reminder choices. The first submission records those choices with the request. A retry retains the first recorded consent. Staff can record a customer’s withdrawal in the booking or enquiry detail. An existing or manually created record with no channel consent is ineligible for customer delivery.

The default reminder interval is 24 hours. Configure up to eight intervals of 1 to 168 hours. Appointment reminders use the confirmed timestamp. Course reminders require an active admission and a published, upcoming batch. A course batch stores a start date, so its configurable local dispatch anchor defaults to 09:00 in the site timezone. The reminder copy displays the approved batch date. Changing a schedule or cancelling a booking invalidates obsolete reminders. A send rechecks status and consent.

## Delivery history

Filter by channel, status or related reference to see masked destinations, attempt counts, and operational error codes. A successful provider API request yields **Provider accepted**. A signed delivery event yields **Delivered**. Signed callbacks are deduplicated and matched by provider message identifier. A qualifying temporary failure permits one manual retry following the automatic attempts. Ambiguous outcomes require review.

See [email setup](EMAIL_SETUP.md), [WhatsApp setup](WHATSAPP_SETUP.md), [scheduler setup](SCHEDULER_SETUP.md), and [testing](TESTING.md).
