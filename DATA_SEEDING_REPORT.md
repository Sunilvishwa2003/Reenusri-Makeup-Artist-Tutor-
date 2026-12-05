# Database seeding report — 2026-12-05

## Scope and safety

The existing Express/MongoDB CMS was seeded on the dedicated loopback replica set at `127.0.0.1:37426`, database `reenusri_dev`, and on the explicitly requested Atlas database `reenusri_staging`. Both runs used `NOTIFICATIONS_MODE=off` and GridFS. No production database was used. The script accepts only the loopback development database or an Atlas staging host and database confirmed through `SEED_STAGING_HOST` and `SEED_STAGING_CONFIRM`; it refuses other targets, notification modes and media providers. It creates records with deterministic IDs, `_demo_key`, `demo_content: true`, and `demo_version: reenusri-demo-v2`. Content is labelled **Demo**, and all prices, curricula and dates are illustrative. Demonstration testimonials remain drafts with `is_approved: false`.

The CMS collections are defined in `backend/database.ts`. The seeded modules and relationship collections are listed below. Other existing collections support credentials, sessions, rate limiting, audit logs, media grants/uploads, notification delivery and consent, admissions, and catalogue synchronization; those are operational or customer-owned records and were not bulk seeded. `site_settings`, `notification_settings`, and the eight fixed `homepage_sections` are singletons/configuration and were preserved without overwriting client fields.

## Records present in each seeded database

| Collection | Version 2 demo records |
| --- | ---: |
| `categories` (15 service, 15 gallery) | 30 |
| `artists` | 15 |
| `services` | 15 |
| `artist_services` | 15 |
| `courses` | 15 |
| `course_artists` | 15 |
| `course_batches` | 15 |
| `course_modules` | 15 |
| `course_topics` | 15 |
| `gallery` | 30 |
| `service_packages` | 15 |
| `testimonials` (all draft, unapproved) | 15 |
| `faqs` | 15 |
| `artist_availability` | 15 |
| `artist_blocked_dates` | 15 |
| `bookings` | 15 |
| `booking_services` | 15 |
| `booking_status_history` | 31 |
| `enquiries` (15 general, 15 course) | 30 |
| `media_assets` (GridFS WebP) | 50 |

The 50 images are distinct labelled WebP variants made from five existing repository demonstration images. Each is 900 × 1125 pixels with a filename, title, MIME type, dimensions and alt text. Image-supported categories, artists, services, courses, packages, gallery items and draft testimonials reference these assets. The repository does not document the source images' reuse licences, so these images remain **demonstration material** pending provenance and client approval. They are not independent client portfolio photographs.

## Commands and configuration

For the local replica set, use `.env.local` as described in `docs/MONGODB_CMS.md`:

```powershell
npm.cmd run seed:dry-run
npm.cmd run seed
npm.cmd run seed:verify
npm.cmd run seed:reset
```

`SEED_RECORD_COUNT` sets the per-module base count from 15 to 100. Gallery uses at least twice that count; media uses at least 50 assets. `seed:demo` remains an alias for the seed command. The dry run validates and reports planned inserts without writing. Repeated seeds insert only missing version 2 keys. Reset deletes only version 2 demo records, refuses deletion when a non-seed record references seeded content, and keeps media still referenced by any record. It does not remove earlier `reenusri-demo-v1` records.

For Atlas staging, supply the URI through an ignored local environment file or deployment secret, set `MONGODB_DATABASE=reenusri_staging`, `MONGO_STAGE=staging`, `NOTIFICATIONS_MODE=off`, `MEDIA_STORAGE_PROVIDER=gridfs`, `SEED_STAGING_HOST` to the exact Atlas hostname, and `SEED_STAGING_CONFIRM=reenusri_staging`. Run dry run before seed and verify afterward. Staging reset is disabled. The temporary credential file used for this run was removed; no URI or password was committed.

## Verification results

- Dry run planned the table counts above. The first seed created them; the second seed reported zero new records. `seed:verify` checked all target counts, registered GridFS files, and defined collection references.
- On Atlas staging, the pre-write check found one existing `site_settings` record and eight `homepage_sections`, with zero records in the main content, booking, enquiry and media collections. The staging dry run planned the same counts; the first seed created them, the second added none, and `seed:verify` passed counts, relationships and GridFS checks. Existing singleton records were preserved.
- Reset removed only version 2 records and 50 unreferenced GridFS files. A temporary non-seed FAQ referring to a demo service caused reset to refuse before any deletion; after removing that fixture, reset and reseed succeeded. Non-version-2 counts stayed the same across reset and reseed: categories 2, artists 2, services 1, courses 1, gallery 3, testimonials 1, FAQs 1, site settings 1, homepage sections 8, administrator profiles 1.
- `npm.cmd run test:unit`: 5 passed. `npm.cmd run test:mongo` on a disposable replica set: 22 passed, 1 browser case skipped. `npm.cmd run typecheck`, `npm.cmd run lint`, and `npm.cmd run build` passed after the final implementation.
- The Express public API returned seeded published categories, artists, services, courses, batches, gallery items, packages and FAQs. At 390px, browser visits to `/`, `/services`, a seeded service detail, `/courses`, a seeded course detail, `/portfolio`, `/about`, `/booking`, `/contact`, and `/testimonials` all returned HTTP 200. Sampled service, course and portfolio images had no broken loaded images. A temporary administrator opened seeded service, course, gallery and booking pages, and the seeded service edit form displayed its saved title. Admin services had no horizontal overflow at 390px or 1280px. The temporary administrator and sessions were removed.
- The optional full isolated MongoDB browser acceptance case timed out at its 220-second limit in this run. Its 22 non-browser cases passed. This report does not claim a full admin CRUD, filtering, pagination, form submission, empty/loading/error-state or all-viewport browser pass.

## Unsupported or limited modules

There is no separate homepage slide, before/after transformation, offers/promotions, certification/achievement, or blog-post collection. The eight homepage sections are fixed; artist certifications and achievements are text fields and were left empty to avoid unverified claims. Service activation is represented by publication and booking availability, not a separate active flag. Demonstration bookings cover pending, confirmed, completed and cancelled states; enquiries cover new, contacted and resolved; batches cover upcoming, open, in-progress and completed. No real notification delivery was enabled.

The existing singleton website settings were preserved rather than filled with fictional contact details. The staging database now contains published records explicitly labelled as demonstration content. Client-approved copy, image rights, offerings, prices, contact information, testimonials and claims are required before any production publication.
