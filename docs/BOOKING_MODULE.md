# Online makeup booking

## SPRINT-004 correction

Converted service or bridal enquiries are linked through `bookings.enquiry_id`. The enquiry editor, booking detail page and conversion route use this same field. The transaction records `enquiries.converted_booking_id`, and a repeat conversion is rejected.

At /booking, customers select published bookable services, optionally choose a published artist who offers all selected services, enter event and contact details, and review the request. Service and artist links accept validated slugs in the service and artist query parameters. The form displays a pending receipt and an RMB reference after the save commits. The approved WhatsApp number enables a voluntary follow-up link containing the reference.

## Review and schedule a request

1. Open **Bookings** in the admin dashboard. Search by reference, name, or phone. Use the service, artist, status, and event date filters to find a request. The summary counters show the whole booking queue.
2. Open the request. Review the selected services, preferred artist, event location, requirements, and consent. The services section shows names, prices and durations saved at submission. If all listed service prices are fixed, the request records their sum as a catalogue estimate. Enter the final amount only after approval.
3. Assign an eligible artist and enter the appointment start and end in the configured business timezone. Use a duration that covers the selected services and any additional time agreed with the customer. See [artist scheduling](AVAILABILITY_MANAGEMENT.md).
4. Select **Confirmed**, acknowledge the status change, and save. The database checks the proposed interval against hours, leave and other confirmed bookings. The appointment, status history, and notification event commit together. Accounts without active administrator access cannot manage the queue.
5. Use the call, email or WhatsApp links to follow up on the customer's request. The links open the relevant contact channel. Use the calendar to see confirmed schedules and requests awaiting confirmation.

## Status transitions

| Current | Allowed next status |
| --- | --- |
| Pending | Confirmed, reschedule requested, rejected, cancelled |
| Confirmed | Completed, cancelled, reschedule requested |
| Reschedule requested | Confirmed, cancelled, rejected |
| Completed, rejected or cancelled | Closed to scheduling and pricing changes. Private notes remain editable. |

An appointment can be completed after its end. Rejection, cancellation, and rescheduling require a reason. Requesting a reschedule releases the original slot for other confirmations. Check availability before reconfirming. The history records the administrator, reason, and time of each transition.

## Record an offline request

Select **Add manual booking** and choose the channel through which the booking was received. Record privacy consent only if it was explicitly obtained. Makeup service and bridal enquiries can also open the same form through **Convert to booking**. New offline and converted requests follow the same scheduling checks.

## Data and release

Apply the booking migration after DEV-008. Existing requests retain their stored fields, receive references, and appear in the new list. When previous records only have a status, their existing status is shown and the calendar requires actual timestamps for a scheduled entry.

Request and status changes prepare private notification events in the same transaction. The events carry record identifiers and timestamps. The notification worker uses explicit customer channel preferences and currently approved configuration. See the [notifications module](NOTIFICATION_MODULE.md).

Before release, confirm the event types, shared business timezone, artist assignments, working hours, approved prices and durations, booking terms, travel arrangements and privacy wording. Verify the workflow with the MongoDB test matrix documented in the README and record the result in the development log.
