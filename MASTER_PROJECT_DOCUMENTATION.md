# Reenusri Makeup Artist & Tutor — Master Project Documentation

**Document scope:** restored application at baseline commit `57755cc493972619355c8917ffd789a981eaa2c8` and the cleanup changes recorded in this working tree. This is the root-layout application, not a monorepo. The document describes the code and checks observed locally; it does not certify a live deployment or client content.

## 1. Project overview and abstract

Reenusri Makeup Artist & Tutor is a public-facing makeup services and academy website with a private content-management dashboard. Next.js renders public pages and server-side admin views. Its server calls an Express API, which validates access and reads/writes MongoDB. The service includes booking and course-enquiry flows, admin-controlled content, booking/calendar operations, consent-aware intake notifications, and protected media delivery. MongoDB GridFS is the default media provider. Cloudinary integration is optional and intentionally disabled by default.

## 2. Problem statement and objectives

The site needs to present approved services, courses, artist work and contact/booking information while allowing an authorized administrator to maintain that content and process customer requests. The system aims to keep public content separate from private submissions; protect CMS mutations; prevent conflicting confirmed appointments; preserve media ownership and delivery rules; and support local, staging and production configurations without mixing their databases or credentials.

## 3. Client requirements and content approval

The implemented CMS supports service and course catalogues, artist profiles, categories, packages, course batches and syllabus, portfolio, testimonials, FAQs, home sections, settings, bookings, enquiries, availability, media, administrator profile and in-app notifications. Publication is subject to client approval: verify business name, public email/phone/WhatsApp, address and hours, policy text, descriptions, service/course names, pricing, availability, testimonials, image rights and consent, alt text, SEO metadata, and final client UAT. Until approved, treat any sample or interim content as non-publishable. Do not infer that records in any remote database have been approved.

## 4. Methodology and workflow

The project uses incremental implementation: establish the design and route shell, add CMS-backed public pages, add protected admin operations, then harden media, booking, access control and deployment checks. A normal change flow is: inspect the active baseline and callers; implement in existing layers; run lint, typecheck and targeted tests; run the disposable Mongo suite for database changes; build; inspect affected pages with keyboard and responsive checks; record verified results. Git branches and reviewed commits provide rollback points. The cleanup checkpoint is branch `backup/pre-cleanup-57755cc`, pointing at the restored baseline.

## 5. Technology stack

| Technology | Purpose in this project |
|---|---|
| Next.js 16 App Router, React 19, TypeScript | Public pages, server-rendered content, admin routes, server actions and same-origin API handlers |
| Tailwind CSS 4 and project CSS tokens | Responsive styling and shared visual system |
| Express 5 | Private CMS HTTP API and media grant/object routes |
| MongoDB Node driver 7, MongoDB Atlas/replica set | CMS records, sessions, bookings, audit trail and transactions |
| MongoDB GridFS | Default managed media object storage |
| Cloudinary SDK | Optional, explicitly gated provider; uploads disabled by default |
| Zod | Validation of request data and important configuration boundaries |
| Sharp and MediaInfo | Image processing/metadata validation and media inspection |
| Node test runner, Playwright, axe-core | Unit, Mongo integration and browser/accessibility checks |
| ESLint, TypeScript, GitHub Actions | Static checks and CI |
| Vercel, Render-compatible container | Intended split hosting for Next frontend and Express API |

Versions are pinned or ranged in `package.json` and `package-lock.json`; run `npm ci` to install the committed lockfile.

## 6. System architecture

```mermaid
flowchart LR
  Visitor[Visitor browser] --> Next[Next.js public site]
  Admin[Administrator browser] --> Next
  Next -->|server-side CMS calls + shared API key| API[Express CMS API]
  Next -->|same-origin health and media handlers| Next
  API -->|replica-set transactions| Mongo[(MongoDB Atlas / replica set)]
  API -->|default media provider| GridFS[(MongoDB GridFS)]
  API -. optional, gated uploads .-> Cloudinary[Cloudinary]
  API -->|health| Health[Render-compatible service]
  Next -->|deployment| Vercel[Vercel]
```

