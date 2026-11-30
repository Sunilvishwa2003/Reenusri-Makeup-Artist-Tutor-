# Artist availability and calendar

## Set availability

1. Open **Availability**. Choose the artist and enter the start and end of a working day. The proposed timezone is Asia/Kolkata and can be changed in **Booking settings**.
2. Use **Effective from** and **Effective through** for rules covering a temporary period. Clear **Available during these hours** to configure an unavailable window. An unavailable rule takes precedence over a working rule during the same window.
3. Add start and end times in **Blocked periods and leave** for a one-time closure. The editor rejects blocks overlapping a confirmed appointment. Resolve the appointment with the customer first. Edit or remove existing rules and blocks from their expandable rows.
4. Open the calendar for the affected dates and verify the scheduled commitments. Working-rule edits apply to new confirmations. Previously confirmed appointments retain their scheduled times until an administrator changes their status.

## Calendar and conflicts

Choose the month, week or day view and filter by artist and booking status. Use **Today**, **Previous**, and **Next**, or select a date. Select a booking reference to open its details. Requests awaiting confirmation appear below the calendar. One-time artist blocks appear on their affected dates.

Working rules use local weekdays and wall-clock times. Confirmed schedules and blocked ranges are stored as timezone-aware timestamps. Changing the business timezone changes how existing timestamps display. Review scheduled records and working rules before making that change. Times skipped by daylight-saving transitions are rejected.

A confirmed appointment must have a published eligible artist, an explicit valid start and end, and an event date that matches the local appointment day. The appointment must fit one working interval and avoid unavailable overrides or leave. If catalogue durations are missing, enter the agreed duration through the appointment times. Schedule a same-day interval, including any time needed for travel or preparation.

Confirming appointments and editing availability acquire the same per-artist transaction lock. PostgreSQL also enforces a GiST exclusion constraint over the artist and half-open confirmed timestamp ranges. Appointments can meet at the end of one range. Pending and reschedule requests leave the time available.
