# Development log

## 2026-11-27 · DEV-001 · Project initialization

- Started from an empty workspace and initialized the Git repository on `main`.
- Added the public site shell, eight public routes, theme tokens and accessible responsive navigation. The homepage image is a generated still life used for illustration.
- Set up strict TypeScript, ESLint, npm scripts, a lockfile and blank environment placeholders for future Supabase configuration.
- Reserved admin, API, validation and utilities directories for later development.
- Called the installed tool entry points directly in npm scripts to support the ampersand in the Windows workspace path.

### Verification

- `npm ci` installed from the lockfile and reported zero known vulnerabilities.
- `npm run lint`, `npm run typecheck` and `npm run build` passed. The production build prerendered all eight public routes.
- The production server returned HTTP 200 for every public page, the favicon and the homepage image. The reserved `/admin` and `/api` paths returned HTTP 404.
- Chrome rendered the homepage in desktop and 440 px mobile layouts. The mobile menu opened and closed after navigating to Courses.
- Git ignored `.env`, `.env.local` and `.env.production.local` and included `.env.example` in its untracked files.

### Development hydration warning

Grammarly added attributes to `<body>` before React hydrated the page. The root layout now suppresses hydration warnings on that element in development. The home and booking routes served clean HTML with the development flag applied to the body. Lint, type checks and the production build passed.

### Homepage illustration

The built-in image tool generated [makeup-still-life.webp](../public/images/makeup-still-life.webp) using this prompt.

> Photorealistic editorial still life for a makeup artist and tutor website hero. Landscape 4:3 composition, close overhead crop. On warm ivory plaster with muted blush silk, arrange an open unbranded rose-gold compact with warm blush powder, two elegant makeup brushes and a soft rose lipstick. Gentle warm daylight from the upper left, natural shadows and tactile textures, restrained ivory, dusty pink and warm bronze palette. Keep main objects near the center with space at all edges for responsive crops. No people, hands, lettering, logos, or watermark.

## Homepage redesign and editor

- Built the homepage banner, artist introduction, featured services, portfolio preview, course highlights, testimonials and booking call to action.
- Added a password-protected editor at `/admin/home`. It saves and reorders the four editable lists, validates content, and rejects stale revisions when another tab has already published.
- The production build and an isolated production-mode smoke test passed. The smoke test verified sign-in, validation, public updates to all four sections, ordering, stale edit rejection and storage after a restart. Lint and TypeScript passed.

The built-in image tool created these illustrations for the homepage.

- [Banner portrait](../public/images/home-editorial.webp)

  > Create a photorealistic luxury makeup editorial image for the right half of a website banner. Single imaginary South Asian adult model, three-quarter profile facing slightly left, luminous realistic skin texture, understated rose-brown eye makeup and berry lip, low sleek bun, small sculptural antique gold earring, off-shoulder deep plum silk garment. A dark aubergine studio backdrop with warm side lighting, softly modeled shadows and a quiet high-fashion beauty campaign mood. Portrait 4:5 framing, hair and face within the center-right safe area, substantial headroom, graceful visible shoulders, crisp eyes, natural proportions. This is an illustrative model and must not resemble a named individual. No text, logos, watermark, frames or collage.

- [Bridal style study](../public/images/bridal-style-study.webp)

  > Single realistic editorial beauty photograph for a makeup artist portfolio preview, vertical 4:5. A fictional South Asian wedding model in tight close portrait with warm understated bridal makeup, soft bronze eyes, naturally textured skin and a deep rose lip, a muted rose silk veil draped around her head with a thin antique gold embroidered edge. Her serene gaze is slightly off-camera. Golden window light from one side, soft beige background, elegant natural camera look, minimal jewelry, understated composition. No text, logos, watermark or collage.

## DEV-002 · Design system and reusable components

