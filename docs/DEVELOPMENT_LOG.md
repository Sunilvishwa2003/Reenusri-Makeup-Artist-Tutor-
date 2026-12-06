# Development log

## 2026-12-03 — FIX-003A-02A closure

- Category lifecycle completed: generated create, native validation, edit/save/reload, MongoDB persistence, publish/unpublish, archive/restore-as-draft/republication, and public `/services` filtering across each applicable state.
- Final evidence: lifecycle 3/3 passed (56.8s, zero retries, exit 0); visual smoke 4/4 (26.9s); CMS E2E 1/1 (4.0s); GridFS E2E 1/1 (3.8s); TypeScript, ESLint and `git diff --check` passed.
- FIX-AUTH-001 remains open: prior stability 2/3; latest 3/3 and regression passed; failure not reproduced and no speculative authentication change made.

## 2026-12-03 — FIX-003A-01R

- The independent homepage browser workflow passed. It signed in via the rendered administrator UI, edited hero heading, copy and CTA, selected generated GridFS media, saved the actual form, asserted MongoDB persistence, reloaded the editor, and confirmed the published content on `/`.
- Corrected the fixture administrator lookup from `admin_profiles` to `admin_credentials`; administrator profiles do not store the email address used by the generated fixture.
- Fresh regression: visual smoke 3/3, CMS E2E 1/1, GridFS E2E 1/1, typecheck, lint and `git diff --check` passed. Cloudinary remains disabled and was not executed.

## 2026-12-03 — Independent E2E recovery

- Replaced the previously skipped CMS and GridFS Playwright placeholders with disposable-replica-set Express workflows. `npm run test:e2e:cms` passed 1/1 for authentication, draft privacy, publishing, archiving and MongoDB persistence. `npm run test:e2e:gridfs` passed 1/1 for generated WebP metadata/storage, authenticated signed retrieval and safe GridFS deletion.
- Diagnosed the runner completion failure as fixture HTTP keep-alive sockets combined with delayed Windows child-process exit events. Fixture cleanup now closes only its own listener sockets and bounds the test-owned `mongod` process event wait.
- `npm run test:e2e:smoke`, `npm run lint`, `npm run typecheck`, `npm run build`, and `git diff --check` passed. Generated Playwright reports are ignored by lint and Git.
- Cloudinary remains not currently verified by the new independent suite. Its command now fails explicitly until a release owner authorizes generated external asset creation and configures `CLOUDINARY_E2E=1` with server-only Cloudinary credentials. No client Cloudinary assets were accessed.

## 2026-12-02 - AUDIT-002

- Audit-only review: no application source/configuration changes.
- Current typecheck, lint, unit (2/2), isolated MongoDB (22 passed/1 browser skipped) and `git diff --check` passed.
- Browser/CMS matrix remains blocked by the unreported browser-runner completion; production is not ready.

## 2026-12-02 - SPRINT-005 security foundation

- Added hashed, rate-limited, short-lived, single-use administrator recovery tokens with session revocation after a successful reset.
- Added recovery request/reset pages. Delivery remains unavailable until a reviewed email adapter is configured; the trusted CLI reset remains available.
- Added transactional idempotent notification outbox records for intake events and disabled-provider environment placeholders.

## 2026-12-02 - SPRINT-004 administrator workflow corrections

- Removed the stale settings notification link that targeted a removed route.
- Added `site_settings.business_description`, administrator editing and conditional public-footer rendering.
- Normalized conversion UI/type references to persisted `bookings.enquiry_id`.
- Added isolated MongoDB tests for settings persistence, one-time conversion, source links, duplicate prevention and notification read state.
- Validation: lint PASS; typecheck PASS; unit PASS (2/2, existing Node module-type warning); Mongo non-browser suite PASS (21/21); production build PASS; `git diff --check` PASS.
- Browser-enabled reruns reached server-side checks but did not emit a final browser completion line in this terminal session; retained as follow-up rather than claimed as pass.

## 2026-12-02 - SPRINT-UI-003 local regression

- Added disposable browser workflows for booking and general enquiry, including persistence and administrator queue visibility.
- Fixed partial CMS service records with missing `inclusions` arrays and remediated axe-reported service-card/category contrast.
- GridFS/browser and guarded Cloudinary/browser suites each passed 21/21; no real records or production uploads were used.

## 2026-12-02 - SPRINT-UI-002 partial implementation

