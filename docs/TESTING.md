# CMS testing

## Local quality checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Use `npm run typecheck` to generate route types before checking TypeScript. On Windows, configure npm to use Git Bash for the `npx` invocation when the workspace path contains an ampersand.

Lint, TypeScript and the production build passed. The production HTTP smoke test passed with blank and malformed Supabase configuration, protected admin redirects, legacy public pages, private media denial, and unknown service and course URLs.

## Database checks

Apply the migrations to an isolated database, run `supabase/seed.sql` twice, and check for 31 distinct import keys and service IDs. Edit a draft title between seed runs to confirm the seed preserves edits.

Run `supabase/tests/DEV006.sql` against a seeded local or staging database using the SQL Editor or `psql`. The script opens a transaction and rolls back its test data. It checks role isolation, denial of anonymous writes, duplicate slugs, stale edits, relationships, catalogue review, archival, references, media visibility, settings, queue statuses, and audit events. The migrations, seed replay and rollback tests passed in embedded PostgreSQL with fixture Supabase schemas.

```bash
psql "$DEV_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/DEV006.sql
```

## Browser checks

Chrome used an isolated Next.js instance with embedded PostgreSQL and simulated Supabase HTTP endpoints. It verified sign-in, invalid credentials, logout, protected navigation, dashboard counts, and viewport widths of 320, 375, 768, 1024, and 1440 px. Checks covered category, artist, service and course creation, duplicate feedback, service editing and publication, a 404 after unpublishing, archive and restore, and booking preselection.

Chrome also verified invalid image rejection, optimized image upload, gallery publication and removal, homepage and settings updates, and booking and enquiry status changes. An isolated production-mode run verified on-demand public service and course routes. Image helper checks covered WebP conversion, output dimensions and metadata removal.

## Live Supabase acceptance

1. Provision a staging administrator and a non-admin Auth user. Verify valid and invalid sign-in, logout, session refresh, disabled membership, password recovery email delivery and reset.
2. Confirm unauthorized API requests cannot read private content, list customer records, invoke mutations, or download unpublished media.
3. Test content creation, editing, publication, unpublication, archival, restoration and deletion with actual Supabase. Check joined artists and courses, duplicate slugs, order changes and the effect of changing a category.
4. Upload approved test images and videos, reject a wrong signature and an oversized upload, and verify signed previews, public visibility, and shared-file removal protection.
5. Compare the administrator view with a signed-out tab. Verify homepage and settings edits on the public pages, the booking preselection and 404s for draft or unknown slugs.
6. Check keyboard use and mobile layout, private response caching, and recovery logs on the deployment target.

The hosted Supabase project, email delivery and deployment platform were unavailable in this workspace. Run these acceptance checks before launch.

## Portfolio and gallery

DEV-007 passed lint, TypeScript and the production build. Embedded PostgreSQL verified the new migration, retention of existing gallery records and edited category names, RLS, thumbnail publication, safe deletion, exclusive upload claims and cleanup. Run `supabase/tests/DEV007.sql` on an isolated database to repeat the SQL tests.

Chrome verified the public portfolio and admin workflows with simulated Supabase Storage and Auth and embedded PostgreSQL. The checked widths were 320, 375, 390, 768, 1024 and 1440 px. Tests covered published-only visibility, category and service search, incremental loading, keyboard focus, WebM playback, upload validation, cancellation and retry, database and Storage error handling, asset replacement, archive and restore, and publication updates on related pages.

Apply the migration and repeat signed upload, playback and privacy checks on the client's Supabase project before releasing the gallery. [Gallery module](GALLERY_MODULE.md)

## Makeup academy

DEV-008 passed lint, TypeScript and the production build. All project migrations and the rollback suites for DEV-006, DEV-007 and DEV-008 passed in embedded PostgreSQL. Legacy course fields and existing data survived the upgrade. DEV-008 covers instructor relationships, module and topic edits, syllabus revisions, invalid dates, unpublished records, anonymous privacy checks, consent, stable references on retry, rate limiting, seat capacity and admission history.

```bash
psql "$DEV_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/DEV008.sql
```

Production smoke checks passed with Supabase unset. The course directory displayed its empty state, unknown course details returned HTTP 404, the course contact page showed enquiries as unavailable, and the admin course list redirected to sign-in.