Next server-side calls carry the private `MONGO_API_KEY`; the browser does not receive this key. Express checks the key before the CMS API, then checks administrator membership for protected operations. Public reads are restricted to published records. Signed, expiring media grants are used for protected media access. `/rest/v1` is a compatibility-shaped Express adapter backed by MongoDB; this project does **not** use Supabase.

## 7. Folder structure

```text
src/
  app/                 Next.js App Router, public/admin pages and API handlers
  components/          Shared UI, site shell, business, sections and admin UI
  data/                Static data/constants still used by presentation
  lib/                 CMS clients, validation, auth/session, media and domain utilities
  types/               Shared TypeScript contracts
backend/               Express API, MongoDB, auth, appointments, content and media
scripts/               Local DB, seed/migration and trusted admin/staging utilities
tests/
  unit/                Isolated unit tests
  mongo/               Disposable replica-set integration tests
  e2e/                 Playwright browser checks
public/                Static assets and fonts
.github/workflows/     CI workflow
```

The repository root contains the single npm package, lockfile, Next/TypeScript/ESLint configuration, `vercel.json`, `backend/Dockerfile`, `.dockerignore`, environment sample, this document, and concise README. No workspace/monorepo split is present.

## 8. Frontend implementation

Next.js App Router is under `src/app`; server components are the default and browser state is limited to interactive components. Main public routes include `/`, `/about`, `/services`, `/services/[slug]`, `/courses`, `/courses/[slug]`, `/portfolio`, `/testimonials`, `/booking`, `/contact`, and policy routes at `/[policy]`. `/component-preview` is an internal visual preview route. Admin routes are under `(admin)/admin`, including sign-in/recovery and protected CMS views. API route handlers are under `src/app/api` for health, portfolio reads, media delivery/deletion/signature and admin notifications.

The presentation system uses the existing warm editorial design, locally configured fonts and shared styles in `src/app/globals.css`. Components cover site navigation/footer, service/course/gallery cards, booking and enquiry forms, admin editors, notifications, availability and media workflows. Respect reduced-motion settings and use the existing design; cleanup made no visual redesign.

The documented design tokens are ivory `#FFF8F3`, white surfaces, blush `#E8C4C4`, deep burgundy `#321521`, action rose `#884654`, muted text `#655458`, champagne accent `#C6A15B`, and visible focus `#834153`. Playfair Display is used for display headings and Poppins for interface/body text. Design notes report representative calculated contrast ratios of 6.88:1 for action on white, 14.70:1 for text on ivory, 6.74:1 for muted text on ivory, and 16.60:1 for white on burgundy; this is not a full WCAG audit and does not cover text over photography. Motion uses CSS and reduced-motion rules; no animation library is required.

## 9. Backend implementation

`backend/server.ts` loads server configuration, connects MongoDB and starts Express. `backend/database.ts` validates the isolated database name/stage, requires replica-set transaction support, initializes indexes and safe baseline settings, and provides atomic writes/audit helpers. `auth.ts` handles credentials, sessions, password changes and recovery tokens. `content.ts`, `catalogue.ts`, and `appointments.ts` implement content/catalogue and booking workflows. `media.ts`, `cloudinary.ts`, `media-config.ts`, `media-lifecycle.ts` and `media-reconciliation.ts` govern upload intent, validation, private delivery, deletion and recovery. Notifications are stored in-app; external delivery is separately gated.

## 10. HTTP API surface

The exact implementation is in `backend/app.ts`, `backend/media.ts`, and `src/app/api`.