- Verified the existing Next.js 16.4.6 and Tailwind CSS 4.3.5 foundation before editing. Added the six brand tokens, functional colour tokens, and self-hosted Playfair Display and Poppins through `next/font/local`.
- Added shared controls, layout primitives, navigation and content cards. Used them in the current homepage, placeholder pages and homepage editor while preserving routes and publishing behavior.
- Added a visible desktop and mobile booking shortcut and an optional WhatsApp contact button. The contact button stays hidden without a configured public number.
- Checked the public homepage, navigation destinations and component preview in Chrome at 320, 375, 768, 1024 and 1440 px. All passed the horizontal-overflow, keyboard navigation, focus restoration, form validation, responsive image and reduced-motion checks.
- Lint, `tsc --noEmit` and the production build passed. Used Git Bash as npm’s script shell for the TypeScript invocation because the Windows command shim fails in the ampersand-containing workspace path.
- Confirmed production returns HTTP 404 for `/component-preview`. The production editor smoke test passed sign-in, validation, publication to all four sections, ordering and persistence after restart.

## DEV-003 · Homepage

- Built the split bridal hero, artist introduction, six featured service categories, portfolio preview, three course categories, approval-gated strengths, testimonials, and booking CTA as separate Server Components. The public layout still supplies the shared header, footer and optional floating WhatsApp action.
- Moved the starter content, SEO copy and image references to `src/data/homepage.ts`. The existing editor at `/admin/home` publishes the hero headline and description plus the existing service, portfolio, course, and testimonial lists. Testimonials accept an optional approved photo and rating. Saved records from before this task receive the default hero copy while retaining their lists.
- To replace the hero or artist photo, add the approved image under `public/images/` and update its source, dimensions, alt text, and caption in `src/data/homepage.ts`. Remove the placeholder caption and update the biography approval flag when that content is cleared. For approved service, portfolio, course, and testimonial photos, use the editor to set a local image path or public HTTPS image URL and alt text.
- Pending client content includes the artist biography and portrait, bridal and portfolio photographs cleared for publication, confirmed services and courses, approved brand strengths, reviews and ratings, booking details, and the public WhatsApp number. Unapproved strengths are hidden, and the testimonial section shows neutral copy when its list is empty.
- The booking, service, portfolio, course, and enquiry actions use the existing routes. Those pages continue to show their current information. Set `SITE_URL` to the approved HTTPS origin to include the absolute Open Graph image and URL. Set `NEXT_PUBLIC_WHATSAPP_NUMBER` before building to enable both WhatsApp actions.
- Chrome verified the production homepage at 320, 375, 390, 768, 1024, and 1440 px. Checks included hero placement, gallery ratios, overlap, overflow, image loading, valid route destinations, touch targets, reduced motion, landmarks, active navigation and keyboard focus restoration. Lint, TypeScript, and the production build passed. An isolated editor test verified legacy data, the new fields, Open Graph URLs, ordering, publication, and persistence after restart.

### Lighthouse production audit

Lighthouse 13.6.0 measured the local production build after the accessible wordmark and resource-priority fixes. The bridal hero loads eagerly with high fetch priority, and the self-hosted fonts load on demand.

| Profile | Performance | Accessibility | Best practices | SEO | LCP | CLS |
| --- | --- | --- | --- | --- | --- | --- |
| Mobile | 95 | 100 | 100 | 100 | 2.74 s | 0 |
| Desktop | 100 | 100 | 100 | 100 | 0.65 s | 0.00016 |

These are local lab measurements. Field performance is pending deployment.

The built-in image tool created these local placeholders for DEV-003.

- [Bridal hero](../public/images/home-bridal.webp)

  > Photorealistic editorial South Indian bridal beauty photograph for an elegant makeup artist website, vertical 4:5 with a little breathing room around the head and shoulders for a responsive crop. A fictional adult South Asian bridal model with naturally textured skin, softly defined copper eyes, a muted rose lip and understated bridal styling. She wears a rich burgundy and antique gold silk sari, small traditional gold jewellery and a neat low bun with a subtle jasmine detail. Three-quarter view, gaze slightly down and to the left, against a warm rose-tinted plaster studio wall with a faint shadow. Soft diffused daylight from the left. Rich maroon, rose, old gold and warm ivory palette. Distinct elegant editorial photography, respectful cultural details. No text, logos, watermark, other people, graphic overlays or collage.

