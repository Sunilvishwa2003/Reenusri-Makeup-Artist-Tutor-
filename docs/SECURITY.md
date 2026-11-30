# CMS security

- Supabase Auth verifies sessions using the SSR cookie adapter. The Next Proxy refreshes admin cookies. Server Components, Server Actions and private media routes verify the current user and active `admin_profiles` record before touching administrative data. The app has no registration form. The Supabase project must disable sign-ups.
- PostgreSQL RLS isolates drafts, unpublished content, catalogue source notes, audit logs and customer records. Public pages use a dedicated anonymous client that never inherits administrator credentials. The notification worker uses a separate server-only Supabase credential.
- Direct content writes are revoked for app roles. CMS RPCs check administrator membership, restrict tables and editable fields, safely quote dynamic identifiers, and run related updates atomically. Audit logs record change metadata without copying customer details.
- Next.js POST Server Actions enforce their origin checks. Use the same approved HTTPS origin for the app, Auth configuration and email recovery redirects. The Auth provider handles rate limits for sign-in and recovery.
- Zod validates form values. Public components render plain text. Social links must use HTTPS and phone links use validated numbers. Database errors give actionable feedback without returning queries, secrets or customer information.
- Media uploads require admin access, generated paths, file type and signature checks, and limits on file and batch size. Uploaded still images are decoded and converted to web-sized WebP files without the original metadata. The bucket is private. Storage policy exposes signed URLs for assets linked to published records. An issued URL can remain usable for up to 90 seconds after unpublishing. Foreign keys prevent removal while any record uses the file.
- Gallery uploads use a second private bucket for unverified bytes. A signed transfer is bound to one path. Owner-scoped tickets and atomic registration protect draft creation and give administrators a way to reconcile expired uploads. [Gallery security and cleanup](GALLERY_MODULE.md)
- For production, confirm HTTP-only secure session cookies, private admin responses at the CDN, recovery delivery, anonymized logging, limited account provisioning and the database and Storage policies on the intended Supabase project.

## Booking and enquiry intake

- Public request RPCs accept only validated fields and eligible relationships. They return an opaque receipt reference after enforcement of uniqueness and successful persistence. A receipt is used for customer correspondence. Private reads and updates require an active administrator session and the database checks membership independently.
- A hidden form field traps simple spam. Bookings and general enquiries share a database limit of five new requests per normalized phone and 120 overall per hour. Phone counter keys are hashed and old counters are cleared on new intake. Requests use a random key and payload fingerprint for safe retries. Course intake keeps its existing validation and policy.
- The calendar, schedule rules, internal notes, customer details, and status history use private read policies. Private notification events hold identifiers, timestamps and event types. WhatsApp follow-up text includes the reference where applicable.
- Enter the approved retention period and privacy wording in Booking settings. Review requests against that policy before any approved redaction or cleanup. See [booking and contact security](BOOKING_MODULE.md).

## Notification delivery

- Active administrators can read their own inbox and manage settings. Customer channel consent, the notification outbox, and delivery history use administrator-only read policies. Worker RPCs require the server-role credential. An authenticated cron call uses a separate bearer secret and returns aggregate counts.
- Captured channel choices remain tied to the corresponding request. The worker rechecks consent, current schedule, dispatch settings, and the recipient immediately before sending. Existing intake rate limits cover transactional events, and retries preserve original consent.
- Resend and Meta callbacks verify signatures over bounded original request bytes. Resend validates the signed timestamp. Meta checks the configured business and phone identifiers. Verified events store normalized identifiers, statuses and times. Logs use masked destinations and predefined failure codes.
- Email text and template variables are escaped. WhatsApp checks the approved Utility template and positional mapping. Template previews run in a sandboxed frame with sample data. Mode and exact-recipient gates control authorized test sends. See [notification operation](NOTIFICATION_MODULE.md).