| Area | Routes and behavior |
|---|---|
| Frontend health/content | `GET /api/health`; `GET /api/portfolio` |
| Frontend media proxy | `GET /api/media/:folder/:file`; private admin media route under `/api/admin/media/...` |
| Frontend admin media | `POST /api/admin/media/signature`; `DELETE /api/admin/media/delete/:id`; `GET /api/admin/notifications` |
| Express health | `GET /health` (also pings MongoDB) |
| Authentication | `POST /cms/auth/sign-in`; `POST /cms/auth/recovery/request`; `POST /cms/auth/recovery/consume`; `GET /cms/auth/session`; `POST /cms/auth/sign-out`; `POST /cms/auth/password` |
| Media configuration | `GET /cms/media/status` (authenticated, configuration state only) |
| CMS reads | `GET`/`HEAD /rest/v1/:table` with public/admin row filtering |
| CMS operations | `POST /rest/v1/rpc/:name`; public operations include portfolio items, public course batches and customer intake; protected operations cover content save/transition, bookings/calendar/settings, availability, course syllabus/admissions, media lifecycle, profile, notifications and consent |
| Media storage | `/storage/v1/...` signed grant, upload, read/info and delete handlers |

All Express CMS requests require the shared server API key. Protected reads and operations also require a valid active administrator session. Inputs are validated and errors return safe messages. The `/rest/v1` path name is an adapter, not a Supabase dependency.

## 11. MongoDB collections, schemas and relationships

Application rows use stable string `id` values and ISO timestamps. Public collections include `categories`, `artists`, `services`, `courses`, `course_batches`, `course_modules`, `course_topics`, `testimonials`, `faqs`, `gallery`, `service_packages`, `homepage_sections`, `site_settings`, `artist_services`, `course_artists`, and `media_assets`. Admin-only CMS collections include `admin_profiles`, `service_catalogue_sources`, `bookings`, `enquiries`, `booking_services`, `booking_status_history`, `artist_availability`, `artist_blocked_dates`, `media_uploads`, `audit_logs`, `notifications`, `notification_settings`, `notification_templates`, `notification_outbox`, `notification_consents`, and `course_admissions`. Supporting collections include `admin_credentials`, `admin_sessions`, `password_reset_tokens`, `rate_limits`, `cms_write_guard`, `media_grants`, and GridFS `cms_files.files`/`cms_files.chunks`.

Relationships use IDs: services belong to categories and may link to artists; artists/services use `artist_services`; courses link to instructors through `course_artists`, have batches/modules/topics, and admissions reference course, batch and enquiry; gallery items can link to category, service, artist or course; bookings snapshot selected services and may reference an enquiry and assigned artist; media metadata references provider/path; notifications refer to an admin recipient and source record. MongoDB collections are initialized by application code; there is no separate SQL schema or foreign-key engine.

Indexes include unique IDs/slugs/booking and enquiry references, unique category kind+slug, media path, admin email, homepage keys, join pairs and notification dedupe keys; schedule and outbox query indexes; and TTL cleanup for sessions, reset tokens, media grants and rate limits. Booking/content writes use replica-set transactions and a shared write guard to serialize conflicting schedule checks. Database startup upserts settings/homepage defaults; it does not clear client records.

## 12. Admin dashboard

The CMS metadata defines 13 managed modules: services, categories, artists, courses, course batches, gallery, packages, testimonials, FAQs, homepage, settings, bookings and enquiries. Custom dashboard areas cover overview, calendar, availability, course syllabus, media, notifications, profile and auth. Admin CRUD supports publication/archiving where applicable, references between records, validation, audit logging and customer queues. Availability and booking actions validate business hours, artist eligibility, leave/blocked dates and confirmed-slot conflicts.

## 13. Authentication and authorization

There is no public administrator sign-up. Passwords use Node scrypt; configured passwords are constrained to 12–72 bytes. A successful sign-in issues an opaque session token whose hash is stored in MongoDB; cookie settings are HttpOnly, SameSite=Lax, Secure on HTTPS, and session lifetime is eight hours. Active administrator membership is checked on CMS access. Password changes revoke sessions. Recovery tokens are hashed, expire and are one-use; public recovery responses are generic. Recovery email delivery is unavailable unless an approved sender is enabled; the trusted `npm run admin:reset-password` CLI is the documented operator path. Login/recovery/write operations use rate limits. Do not reset or create credentials against client data without authorization.