Chrome checked the directory, course details, course contact form, admin course editor, syllabus editor, batch editor and enquiry editor at 320, 375, 390, 768, 1024 and 1440 px on a production build with simulated Supabase. The checks found no horizontal overflow. The browser verified navigation, keyboard operation of the syllabus, cover image rendering, public filters, empty and failed listings, administrator sign-in, warnings for unsaved edits, and draft and archived course 404s. It also verified batch editing, course and batch preselection, invalid enquiries, reference receipt after a successful save, failure feedback with no saved enquiry, and releasing a confirmed seat.

A focused development-mode Chrome run verified course cover upload and replacement through the shared media library, admin search, level and status filters, sort order, pagination and confirmed permanent deletion of an unreferenced draft after archive.

Repeat the end-to-end course workflow on staging once the migration is applied. Use two concurrent administrator sessions to compete for a final seat, verify that only one confirmation commits, and verify authenticated views, approval gates and media access on the hosted service. [Courses module](COURSES_MODULE.md)

## Booking and customer enquiries

All five migrations and the DEV-006 through DEV-009 rollback tests passed in embedded PostgreSQL with btree_gist enabled. DEV-009 verified published-service and eligible-artist checks, service price and title snapshots, duplicate retries, assigned artist hours and leave, the confirmed-range exclusion constraint, rejecting a conflict, releasing a slot on reschedule, cancellation, completion, and historical record protection. It also covered status history, one linked conversion per enquiry, private RLS, consent, shared rate limits, and transactional notification events.

An upgrade check preserved an existing confirmed booking, its event date, service name and price, and the previous enquiry message. Lint, TypeScript, and the production build passed. With the backend unset, production smoke checks verified the booking and enquiry fallback messages and redirection from each protected route to administrator sign-in.

```bash
psql "$DEV_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/DEV009.sql
```

Chrome tested the booking wizard, contact forms, admin booking list and detail, calendar, availability, and enquiry queue with local simulated Supabase Auth and Storage and embedded PostgreSQL. No document-level horizontal overflow appeared at 320, 375, 390, 768, 1024, or 1440 px on the checked screens. The checks covered keyboard step navigation, multiple services, preselection, invalid selections and dates, recoverable save failure, manual booking, availability, rescheduling, cancellation, calendar filters, general and service enquiries, the existing course form, status and private notes, and linked conversion.

Two concurrent browser submissions against the local fixture resulted in one confirmation and one rejected overlap. The embedded database serialized its transactions. This check exercises the application workflow and the exclusion constraint. Independent PostgreSQL sessions on staging still need verification.

On staging, configure approved artist hours and create two pending requests for the same eligible artist and overlapping times. Submit confirmation for both from independent administrator sessions. Check that one confirmation commits and the other remains pending. Verify the displayed business timezone, Auth, signed media access, and protected booking and enquiry reads. Use isolated fixture customer records. See the [booking guide](BOOKING_MODULE.md) and [availability guide](AVAILABILITY_MANAGEMENT.md).

## Notifications

All seven migrations and the DEV-006 through DEV-010 SQL suites passed in embedded PostgreSQL. DEV-010 includes first-submission consent, idempotent intake, private inboxes, mark one and all as read, settings and template validation, appointment and batch scheduling, cancellation and reschedule invalidation, exclusive claims, expired leases, retry backoff, and deduplicated or asynchronous provider observations.

```bash
node --test scripts/notifications.test.mjs
psql "$DEV_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/DEV010.sql
```

The six unit tests passed with injected responses only. Checks cover missing recipient data, missing provider credentials, safe rendering, required values, Meta positional mappings and approval, idempotency headers, ambiguous and permanent errors, and exact-byte signature checks.

Chrome verified the public opt-in form, admin inbox and settings pages at 320, 375, 390, 768, 1024, and 1440 px. The test found no document-level horizontal overflow on those screens. Loopback API checks verified unauthorized requests, simultaneous worker calls, masked simulation, signed callback handling, and duplicate events. Embedded PostgreSQL serialized database transactions. Repeat the exclusive lease test with independent sessions on staging.

Lint, TypeScript, and the production build passed. The production smoke test with provider variables unset verified public booking and contact, administrator sign-in redirects, and denial of unsigned cron and webhook requests.

Real provider delivery acceptance is pending. Prepare an isolated staging fixture with explicit recipient authorization, confirm approved sender and template configuration, run the scheduler, and verify actual provider acceptance followed by its signed delivery callback. See [email setup](EMAIL_SETUP.md), [WhatsApp setup](WHATSAPP_SETUP.md), and [scheduler setup](SCHEDULER_SETUP.md).