- [Artist portrait placeholder](../public/images/artist-portrait-placeholder.webp)

  > Photorealistic editorial portrait of a fictional adult South Asian makeup artist for a clearly marked placeholder on a luxury beauty website, vertical 4:5. Calm confident posture, relaxed subtle smile, natural skin and makeup, dark hair tied loosely back, simple rose-beige blouse. Mid-torso portrait, standing beside a modest makeup workstation with soft-blurred brushes and a warm window in the background. Gentle natural daylight, unretouched-looking skin, muted ivory and warm taupe studio palette, quiet and welcoming. Do not imitate any named or identifiable person. No branding, text, logos, watermark or graphic overlays.

## DEV-004 · About page

- Replaced the About placeholder with an inner-page banner and breadcrumbs, artist introduction, provisional expertise, tutor profile and course highlights, and a shared booking and courses CTA. The About route has its own title, description, and Open Graph metadata. It continues to use the shared site header, footer, and optional WhatsApp contact.
- Added reusable professional journey, vision and mission, credentials, and behind-the-scenes sections. The timeline, credentials, and gallery require approved entries. Draft purpose statements are labeled in development and omitted in production. The development-only component preview demonstrates the optional section layouts.
- Edit `src/data/about.ts` for the profile, purpose statements, expertise categories, credentials, and gallery. The timeline follows the order of its configured entries. The tutor section uses the first three published course highlights from the existing homepage editor.
- For new approved photos, add the file under `public/images/` and update the source, dimensions, alt text, and caption in the About content. The current artist and makeup-tool images are existing illustrations. Replace the artist portrait placeholder and set `portraitApproved` only after approval. The Open Graph portrait also requires the approved HTTPS origin in `SITE_URL`.
- Client content still pending includes the biography, personal introduction, profile and studio photography, career dates, vision and mission, confirmed expertise, and verified credentials. Booking, course, and enquiry actions open the existing public information routes. An approved `NEXT_PUBLIC_WHATSAPP_NUMBER` enables both WhatsApp actions.
- Chrome passed checks at 320, 375, 390, 768, 1024, and 1440 px for overflow, profile stacking, timeline alignment, image loading, heading and breadcrumb semantics, keyboard navigation, CTA targets, approval gates, and reduced motion. Lint, TypeScript, and the production build passed. The homepage editor regression test also verified course updates on About and persistence after restart.
- Isolated configuration checks verified that both About WhatsApp links appear with a valid setting and stay hidden with an invalid one.
- Local Lighthouse 13.6.0 scores were 87 mobile and 100 desktop for performance, and 100 for accessibility, best practices, and SEO on both profiles. LCP was 3.03 s mobile and 0.71 s desktop. CLS was 0 mobile and 0.00054 desktop.

## DEV-005 · Makeup services

- Added the services directory with category filters and individual pages with breadcrumbs, SEO metadata and approval-gated detail content. Both routes reuse the existing design system.
- Moved six provisional services into one typed catalog shared by the directory and homepage. The homepage editor saves featured selection and order. Development shows saved service drafts, and production publishes active, approved catalog entries. All six services are pending client approval.
- Connected service booking actions to `/booking?service=<slug>` and added encoded WhatsApp enquiries using the existing public number setting. Service booking submission and persistence remain later work.
- Chrome checks passed at 320, 375, 390, 768, 1024, and 1440 px. Verified grid alignment, image sizing and fallbacks, in-place filtering, keyboard reset and FAQs, booking links, and invalid or unavailable routes. An isolated production build verified approved optional content, related-service order, and the WhatsApp enquiry.
- The homepage editor regression test passed for legacy content, service draft and category saves, production visibility, homepage and About updates, stale revisions, and persistence after restart.
- Lint, TypeScript and the production build passed. See [Services module](SERVICES_MODULE.md) for catalog editing, publication, pending client content, and migration guidance.

## DEV-006 · Dynamic CMS and admin dashboard