## 14. Media storage and delivery

GridFS is the current default (`MEDIA_STORAGE_PROVIDER=gridfs`, `CLOUDINARY_UPLOADS_ENABLED=false`). Uploads are initiated and finalized through authenticated CMS operations, validated for allowed type/size and metadata, and represented by media records. Private files use short-lived signed grants and same-origin proxy routes. Deletion verifies references and provider outcomes; reconciliation handles stale/failed upload jobs without falsely marking an unconfirmed deletion complete. Existing media records retain their provider metadata.

Cloudinary is an optional integration, not the current upload provider. It requires explicit provider selection, explicit upload enablement and valid Express-only credentials; Cloudinary credentials alone do not switch providers. Cloud name may be public; API key/secret must remain server-only. Do not infer successful live upload/delivery from isolated tests. No client media was changed by this cleanup.

Historical operation note: `CLOUDINARY_MIGRATION_REPORT.md` records a prior authorized migration of 50 version-tagged demonstration assets in staging, with original GridFS files retained and provider metadata rollback described. That report is historical evidence only; the active configuration in the restored source defaults to GridFS and this cleanup has not queried or changed Atlas, Cloudinary, or a deployment. Verify the live provider state and client approval before any migration or new upload.

## 15. Booking and enquiry workflows

Customers can select published bookable services and optionally an artist that offers all selected services, then submit event/contact details and consent. The response provides a pending receipt and booking reference. Admins search/filter requests, review the submitted service snapshot, assign an eligible artist and schedule a slot. Confirmation checks artist hours, leave and other confirmed appointments in a transaction; status history and related notification event commit with the update. Rejection, cancellation or rescheduling requires a reason. Makeup enquiries can be converted once to bookings with a shared reference relationship. Course enquiries can be associated with a published batch; confirming admission reserves a seat transactionally, and leaving that state releases it. Email/WhatsApp follow-up links are voluntary; external notification delivery is not claimed as active.

## 16. End-to-end workflows

```mermaid
sequenceDiagram
  participant C as Customer browser
  participant N as Next.js
  participant E as Express
  participant M as MongoDB
  C->>N: Open public page / submit booking
  N->>E: Server request with CMS API key
  E->>M: Published read or validated transaction
  M-->>E: Content / committed request reference
  E-->>N: Safe result
  N-->>C: Render page / receipt
  participant A as Administrator
  A->>N: Sign in
  N->>E: Credentials + CMS key
  E->>M: Verify password, active profile, rate limit
  M-->>E: Session hash record
  E-->>N: Session token/cookie data
  A->>N: Authorized dashboard mutation
  N->>E: API key + session token
  E->>M: Verify active membership, validate and transact
  M-->>E: Saved record + audit/history
```

Media upload uses a separate authenticated upload-intent/finalize workflow, followed by private preview through an expiring grant. Published delivery is routed according to the media record's provider.

## 17. UI/UX and responsiveness

The restored visual direction is a warm bridal editorial presentation with shared spacing, typography, color tokens, responsive cards/forms/navigation, semantic landmarks, keyboard focus and reduced-motion handling. The cleanup made one CSS transform-origin adjustment to preserve the existing 3D scroll effect without horizontal overflow; the visual fixture and seven viewport widths pass locally. A complete accessibility audit was not performed.

## 18. Challenges and implemented solutions

| Challenge | Existing implementation or cleanup action |
|---|---|
| Keep one CMS contract while moving to MongoDB | Express adapter and MongoDB repository logic preserve the application interface; no Supabase service is used |
| Prevent double booking | Replica-set transactions, schedule indexes and a shared write guard validate conflicting writes atomically |
| Protect admin/media data | API key plus active session checks, safe responses, expiring grants and provider-aware deletion |
| Avoid destructive demo seeding | Local stage guard and marked demo records; operational docs warn against running seed against staging/client data |
| CI used nonexistent test scripts | Removed nonexistent integration/security commands and point browser job to the existing smoke script |
| Lint scanned nested generated output | Added recursive generated-file ignores to ESLint and Git ignore rules |
| Docker build context included unrelated files | Tightened `.dockerignore` to the files required by `backend/Dockerfile` |
| Unused packages | Removed unused `next-cloudinary` and `lighthouse` dependencies after source/script reference checks |