- The project owner excluded Stitch from this sprint. Stitch was not invoked; historical discovery evidence remains in the MCP report and Stitch is not applicable to SPRINT-UI-002 acceptance.
- Reused MotionSites `find_designs` and `search_prompts` for premium gallery, portfolio, booking and editorial concepts. Returned IDs `rare-gallery`, `nature-portfolio`, `experiments-gallery`, `beauty-studio`, `luxury-editorial-ecommerce-design` and `travel-booking` informed local component refinements only. No external code, media, Studio project or paid action was used.
- Node REPL verified hero 900ms, reveal 700ms, card 300ms, image 700ms and menu 220ms transitions are inside the selected 150-1000ms lightweight range. No animation dependency was added.
- Added shared editorial card/image interactions across service, package, course, portfolio and testimonial cards; a refined inner-page banner; visible portfolio loading state; form success/error entrances; and short course-accordion feedback. All content remains CMS driven.
- Improved collapsed administrator navigation: desktop collapse now exposes icon-only labelled links instead of hiding the navigation. Existing mobile navigation, authentication, authorization and protected routes remain unchanged.
- Expanded the disposable MongoDB browser fixture to check published service detail, course detail, booking and contact routes at desktop containment, plus collapsed-sidebar navigation to Services. The first GridFS run encountered a transient protected-media `ECONNRESET` before new assertions; the immediate rerun passed 21/21 in 89.4134574 seconds. The guarded Cloudinary run passed 21/21 in 76.3053245 seconds, reported a generated 8x8 hero at 390px as 635ms and 395 bytes, and cleaned generated assets. Normal storage remains GridFS; Cloudinary uploads remain disabled.
- Final checks passed: `npm run typecheck`, `npm run lint`, `npm run test:unit` (2/2; existing non-failing module-type warning), isolated GridFS/browser `npm run test:mongo`, guarded Cloudinary/browser `npm run test:mongo`, and the final normal-environment `npm run build`.
- SPRINT-UI-002 is **PARTIALLY COMPLETE**. Full public/admin workflow redesign, manual accessibility work, representative performance benchmarks, staging UAT and client content approval remain release gates.

## 2026-12-02 - SPRINT-UI-001 partial implementation

- Selected the Luxury Bridal Editorial direction and documented the local design and motion foundations. MotionSites references informed the image-led service-category treatment. Stitch was registered but required authentication, so it returned no project, screen, preview, specification, or export identifiers; no Stitch output is claimed.
- Refined the CMS-driven homepage hero, sticky public header, service category filters, portfolio lightbox entrance, public footer, branded not-found/error states, and administrator overview links and headings. Published category images now render through the existing controlled public media route; draft categories and their media remain private. The supplied studio address is retained as the footer fallback. No production records, real client images, authentication rules, Express contracts, provider configuration, or release settings were changed.
- Corrected two defects found by the browser sweep: legacy artist records without optional list fields no longer cause the About page to fail, and the route-group loading boundary was removed because it caused streamed not-found responses to return HTTP 200. Unknown public URLs now return HTTP 404 in the regression suite.
- The isolated GridFS/browser run passed 21/21 in 40.2056921 seconds. It used a generated disposable MongoDB replica-set fixture and covered the new category presentation at 320, 375, 390, 768, 1024, 1440, and 1920 pixels, a public/admin route overflow sweep at 320, 768, and 1440 pixels, keyboard Escape/focus restoration, reduced motion, selected axe rules for the service-filter section, private/published media behavior, and Express/Next.js restart persistence.
- The separately authorized Cloudinary-enabled browser run passed 21/21 in 65.9064118 seconds. It used generated temporary assets and the existing test-only controls, reported a generated 8x8 hero at 390 pixels as 501 ms resource duration and 395 bytes transferred, and cleaned the fixture asset. The normal application configuration remains GridFS with Cloudinary uploads disabled.
- After the final semantic not-found/footer correction, the complete isolated GridFS/browser suite was run again against the final UI code and passed 21/21 in 118.2767682 seconds. Test ports were closed and no `mongo-test-*` fixture directory remained.
- Final checks passed: `npm run lint`, `npm run typecheck`, `npm run test:unit` (2/2), and `npm run build`. The unit command retained its known non-failing Node module-type warning. The final build was regenerated without the isolated test-origin override.
- The generated screenshots in `.npm-cache/ui-001` are integration evidence only; the service image contains generated noise and there is no equivalent before baseline. No Lighthouse, LCP, CLS, INP, assistive-technology, exhaustive dialog/form, or client-content UAT claim is made.
- SPRINT-UI-001 is **PARTIALLY COMPLETE**. Stitch design generation, complete per-page and per-workflow redesign, representative performance benchmarking, exhaustive accessibility/browser testing, and client visual approval remain open. No commit, push, deployment, paid subscription, or production cutover was performed.

## 2026-12-02 — Media checklist follow-up