- DEV-006A adds the Supabase schema, seed, database types, shared clients, access policies, and private media bucket. DEV-006B adds administrator sign-in, recovery, authorization, dashboard counts, and activity history.
- DEV-006C through DEV-006F add the 31 service drafts and editors for categories, services, artists, courses, gallery, packages, testimonials, FAQs, homepage sections, and website settings.
- DEV-006G adds protected booking and enquiry queues with status controls. DEV-006H connects the published catalogue, profiles, courses, portfolio, reviews, site settings, and booking selection to the existing website design.
- Embedded PostgreSQL verified both migrations, 31 stable import records after repeat seeding, role isolation, publication guards, shared media references, transactions, stale saves, and audit events.
- Lint, TypeScript and the production build passed. Production smoke verified the legacy public pages, admin redirects, blank and malformed configuration, and unknown detail URLs.
- Chrome verified the CMS with simulated Supabase HTTP endpoints and embedded PostgreSQL. Checks covered sign-in and logout, responsive navigation, approval and archive workflows, public synchronization, image upload and removal, and booking and enquiry status edits.
- The host credentials and Auth SMTP are pending. Set up the client project and verify it before launch. The existing file-backed homepage remains available with Supabase variables unset.

See [Supabase setup](SUPABASE_SETUP.md), [testing](TESTING.md), and the [client guide](CLIENT_USER_GUIDE.md).

## DEV-007 · Dynamic portfolio and gallery

- Replaced the portfolio placeholder with a published-media gallery, database category navigation, URL search, incremental loading, and an accessible image and video lightbox.
- Extended the existing gallery and registry with stable slugs, media types, image thumbnails, dimensions, and a private upload journal. Added 13 provisional categories and kept existing category relationships and edits.
- Added signed direct uploads with per-file status, still-image optimization, video validation, cancellation and retry. Gallery editing reuses the existing CMS publication and deletion protections.
- Connected the shared gallery to service details, artist profiles and the configurable homepage photo preview. Removed the sample portfolio entries from the legacy defaults.
- Lint, TypeScript, the production build and both SQL test suites passed. Chrome verified the six requested widths and the end-to-end gallery workflows against a production build connected to simulated Supabase services. Live Storage verification and approved originals are pending.

See the [gallery module](GALLERY_MODULE.md) for setup, publication, limits and testing.

## DEV-008 · Makeup academy

- Added a database-backed academy directory and course pages. Visitors can search, filter, view approved course content and upcoming batches, and send a course enquiry. The homepage uses the published featured courses or the administrator's existing picks.
- Extended the CMS with structured course fields, instructor assignments, the revision-checked syllabus editor, and multiple published batches. Reused the gallery, testimonials and FAQs for academy content.
- Added course details to the private enquiry queue. Valid submissions receive a database-issued reference. Confirmations reserve seats under a batch lock. Releasing a seat retains its admission history.
- Lint, TypeScript and the production build passed. All three SQL suites passed in embedded PostgreSQL. Production smoke verified the empty directory, unavailable enquiry form, private admin redirect and unknown course 404 with Supabase unset.
- Chrome passed academy and admin workflow checks at 320, 375, 390, 768, 1024 and 1440 px on a production build with embedded PostgreSQL and simulated Supabase services. It covered the public filters, keyboard syllabus controls, editor validation, enquiry persistence and failure feedback, seat allocation, and archive and restore.
- A focused Chrome run verified cover upload and replacement, course admin search, filters, sorting and pagination, and permanent deletion of an unreferenced draft after archive.
- Applying the migration on the client project, validating the hosted workflows and publishing approved course information remain pending. See the [courses module](COURSES_MODULE.md).

## DEV-009 · Booking and customer enquiries

- Added the public booking wizard with service and artist preselection, multiple services, event and contact details, review, and a pending receipt. The contact page accepts general, service and bridal enquiries and reuses the course admission form.
- Extended the admin booking queue with details, confirmed scheduling, status history, private notes, manual creation, and enquiry conversion. Added working hours, date overrides, leave, and a calendar with month, week, and day views.
- The migration preserves earlier customer records, adds historical service snapshots and booking references, and enforces an artist's confirmed time ranges with a PostgreSQL exclusion constraint. Request and status transactions queue private notification events.
- Lint, TypeScript, and the production build passed. All four SQL suites passed in embedded PostgreSQL, including a booking and enquiry backfill check. Production smoke verified public fallback states and signed-out admin redirects with the backend unconfigured.
- Chrome verified public and admin layouts at 320, 375, 390, 768, 1024 and 1440 px. The browser covered failed and retried saves, manual requests, working hours and leave, calendar views, rescheduling, cancellation, all enquiry pathways, queue filters, and linked conversion. Two concurrent browser submissions against the embedded test backend produced one confirmed appointment and one pending request.
- Hosted Supabase migration and acceptance testing, approved business content and scheduling rules, and the client retention policy are pending. See the [booking module](BOOKING_MODULE.md), [enquiry module](ENQUIRY_MODULE.md), and [availability guide](AVAILABILITY_MANAGEMENT.md).