## 19. Security and privacy

Secrets belong in ignored local environment files or host secret managers. `NEXT_PUBLIC_*` values are public. Keep Mongo URI, API key, session tokens, Cloudinary API secret, SMTP and notification credentials off the client and out of logs/screenshots/commits. Express enforces environment/database matching, server API-key checks, active membership, validation, rate limits and generic auth/recovery responses. HTTPS is required for secure hosted cookies. The app uses security headers/CSP, cache controls for admin routes, no-index rules for non-production, audit events and protected media grants. Client imagery/testimonials require approval and consent. No production resource, client database or Cloudinary asset was modified in this cleanup.

## 20. Tests and observed results

Local checks were run after a clean lockfile install. The Mongo suite used an isolated disposable loopback replica set; it did not target Atlas/client data. A separate read-only check of staging URLs confirmed HTTP health and public route responses, but did not authenticate or mutate staging.

| Check | Observed result |
|---|---|
| Unit tests (`npm run test:unit`) | 8 passed, 0 failed |
| Mongo integration (`npm run test:mongo`) | 23 passed, 0 failed, 1 optional browser case skipped |
| Typecheck (`npm run typecheck`) | Passed |
| Lint (`npm run lint`) | Passed after recursive generated-file ignores; the first run had scanned nested generated files and failed |
| Production build (`npm run build`, isolated output directory) | Passed; optimized build completed and 33 static pages generated. |
| Browser smoke (`npm run test:e2e:smoke`) | 1 passed; Chromium launched and navigated to the independent local HTTP fixture. This is infrastructure smoke only, not full website journey coverage. |
| CMS browser/API E2E (`npm run test:e2e:cms`) | 1 passed; authenticated Express CMS draft privacy, publish, archive and persistence workflow verified against a disposable replica set. |
| Admin visual fixture (`npm run test:e2e:visual-smoke`) | 6 passed. Fixed screenshot determinism by preserving the fixture's initial caret state; added a seven-width homepage overflow regression. |
| Production auth/booking E2E | 2 passed using generated fixture credentials and disposable local data; session persistence, logout and booking/enquiry admin visibility verified locally. |
| Clean dependency install (`npm ci`) | Passed; 305 packages installed from lockfile, no install errors. |
| Dependency audit (`npm audit`) | 0 vulnerabilities. Applied compatible, non-force updates to vulnerable transitive `cross-spawn` and `minimatch`; no major-version upgrade. |
| Staging health and public routes | Vercel `/`, `/api/health`, `/admin/login` and Render `/health` returned HTTP 200. Eight public/admin entry routes returned HTTP 200 and rendered an H1. Read-only checks only. |
| Staging responsive browser check | Before local fix, seven viewport widths showed horizontal overflow on the live homepage; other checked routes had none. The local source fix and seven-width regression pass, but the live deployment was not updated or rechecked. |
| Live admin login, session and logout | Not checked; no live credentials used. |
| Live Cloudinary upload/preview/delete and Atlas operations | Not checked; no credentials or client records used. |
| Docker execution | Not checked; Docker daemon was unavailable. |

The live site also reports a blocked Vercel feedback script under the existing CSP. The production CSP was not weakened. This console warning is separate from application health and needs a platform-supported resolution if the feedback widget is required.

Historical performance report values (local production server response timings including body transfer; **not** browser LCP/CLS/INP) were recorded before/after public CMS caching: home 2074/971 ms to 331/19 ms, about 1115/762 to 135/46, services 263/197 to 19/14, courses 454/241 to 95/35, portfolio 60/36 to 17/16, contact 218/140 to 22/11, booking 275/140 to 29/12, and admin landing 87/45 to 28/15. These are historical measurements from `PERFORMANCE_OPTIMIZATION_REPORT.md`; this cleanup did not repeat them and they do not establish current performance or Core Web Vitals.

