# Database schema

Migrations in `supabase/migrations/` create the schema, indexes, role policies, mutation functions and private media bucket. Application types live in `src/types/database.ts`.

| Tables | Responsibility |
| --- | --- |
| `admin_profiles` | Active administrator allow-list keyed to Supabase Auth user IDs |
| `categories` | Editable service and gallery groups with stable slugs |
| `services`, `service_packages` | Offerings, packages, optional prices and durations, booking visibility and SEO |
| `artists`, `artist_services`, `course_artists` | Artist biographies and many-to-many service and instructor assignments |
| `courses` | Training content, fees, eligibility, requirements, certification, SEO, enquiry and featured settings |
| `course_modules`, `course_topics` | Ordered syllabus with module-level publication |
| `course_batches`, `course_admissions` | Batch schedules and capacity, with separately recorded confirmations and cancellation history |
| `gallery`, `media_assets`, `media_uploads` | Gallery records, the private-file registry and the owner-scoped upload journal |
| `bookings`, `enquiries` | Private customer queues, including course references, consent, notes and enquiry status |
| `booking_services`, `booking_status_history` | Service names, prices and durations saved at request time, and an append-only status history |
| `artist_availability`, `artist_blocked_dates` | Recurring working rules with optional effective dates, and one-off timezone-aware blocks |
| `private.customer_notification_events` | Transactional booking and enquiry events with event type, record ID and timestamp |
| `notifications` | Per-administrator inbox and unread state |
| `notification_settings`, `notification_templates` | Channels, recipients, event controls, reminder timing, language and template overrides |
| `notification_outbox`, `notification_delivery_logs` | Channel jobs, processing leases, retry state, masked recipient metadata and delivery timeline |
| `notification_consents` | First submission channel preferences and recorded withdrawal |
| `private.notification_webhook_events` | Verified provider observations keyed by provider and deduplication identifier |
| `testimonials`, `faqs` | Consent-gated reviews and published course, academy, general, category or service FAQs |
| `homepage_sections`, `site_settings` | Editable section visibility and order, featured picks, and approved public settings |
| `service_catalogue_sources` | Private source title, import key, screenshot location and review flag |
| `audit_logs` | Actor, entity, record ID, event type and timestamp |

Content rows use UUIDs, timestamps, published or draft status, order and an optional archive timestamp. Media uses a generated object path as its key. The two assignment tables use composite keys.

Public access requires published and unarchived rows. An active review approval is also required for testimonials. Service visibility follows its category when assigned, and package visibility follows its parent service. Booking foreign keys restrict hard deletion of referenced services and artists. Archive retains those references. Category archive is blocked while current records are assigned, and permanent deletion requires clearing all remaining foreign keys.

CMS mutations run through allow-listed Postgres RPCs. Each record save and its relationship changes share a transaction. Updates lock the current row and check its version. The application validates input before calling the RPCs. Database constraints protect unique slugs, required relationships, accurate pricing, valid statuses and publication gates.

DEV-007 adds gallery slugs, a derived media type, an image thumbnail foreign key, and dimensions in the media registry. The `portfolio_items` query returns public projections in stable order under RLS. See [gallery data and storage](GALLERY_MODULE.md).

DEV-008 preserves legacy course pricing, duration, syllabus and schedule fields and backfills the corresponding structured fields when possible. A partial unique index permits one primary instructor per course. Course and batch foreign keys preserve historical enquiries and admissions. The syllabus save function locks the parent course and compares its revision before updating related records. Public queries filter unpublished or archived parent records and draft syllabus modules. `public_course_batches` exposes only public batch data and aggregate availability. Submission validates published course and batch relationships and returns a reference, with hourly counters kept in the private schema. The administrator-only enquiry workflow locks the batch before confirming a seat and records releases without deleting admission history. See the [courses module](COURSES_MODULE.md).

DEV-009 extends the existing bookings and enquiries tables. Existing single-service records keep their foreign keys and receive service snapshots when the related record exists. The request key and payload digest make fresh submissions retry-safe. A unique source enquiry relationship permits one converted booking per makeup or bridal enquiry. New customer tables use administrator-only read policies and controlled RPC writes. The per-artist lock and PostgreSQL range exclusion protect confirmation under competing requests. Intake, booking transitions, history and notification events share their respective transactions. See the [booking workflow](BOOKING_MODULE.md).

DEV-010 extends the existing event table with an idempotency key, due time, admission relationship and schedule version. Events fan out to at most one job per channel and recipient slot. The worker claims ready jobs using row locks and a unique lease token. It resolves and rechecks contact data at send time. Database updates scope read receipt changes to the authenticated administrator. The signed provider handlers store only normalized event IDs, message IDs, timestamps and outcomes. See [notifications](NOTIFICATION_MODULE.md).
# Cloudinary media metadata

MongoDB remains the system of record for media relationships. The `media_assets` collection retains the stable local `path` used by content records and, for Cloudinary assets, adds `provider`, `cloudinary_asset_id`, `cloudinary_public_id`, `secure_url`, `resource_type`, `delivery_type`, `format`, `version`, `uploaded_by` and `archived_at`. Media binaries are never stored as base64 in MongoDB.

`media_uploads` records the authenticated upload job and Cloudinary public ID until metadata verification completes. Existing GridFS records remain compatible while migration is manual.