## DEV-010 · Notifications and communication

- DEV-010A extends the private event outbox and adds consent, per-administrator inboxes, templates, delivery state, and verified callback metadata. Existing booking and enquiry events are retained.
- DEV-010B adds the header bell, personal inbox, unread state, filters, and related record links.
- DEV-010C and DEV-010D add escaped HTML and plain-text email through Resend and approved Utility templates through the Meta WhatsApp Business API.
- DEV-010E and DEV-010F add the protected worker, appointment and batch reminders, lease recovery, retry limits, delivery history, settings, and signed provider callbacks.
- DEV-010G passed lint, TypeScript, the production build, all five SQL suites, six provider and security unit tests, and Chrome checks at 320, 375, 390, 768, 1024 and 1440 px. The isolated app accepted simultaneous worker requests while recording one attempt per job. Loopback smoke tests verified signed-out and unsigned requests were rejected.
- Hosted scheduler setup, migrations, approved providers and templates, and real provider acceptance testing are pending. All local delivery exercises used mock responses or signed synthetic callbacks. See the [notification guide](NOTIFICATION_MODULE.md).

## Express and MongoDB CMS

- Added terminal prompts for administrator setup and recovery. Verified hidden password entry and account creation in a disposable local database. Lint, TypeScript, production build and five MongoDB integration checks passed.
- Protected local administrator sessions from being created over a plain HTTP LAN address. The LAN sign-in page now directs the server computer to its configured loopback sign-in URL. Six MongoDB checks passed, including Chromium sign-in, sidebar navigation, protected page reload and sign-out.

- Kept the Next.js public site and admin screens. Added an Express API with MongoDB-backed sessions, editable content, booking and course enquiries, artist scheduling, in-app intake notifications and private GridFS uploads with expiring grants.
- Added local replica-set and administrator provisioning commands, a separate Express image definition, a MongoDB test step in GitHub CI and a cutover checklist for approved source data and media.
- Verified lint, TypeScript and the production build. All six MongoDB checks passed using an isolated replica set, including a Chromium test at 375 px that opened the footer dashboard link, signed in, verified published homepage and service content, and logged out. The existing unit, SQL integration and SQL permission suites passed with 12, 11 and 4 checks respectively.
- Started the local Next.js site on port 3100 because port 3000 was occupied. Express and frontend health checks returned 200. Verified that the sign-in form renders and the API accepts media requests from the configured frontend origin.
- User-owned administrator provisioning, approved production data transfer, hosted staging and production deployment, and client sign-off are pending. The Docker daemon was unavailable for a local image build. Email and WhatsApp delivery, provider callbacks and automated reminders are disabled in MongoDB mode. [Setup and deployment](MONGODB_CMS.md) · [Go-live checklist](GO_LIVE_CHECKLIST.md)

## DEV-011 · Release QA and regression automation

- Captured the workspace baseline and added repeatable unit, database, role, and production browser checks. All seven migrations and all five rollback suites passed in embedded PostgreSQL. Seed replay preserves the 31 documented catalogue drafts and admin edits.
- Added canonical URLs, public crawler routes, response hardening and private admin cache rules. Scoped service cover reads and prioritized the first directory image. Fixed the home link's accessible name and kept browser validation compatible with the production script policy.
- Captured Chromium and Firefox layouts at nine widths, production admin checks, axe results and Lighthouse measurements. Code Integrity blocked the final WebKit run.
- Public release remains pending. See the [test execution report](TEST_EXECUTION_REPORT.md), [performance report](PERFORMANCE_REPORT.md) and [readiness decision](PRODUCTION_READINESS.md).

## DEV-012 · Production deployment preparation