## 21. Local installation and environment

Requirements: Node.js 22.13+ or 24+, npm and MongoDB Atlas or a local replica set. Copy `.env.example` to ignored `.env.local`; set `CMS_BACKEND=mongo`, `MONGO_API_ORIGIN`, a random server-only `MONGO_API_KEY` of at least 32 characters (matching on Next and Express), `MONGODB_URI`, `MONGODB_DATABASE=reenusri_dev`, `MONGO_STAGE=local`, and `MONGO_FRONTEND_ORIGIN`. Run `npm ci`. A local database can be started with `npm run dev:db` (optionally set `MONGO_LOCAL_BINARY`); run `npm run dev:api` and `npm run dev` in separate terminals. Create the first local admin with `npm run admin:create`. Never use seed/reset scripts against staging or production. `npm run test:mongo` requires an isolated local replica set or a `MONGO_TEST_BINARY` path.

Demo seed tooling uses deterministic IDs, `_demo_key`, `demo_content: true` and a version marker. It inserts only missing versioned demo records, protects singleton settings, and has dry-run/verify operations; reset is restricted to matching demo records and refuses when non-seed records reference them. Seeded testimonials remain drafts and unapproved. A historical seed report recorded sample content in both `reenusri_dev` and the explicitly requested `reenusri_staging` database, including 50 GridFS demo images. It also records a prior cleanup/reseed test and successful checks at that time. These are historical claims from `DATA_SEEDING_REPORT.md`, not a current database query. Treat all such rows/images as demonstration data pending image provenance and client content approval. Never run seed/reset on a client database as a cleanup operation.

Environment variables are enumerated in `.env.example`. For hosted environments set the correct deployment stage, approved HTTPS site/API origins, isolated Mongo database, matching API key, front-end origin and explicit media/notification flags. Do not put privileged secrets in `NEXT_PUBLIC_*` variables.

## 22. Git and checkpoint

The restored baseline is `57755cc493972619355c8917ffd789a981eaa2c8` on branch `restore-57755cc`. The local recovery branch `backup/pre-cleanup-57755cc` remains at that commit. The cleanup is prepared for review; no production deployment or database/media mutation was performed.

## 23. Vercel, Render and container deployment