- Hardened cleanup against mismatched owner/upload paths, unknown provider identifiers, paths shared by other uncleaned upload jobs and lost cleanup reservations.
- The isolated GridFS dashboard suite tested corrupted JPEG, PNG and WebP files, PDF files renamed as images, a MIME mismatch, invalid output dimensions, and a throttled upload. It then published the generated image, stopped and restarted separate Express and Next.js processes, and rechecked public image decoding, admin preview and session persistence.
- The final GridFS/browser suite passed 21/21, and a separate Cloudinary-enabled browser suite passed 21/21; both used isolated MongoDB fixture databases and generated media. The normal local build was regenerated after the test-only CSP build. Lint, typecheck, build and the two unit tests passed.
- Added isolated tests for concurrent finalization and deletion, invalid replacement, simulated provider deletion failure with retry, and simulated interrupted deletion after provider confirmation. These do not substitute for actual MongoDB failure injection or a complete provider cutover restart test.
- Test-only GridFS browser runs require `MONGO_TEST_BACKEND_PORT` and a matching `MONGO_API_ORIGIN` when building Next.js, so the existing content security policy permits the isolated Express endpoint. Do not change the production provider or production build settings to run these tests.
- SPRINT-002R remains partial: full provider orphan inventory, pagination, actual database failure injection, remaining concurrency cases and complete Cloudinary rollback/restart verification remain open. Category-image presentation remains a future design decision.

## 2026-12-02 — Sprint 002R partial media recovery

- Added an administrator reconciliation dry-run and explicitly confirmed cleanup with a grace period, reference checks, leases, provider confirmation, audit records and per-item outcomes.
- Added isolated tests for concurrent cleanup, a service image attach/delete race, and stopping and restarting the Express listener. The full browser restart journey and failure-injection matrix remain outstanding.
- Added Express-side decoding and dimension verification for GridFS image output; a forged corrupt output is rejected before a media record is created. Added a browser check of the reconciliation panel and its protected-item message.
- Verified after the changes: `npm run lint`, `npm run typecheck`, `npm run test:unit` (2 passed), `npm run build`, and the isolated browser/Cloudinary-enabled `npm run test:mongo` (18 passed, 0 failed, 0 skipped). The initial sandboxed browser run failed with a network access error; the network-enabled rerun passed. Generated Cloudinary fixtures returned confirmed cleanup results and no disposable `mongo-test-*` directories remained. The browser test includes dashboard uploads, private/public delivery, the maintenance-panel dry run, existing GridFS access and isolated provider rollback, but not the full restart or failure-injection matrix.
- Production provider configuration and client data were not changed. See [SPRINT-002R report](SPRINT-002R_IMPLEMENTATION_REPORT.md) and [recovery report](MEDIA_FAILURE_RECOVERY_REPORT.md).

## 2026-11-30 — Mongo-only CMS cleanup

- Removed the retired database, authentication, storage, SQL migration, fixture, worker and documentation paths.
- Replaced the former client compatibility layer with a local Mongo CMS client that calls the Express API and GridFS signed-grant endpoints.
- Removed the retired dependencies from `package.json` and `package-lock.json`.
- Retained Mongo-backed administrator sessions, public CMS reads, content editing, bookings, enquiries, in-app notifications, GridFS media and optional disabled Cloudinary support.
- Removed unavailable external-notification settings, provider webhooks and scheduler routes rather than presenting unsupported controls in the dashboard.
- Verified: `npm run lint`, `npm run typecheck`, `npm run test:unit`, and `npm run build` passed.
- `npm run test:mongo` passed all 13 non-browser integration tests against a temporary loopback MongoDB 8.2 replica set. The suite created a generated test database, cleaned it up after completion, and did not use client data.
- The explicit browser opt-in run (`MONGO_TEST_BROWSER=1`) passed all 14 tests: it covered authenticated sign-in, protected media access, Settings and Enquiries navigation, homepage publication, public rendering at narrow and wide widths, and sign-out. The fixture database and temporary MongoDB files were removed afterward.
- Cloudinary's live read-only credential ping passed. The configured active media provider remains GridFS; Cloudinary uploads remain deliberately disabled until an approved provider cutover and production media test are scheduled.

## Follow-up

- Create and approve the production runbooks for MongoDB/GridFS backups, restores, monitoring and deployment before release.
- Keep Cloudinary uploads disabled until an approved provider cutover and a production-safe media test are complete.

## 2026-11-30 — Sprint 002 CMS and media management