- Verified the configured GitHub remote and documented the divergent histories. Added read-only CI checks for Node 24 and a manual Vercel promotion gate.
- Added hosted target validation, preview and staging indexing controls, optional worker secret support, a health route and configurable policy pages. Provider delivery defaults to off.
- Checked the Supabase 2.122.1 migration and backup commands. The reviewed catalogue import preserved drafts and admin edits. The synthetic snapshot restore recovered a booking, Storage metadata and access policies in an isolated database.
- A clean lockfile install, lint, TypeScript and production build passed in a disposable verification copy. The suite passed 37 cases, with one WebKit launch blocked by Windows Code Integrity. npm audit reported zero known vulnerabilities.
- Hosted project setup, migration drift and apply, protection and domain tests, backup drills, provider acceptance, client UAT and public promotion remain pending. See the [deployment guide](DEPLOYMENT_GUIDE.md) and [approval checklist](GO_LIVE_CHECKLIST.md).

## Admin dashboard entry point

- Added an **Admin Dashboard** button to the public footer. Lint, TypeScript and the production build passed. Chromium verified the signed-out redirect to administrator sign-in at 320 px and 1440 px against an isolated production build.

## Settings route correction

- Allowed the reserved singleton site-settings identifier in CMS editor and save validation. The settings editor no longer returns a false 404 for its configured document.
- Replaced credential-like and contact values in `.env.example` with safe placeholders.
- Lint, TypeScript, production build and seven isolated MongoDB checks passed. Chromium verified sign-in, protected navigation, opening the settings editor, homepage publication and sign-out.

## Local demo CMS data

- Added a local-only, idempotent MongoDB demo seeder for fictional categories, artists, services, courses, batches, syllabus, gallery items, packages, testimonials, FAQs, availability, bookings, enquiries and administrator notifications.
- Every generated record is marked as demo content. The seeder preserves existing records and only fills blank homepage and website-settings text fields.

## DEV-012A · Cloudinary media integration

- Added an optional Cloudinary signed-upload path to the existing Express and MongoDB media workflow. The server restricts MIME type, size, public ID scope, administrator access and upload rate. It verifies Cloudinary metadata before creating a media record.
- Added `/admin/media`, reusable field-level preview and removal controls, media title and alt-text editing, protected signature and permanent-deletion endpoints, Cloudinary delivery redirects, and reference-protected permanent deletion.
- Existing GridFS media remains supported as a fallback until Cloudinary secrets are configured. No media was migrated or deleted. Cloudinary account configuration and a real provider upload/deletion test remain pending.

## Admin route audit

- Verified every current protected administrator route with a temporary local administrator session. All dashboard, content, booking, notification, settings, profile and Media Library routes resolve without a Next.js 404. The singleton Website Settings editor resolves at its reserved record ID.

## Public motion refinement

- Added premium page-entry, hero, menu and staggered-card motion with responsive hover elevation and image zoom. All motion respects `prefers-reduced-motion`, and controls retain their keyboard focus treatment.

- Refined the homepage hero with a client-reviewable welcome line and reduced-motion-aware image movement. Long media titles now wrap inside their cards and form fields shrink to their container. Lint, typecheck and the production build passed. The running server requires a restart to display these changes; the authenticated media card was not visually rechecked.

## Notification dropdown responsiveness

- Anchored the mobile notification panel to the admin header, added text wrapping and limited its height with scrolling. Lint, typecheck and the production build passed; an authenticated browser check remains pending.

## Responsive image sizing

- Reviewed image rendering and adjusted hero, logo, editorial-photo and media-preview sizing to stay within their containers. Lint, typecheck and production build passed. Browser checks on the running public home, about, services, portfolio and courses pages found no horizontal overflow at 320, 375, 768, 1024 and 1440 pixels; authenticated admin preview remains to be visually checked.

## Cloudinary integration audit

- Fixed private GridFS media preview for signed-in administrators and corrected Cloudinary delivery-host validation. Seven isolated MongoDB and browser tests passed, including private preview access and anonymous denial. Lint, TypeScript and build passed.
- Cloudinary integration remains incomplete and must not be enabled for client media. Upload finalization, provider-side privacy and safe deletion need further work and real provider tests. See [the audit](CLOUDINARY_INTEGRATION_REPORT.md).