`vercel.json` keeps `main` enabled and allows the restored branch `restore-57755cc` to create Preview deployments; all other branches remain disabled. Commit `2845e9831a55f81521e1892db47e82cb3920920d` (the deployment configuration plus the verified source release `455e226`) and documentation-only commit `7aece3cde40016054fd0108e1d9e9cb9f9b04386` were both reported **Deployment has completed** by the Vercel GitHub check for project `reenusri-staging` on 2026-12-07. The latest [deployment record](https://vercel.com/sunilvishwa200-2523s-projects/reenusri-staging/CMLwxtZy5xaVBwiHjBCmEFs1F853) requires Vercel account access and does not expose the public Preview URL. The previously supplied [staging URL](https://reenusri-staging-kt4mpc0qm-sunilvishwa200-2523s-projects.vercel.app) returned HTTP 200 for `/`, `/about`, `/services`, `/courses`, `/portfolio`, `/booking`, `/contact`, `/admin/login` and `/api/health`; these GET checks do not prove that this older generated URL serves the latest commit. The proposed branch alias could not be resolved from this environment. The separate `reenusri-makeup-artist-tutor` Vercel check failed; its authenticated build logs were unavailable and this failure was not changed because the requested target is staging.

Repository layout confirms the Next.js app and `package.json` are at the repository root; the build script is `node ./node_modules/next/dist/bin/next build`. The staging project's dashboard root/build overrides and Preview environment-variable presence were not inspectable: no Vercel CLI/auth session or dashboard access is available here. The local `.env.local` is development-only (`MONGO_STAGE=local`, `MONGODB_DATABASE=reenusri_dev`); its secrets were not printed or used for staging. Do not infer staging MongoDB/API/Cloudinary settings from those local values.

The Express container is `backend/Dockerfile`, built from repository root using `docker build -f backend/Dockerfile -t reenusri-api .`. Render may use this Dockerfile/root context or a Node service with `npm ci --omit=dev` and `npm run start:api`; health path is `/health`. Render health returned HTTP 200. The Render dashboard build/start settings and API-key consistency could not be inspected. The updated CI workflow installs from lockfile and runs the project's lint/type/unit/Mongo/build and Chromium smoke jobs. Docker image execution was not verified because the local daemon was unavailable.

For rollback, deploy the previous compatible commit and preserve the matching database/media state. Do not restore a database snapshot over newer customer writes without reconciling those writes first.

## 24. Internship evaluation (10 criteria)

This is a project self-assessment, not an externally supplied grading rubric.

| Criterion | Evidence/status |
|---|---|
| 1. Requirements analysis | CMS modules/workflows and approval boundaries are documented; final client UAT remains required |
| 2. UI/UX | Visual fixture passes; local homepage overflow fix passes 320–1920px regression. Full deployed accessibility/performance audit remains pending. |
| 3. Frontend implementation | Next.js App Router, server-rendered pages and interactive forms are implemented; optimized production build passed |
| 4. Backend implementation | Express routes, validation, Mongo services, media and booking logic exist; local integration suite passed |
| 5. API design/integration | Server-side Next-to-Express adapter implemented; Render health returned HTTP 200 and the Vercel staging deployment check passed; live app API connectivity remains unverified |
| 6. Database design | Mongo collections/indexes/transactions implemented; isolated suite passed; live Atlas access not tested |
| 7. Authentication/security | Hash-based credentials/session records, active account checks and protected routes implemented; local E2E passed; live sign-in not tested |
| 8. Testing/quality | Lint, typecheck, unit (8), Mongo integration (23 + 1 optional skip), production build (33 pages), smoke, CMS and auth/booking E2E passed; visual suite 6 passed; audit clean. |
| 9. Version control/documentation | Restored baseline and recovery checkpoint exist; consolidated master and concise README included |
| 10. Deployment/readiness | Restored branch Preview was reported deployed by Vercel; direct preview URL, dashboard variables, admin UAT and Docker runtime remain unverified |

## 25. Limitations, future work and conclusion

External email/WhatsApp delivery and automated reminders are not active by default; Cloudinary uploads are disabled; password recovery email is unavailable without an approved sender. Vercel reported Preview deployment success for the source release and current documentation revision, but the public Preview URL was not exposed by the available status API. Live screenshots of the deployed revision, admin login/modules, booking/enquiry submissions, Atlas operations, Cloudinary CRUD, Docker runtime, dashboard variable consistency, and full deployed accessibility/performance checks therefore remain unverified. The Windows browser-control runtime failed to initialize, and no staging admin credentials were available; no screenshots or state-changing staging tests were performed. A separate Vercel project Preview check failed and its logs require Vercel account access. Render `/health` returned HTTP 200. The staging homepage has a CSP-blocked Vercel feedback script warning; CSP was left intact. Sample content must not be published without client approval. Retrieve the deployment URL and complete protected staging UAT before final sign-off.


The application remains in its restored root layout and retains its existing source, UI, features, deployment files and data. Cleanup consolidates documentation, fixes CI/ignore scope and removes only verified unused dependencies; it does not certify final deployment readiness.

## Documentation consolidation inventory

The following prior documents were reviewed and their current implementation guidance, relevant historical evidence, limitations, or approval gates were condensed into this master. Sprint-specific intermediate reports and repeated checklists were removed after consolidation:

Root files: `CLOUDINARY_MIGRATION_REPORT.md`, `DATA_SEEDING_REPORT.md`, `DESIGN.md`, `PERFORMANCE_OPTIMIZATION_REPORT.md`.

Former `docs/` files: `ACCESSIBILITY_REPORT.md`, `ADMIN_DASHBOARD.md`, `AVAILABILITY_MANAGEMENT.md`, `BOOKING_MANAGEMENT_TEST_REPORT.md`, `BOOKING_MODULE.md`, `BROWSER_INFRASTRUCTURE_R2_REPORT.md`, `CI_CD_GUIDE.md`, `CLIENT_CONTENT_APPROVAL_CHECKLIST.md`, `CLIENT_MEDIA_MANAGEMENT_GUIDE.md`, `CLIENT_USER_GUIDE.md`, `CLOUDINARY_INTEGRATION_REPORT.md`, `CLOUDINARY_RELEASE_REPORT.md`, `CLOUDINARY_SETUP.md`, `CLOUDINARY_TEST_REPORT.md`, `CMS-001_IMPLEMENTATION_REPORT.md`, `CMS_WORKFLOW_TEST_MATRIX.md`, `DESIGN_SYSTEM.md`, `DEVELOPMENT_BACKLOG.md`, `DEVELOPMENT_LOG.md`, `E2E_001_CMS_ACCEPTANCE_STATUS.md`, `E2E_TESTING_GUIDE.md`, `EMAIL_SETUP_GUIDE.md`, `ENQUIRY_MANAGEMENT_TEST_REPORT.md`, `ENQUIRY_MODULE.md`, `FIX_001_VISUAL_FIXTURE_REPORT.md`, `FIX_003A_02_LIFECYCLE_REPORT.md`, `GO_LIVE_CHECKLIST.md`, `IMAGE_INVENTORY.md`, `MASTER_PROJECT_CHECKLIST.md`, `MCP_CAPABILITY_REPORT.md`, `MED-001_IMPLEMENTATION_REPORT.md`, `MED-002_IMPLEMENTATION_REPORT.md`, `MED-003_READINESS_REPORT.md`, `MEDIA_FAILURE_RECOVERY_REPORT.md`, `MEDIA_MANAGEMENT.md`, `MEDIA_RECONCILIATION_GUIDE.md`, `MEDIA_STORAGE_CONFIGURATION.md`, `MONGODB_CMS.md`, `MOTION_DESIGN_SYSTEM.md`, `NOTIFICATION_ARCHITECTURE.md`, `NOTIFICATION_MODULE.md`, `NOTIFICATION_TEST_REPORT.md`, `NOTIFICATION_WORKER_GUIDE.md`, `PASSWORD_RECOVERY_GUIDE.md`, `PERFORMANCE_REPORT.md`, `PRODUCTION_DEPLOYMENT_CHECKLIST.md`, `PRODUCTION_DEPLOYMENT_GUIDE.md`, `PRODUCTION_READINESS_REPORT.md`, `PROJECT_COMPLETION_CHECKLIST.md`, `PROJECT_TEST_MATRIX.md`, `QA_BASELINE.md`, `REMAINING_DEVELOPMENT_BACKLOG.md`, `ROLLBACK_GUIDE.md`, `SETTINGS_PUBLIC_MAPPING.md`, `SPRINT-002R_IMPLEMENTATION_REPORT.md`, `SPRINT-002_IMPLEMENTATION_REPORT.md`, `SPRINT-004_IMPLEMENTATION_REPORT.md`, `SPRINT-005_IMPLEMENTATION_REPORT.md`, `SPRINT-UI-003_IMPLEMENTATION_REPORT.md`, `SPRINT_006R2_REPORT.md`, `STAGING_AUTH_INVESTIGATION.md`, `UAT_CHECKLIST.md`, `UI_RELEASE_ACCEPTANCE_REPORT.md`, `UI_UX_IMPLEMENTATION_REPORT.md`, `UI_UX_IMPLEMENTATION_TRACKER.md`, `UI_UX_TEST_REPORT.md`, `UPDATED_PROJECT_AUDIT.md`, `WHATSAPP_SETUP.md`, `WHATSAPP_SETUP_GUIDE.md`, and `WORKING_TREE_REVIEW.md`.