- Added configurable mobile hero, course banner, package cover, branding logos, favicon, sharing/fallback image, and About/Booking/Contact banners; each is registered in the central media reference list.
- Added responsive public rendering for the new fields and expanded the Media Library with search, provider/state filters, usage counts, and safe bulk deletion.
- Added a branding-reference regression proving public visibility only while assigned and permanent-deletion protection while any branding field remains referenced.
- Ran `npm run lint`, `npm run typecheck`, `npm run test:unit` (2 passed), and `npm run build`; all passed. The unit command emitted a non-failing Node module-type warning.
- Ran `npm run test:mongo` with `MONGO_TEST_BROWSER=1`, `CLOUDINARY_UPLOAD_TEST=1`, and `CLOUDINARY_DELIVERY_TEST=1` against a disposable loopback replica set: 15 passed, 0 failed, 0 skipped.
- The guarded Cloudinary workflow created and cleaned generated JPEG, PNG, and WebP assets only. It verified multi-file queueing, cancellation/retry, metadata persistence, private preview, publication, responsive hero delivery, deletion, and GridFS rollback delivery. Production settings and client records were not changed.
- Cloudinary remains disabled in the normal configuration pending recovery, staging, backup, operational, and approval gates documented in `docs/DEVELOPMENT_BACKLOG.md`.

## 2026-12-04 — Visible administrator password prompt

- Added an explicit `--show-password` option for terminal administrator setup and reset; hidden input remains the default.
- Verified the visible reset prompts with synthetic mismatched passwords, and ran `npm run lint`, `npm run typecheck`, and `npm run build` successfully. No staging database operation was attempted.

## 2026-12-04 — Local demonstration seeding

- Expanded the MongoDB demo seeder to deterministic, repeatable records for supported CMS content, relationships, bookings, enquiries, and 50 labelled GridFS assets. Added dry-run, verify and guarded reset commands; reset refuses non-seed references.
- Ran dry-run, seeded twice without duplicates, verified counts and relationships, tested reset and its non-seed reference guard, then reseeded the dedicated local replica set. Non-version-2 record counts remained unchanged.
- Ran unit tests (5 passed), MongoDB tests (22 passed; optional browser case skipped), typecheck, lint and build. Sampled seeded public pages, images, and administrator screens in Chromium. The optional full isolated browser case timed out at 220 seconds; its non-browser tests passed. See [seeding report](../DATA_SEEDING_REPORT.md) for counts, commands and limits.

## 2026-12-05 — Demo media coverage

- Assigned labelled demonstration images to draft testimonial records and extended seed verification to check every seeded media reference. Reset, dry run, seed, second idempotent seed, relationship/media verification, lint and typecheck passed on the local replica set.
- Added an exact-host and exact-database staging guard, then seeded the user-specified `reenusri_staging` Atlas database. Before writing, the main content, booking, enquiry and media collections were empty; one settings record and eight homepage sections were preserved. The staging dry run planned the expected records, the second seed added none, and collection, relationship and GridFS verification passed. The temporary local staging credential file was removed. Production was untouched.
# Staging content, media and performance sprint

- Upgraded seeded services, packages, courses, batches, modules/topics, artists, FAQs, gallery items and enquiries in place. IDs and references were retained; unverified content remains draft for client approval. Testimonials remain fictional drafts.
- Verified staging counts: 30 categories, 30 gallery items, 30 enquiries, 50 media assets and at least 15 in each other applicable seeded module. GridFS sources and relationships verified.
- Migrated 50 generated demo images to authenticated Cloudinary staging assets; all signed download SHA-256 checks passed. GridFS originals remain available for rollback.
- Added public CMS read caching with mutation invalidation, targeted media lookups and route loading feedback.
- Lint, typecheck, unit tests (5/5), and production build passed. MongoDB integration and Cloudinary E2E tests could not run because the local disposable MongoDB binary/replica set is missing.
- Local production warm response timings: Home 971→19 ms; About 762→46 ms. These are server timings, not Lighthouse metrics; see `PERFORMANCE_OPTIMIZATION_REPORT.md`.

# Staging administrator sign-in investigation

- Separated invalid credentials, inactive/configuration rejection, backend unavailability, and rate limits in Next.js. Added privacy-safe auth log events without account identifiers or credential values.
- Added an Atlas-staging-only, read-only admin/profile consistency verifier. No staging or production records were changed.
- Corrected Secure cookie behavior to use request HTTPS/loopback state; tests cover secure-cookie policy and production-build browser checks confirm cookie flags, redirect, persistence, and logout.
- Lint, typecheck, 8 unit tests, 23 Mongo integration tests (1 existing skip), production build and local production-auth browser suite passed. Live Vercel and Render health checks returned 200. Deployment key parity, Atlas administrator/profile records, sanitized live sign-in logs, and valid live login remain unverified because deployment account access and a staging test account were not available. See `STAGING_AUTH_INVESTIGATION.md`.