- Replaced the undocumented Cloudinary API-secret minimum length with nonempty, bounded and whitespace-free validation. Added configuration tests. Lint, typecheck and production build passed; the isolated MongoDB suite passed seven tests with the optional browser test skipped. No provider connection was attempted because the saved local configuration contains no Cloudinary variables. Uploads remain blocked when Cloudinary credentials are configured.
- Verified Cloudinary authentication and directly uploaded, inspected and deleted a generated authenticated test image. Updated the inactive signing helper to request authenticated delivery and prevent overwrite. Lint, typecheck and build passed; eight MongoDB tests passed and the browser test was skipped. The application upload workflow and secure delivery/deletion remain incomplete and disabled.
- Added an inactive Cloudinary-specific finalization branch and strict provider metadata validation against upload intent. Lint, typecheck and build passed; ten isolated MongoDB tests including the existing GridFS browser workflow passed. Cloudinary dashboard uploads remain disabled pending private/public delivery, safe deletion and real browser verification.
- CLD-003 added server-side authenticated Cloudinary image delivery with publication checks on grant issuance and use, plus same-origin no-store proxying. An isolated real-Cloudinary browser test verified admin preview, anonymous published homepage rendering, draft/unpublish/republish/archive access, stale-grant denial, provider failure handling and test-asset cleanup. Ten MongoDB tests passed, as did lint, typecheck and build. Dynamic transformations and resilient hero fallback remain pending; upload safety block remains active.

- CLD-004 (in progress): added transactional deletion reservations, reference checks, retryable failure/tombstone states, GridFS file deletion and administrator status. An isolated real-Cloudinary test verified application-level deletion of a generated asset, and the MongoDB suite including browser delivery checks passed 11 tests. Full replacement, usage reporting, bulk deletion and orphan reconciliation remain unfinished; the Cloudinary upload safety block remains active.

- CLD-005 (in progress): wired the existing Cloudinary signing/finalization path behind a test-runner-only, loopback disposable-database guard; normal server uploads remain blocked. Allowed the specific Cloudinary API origin in CSP, refreshed media selectors after uploads, corrected Media Library uploads to avoid creating gallery drafts, and added an image-field inventory. The isolated browser uploaded, finalized, previewed and deleted a generated Cloudinary PNG; all 12 MongoDB tests passed. Lint, direct TypeScript checking and build passed. Missing fields and complete browser coverage remain outstanding.

- CLD-006 (in progress): added neutral failure rendering to hero, editorial images, cards and portfolio thumbnails; removed illustrative CMS hero/academy substitutions; reused the CMS logo in the footer; and added Twitter metadata for existing hero/service/course images. An isolated real-Cloudinary browser run verified hero decoding at 320, 768 and 1440 pixels, fallback on request failure, and public denial after removal. All 12 MongoDB tests, lint, direct TypeScript checking and build passed. Additional fields and per-page verification remain outstanding; production Cloudinary uploads remain blocked.

- CLD-007 audit: removed matching Cloudinary credentials from `.env.example`, extended isolated browser validation and responsive coverage, and documented actual results in `CLOUDINARY_TEST_REPORT.md`. Final MongoDB/browser suite passed 12 tests; unit 12, integration 11 and security 4 passed. Production release is blocked by missing fields, incomplete upload/recovery coverage and outstanding security verification; production uploads remain disabled.

- CLD-008 release review: kept production Cloudinary uploads disabled; fixed finalization of expired upload intents and added an isolated authorization/expiry regression. All 13 MongoDB/browser tests, 12 unit, 11 integration and 4 security tests passed, as did lint, typecheck and build. Created client and release guides. Missing image fields, explicit provider selection, recovery and release verification remain blockers.

- CLD-007F media storage control: added explicit GridFS/Cloudinary selection with a default GridFS configuration, a separate Cloudinary enable switch, startup validation, authenticated administrator status, and disabled upload controls when storage is unavailable. Credential presence no longer selects a provider. Existing records retain their stored provider for delivery. Cloudinary intent cancellation now remains retriable if provider deletion cannot be confirmed. Added isolated configuration, GridFS upload, disabled-Cloudinary and failed-cleanup regressions. Lint and typecheck passed; the isolated MongoDB run passed 13 tests with the optional browser check skipped when not requested. A non-destructive authenticated Cloudinary `ping` against the ignored local environment succeeded without exposing credentials. Cloudinary remains disabled for client release; see [media storage configuration](MEDIA_STORAGE_CONFIGURATION.md).
