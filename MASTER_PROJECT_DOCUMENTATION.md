# Reenusri Makeup Artist & Tutor â€” Master Project Documentation

**Project status:** staging-oriented implementation; client content and media still require approval before publication. This document describes the repository after the monorepo restructuring. It does not claim that a staging or production deployment was changed or verified by this restructure.

## A. Project introduction

### Abstract

The project is a public makeup artist and academy website with an administrator dashboard for managing content, services, courses, bookings, enquiries, media and notifications. The Next.js application communicates server-to-server with a separate Express service. Express owns MongoDB access, account/session checks and media workflows. MongoDB Atlas or a local replica set stores application data; GridFS is the current default for media bytes, with Cloudinary available as an explicitly controlled provider.

### Problem, objectives and scope

The site gives visitors a responsive way to learn about services and training, browse portfolio work and send booking or course enquiries. The private dashboard lets an authorized administrator maintain the information and handle incoming requests without editing code.

Objectives are to:

- present approved business information across mobile and desktop;
- provide validated, secure booking and enquiry submission;
- let an active administrator manage CMS records and protected media;
- keep frontend and backend deployable independently while sharing typed domain rules;
- preserve existing database records, client media and behavior during code changes.

The system covers the public site, admin UI, API, MongoDB persistence, media delivery and staging deployment configuration. Live notification delivery, Cloudinary uploads and client publication remain disabled until their release and consent requirements are met. Interim/sample content is not approval to publish.

### Requirements

**Functional:** public pages; service/course/portfolio browsing; booking and enquiry forms; admin authentication and password recovery/reset; content CRUD and publication transitions; booking calendar and availability; course syllabus and admission management; media uploads, protected delivery and safe cleanup; admin notifications and settings.

**Non-functional:** strict TypeScript; validated server inputs; transactional writes on a replica set; least-privilege database access; private sessions and media grants; responsive and keyboard-accessible UI; no credentials in browser bundles or logs; repeatable workspace installs and tests; environment separation for local, staging and production.

## B. Requirement gathering and planning

The project requirements were gathered as a small-business marketing site plus a self-managed CMS. The implementation phases recorded in the project history were: public UI and design system; Next.js page/component development; Express/MongoDB CMS; administrator authentication; bookings, courses and enquiries; GridFS media and optional Cloudinary integration; notifications; performance/accessibility refinements; staging diagnosis; test and documentation cleanup.

Development uses short implementation and verification cycles. Business copy, prices, images, testimonials, contact details, consent and public policies are client-owned decisions. Use [the approval checklist](docs/CLIENT_CONTENT_APPROVAL_CHECKLIST.md) before publishing.

## C. Technology stack

| Technology | Purpose and reason |
| --- | --- |
| Next.js App Router | Server-rendered public pages, metadata, admin routes and same-origin HTTP handlers. |
| React | Component UI and limited client-side interactions. |
| TypeScript | Strict shared boundaries between pages, API and database records. |
| Tailwind CSS | Existing responsive visual system and reusable design tokens. |
| Node.js and Express 5 | Separate CMS API, authentication, validation and controlled media operations. |
| MongoDB / Atlas | Document persistence and replica-set transactions for CMS and booking mutations. |
| MongoDB Compass | Optional visual client for inspecting the selected database and collections. Choose the intended environment/database explicitly; do not paste credentials into screenshots or docs. |
| GridFS | Existing/default storage for media bytes and signed, expiring private access. |
| Cloudinary | Optional signed image/video provider; uploads remain off unless server-side provider settings are explicitly enabled and verified. |
| npm workspaces | One root lockfile and independent frontend, backend and shared package manifests. |
| Git / GitHub Actions | Version history, checkpoint and CI quality checks. |
| Vercel / Render | Separate Next.js and Express hosting targets. Vercel project root and source-outside-root options are dashboard settings; Render uses the repository root as Docker build context and `backend/Dockerfile`. |
| Playwright, Node test runner, ESLint, TypeScript | Browser, unit, integration, lint and type checks. |
| MotionSites and other MCP/design tools | Design exploration and implementation assistance; MCP use does not imply runtime dependencies. |

No Supabase implementation or migration is used. MongoDB is the selected CMS backend.

## D. System architecture

### Monorepo structure

```text
.
â”œâ”€â”€ frontend/                 # Next.js app and browser tests
â”‚   â”œâ”€â”€ src/app/              # Public, admin, and Next.js API routes
â”‚   â”œâ”€â”€ src/components/       # UI, business, admin and layout components
â”‚   â”œâ”€â”€ src/lib/              # Frontend CMS client and application helpers
â”‚   â”œâ”€â”€ public/               # Static fallback assets and icons
â”‚   â”œâ”€â”€ tests/                # Playwright and unit tests
â”‚   â”œâ”€â”€ next.config.ts
â”‚   â”œâ”€â”€ playwright.config.ts
â”‚   â””â”€â”€ package.json
â”œâ”€â”€ backend/                  # Express, MongoDB, scripts and integration tests
â”‚   â”œâ”€â”€ server.ts, app.ts, auth.ts, database.ts, ...
â”‚   â”œâ”€â”€ scripts/              # Local Mongo, demo seed and staging diagnostics
â”‚   â”œâ”€â”€ tests/mongo/          # Disposable-replica-set integration tests
â”‚   â”œâ”€â”€ Dockerfile
â”‚   â””â”€â”€ package.json
â”œâ”€â”€ packages/shared/          # Shared validators, domain logic and record types
â”œâ”€â”€ docs/                     # Operational guides and historical project notes
â”œâ”€â”€ .github/workflows/ci.yml
â”œâ”€â”€ package.json              # Workspace entry points and common tooling
â”œâ”€â”€ package-lock.json         # Single lockfile
â””â”€â”€ .env.example              # Blank/safe environment template
```

Frontend-local imports use `@/*`; cross-workspace imports use `@reenusri/shared/*`. Keep database credentials and provider SDK usage in `backend/`. Cross-layer record types and shared validation live in `packages/shared/`.

### Request and data flow

```mermaid
flowchart LR
  Browser --> Vercel[Next.js on Vercel]
  Vercel -->|server request + MONGO_API_KEY| Render[Express on Render]
  Render --> Atlas[(MongoDB Atlas replica set)]
  Render --> GridFS[(GridFS files and chunks)]
  Render -. optional, explicitly enabled .-> Cloudinary[Cloudinary]
  Vercel -->|same-origin page/API response| Browser
```

```mermaid
sequenceDiagram
  participant B as Browser
  participant N as Next.js
  participant E as Express
  participant M as MongoDB
  B->>N: Page request or form action
  N->>E: Validated CMS request + server-only API key
  E->>M: Query or transactional mutation
  M-->>E: Records/result
  E-->>N: Sanitized JSON response
  N-->>B: Rendered page or same-origin response
```

The browser does not receive `MONGO_API_KEY`, MongoDB credentials, or Cloudinary API secrets. Public reads are restricted to published CMS content. Admin writes require the private API key and an active admin session. Database mutation code creates a transaction and uses the CMS write guard so concurrent booking/content updates observe an ordered state.

### Authentication and media flow

```mermaid
sequenceDiagram
  participant A as Admin browser
  participant N as Next.js server
  participant E as Express
  participant M as MongoDB
  A->>N: Email and password over HTTPS
  N->>E: Sign-in with server key
  E->>M: Rate check; verify password and active profile
  E-->>N: Short-lived session token
  N-->>A: HttpOnly, SameSite=Lax session cookie
  A->>N: Dashboard request with cookie
  N->>E: Session header + server key
  E->>M: Verify session and active membership
  E-->>N: Authorized response
```

The cookie is HTTP-only, `SameSite=Lax`, path `/`, and secure on HTTPS. Sign-out revokes the backend session and clears the browser cookie. Password changes/recovery revoke existing sessions. Recovery responses are generic to avoid account enumeration; automated email delivery is unavailable until an approved provider is configured. A trusted operator can use the CLI reset flow.

For media, an authenticated administrator starts a validated upload. Express records an upload job and returns provider-specific, short-lived upload authorization. The bytes go to GridFS by default (or Cloudinary only under explicit settings). Express verifies completion and stores metadata/reference paths in MongoDB. Private reads use expiring grants. Deletion checks every registered CMS reference before removing provider bytes and metadata.

### Deployment architecture

- Vercel builds the `frontend` workspace. Set the Vercel project **Root Directory** to `frontend` and enable **Include source files outside of the Root Directory** so `packages/shared` is included. Vercel root-directory configuration is a project setting; `frontend/vercel.json` preserves branch deployment controls.
- Render builds from the repository root so the Docker build context contains all workspaces, with Dockerfile path `backend/Dockerfile`. The container starts only the backend workspace. Render health check path is `/health`.
- `frontend/.env.local` is not used. Local environment lives at root `.env.local`; npm workspace scripts load it explicitly. Hosted values come from each platform's secret store.
- This restructure changed repository configuration only. It did not deploy to Vercel/Render, edit platform environment variables, or change production resources.

## E. Public website modules

| Route | Functionality and dependencies |
| --- | --- |
| `/` | Homepage sections and featured services, portfolio, courses and testimonials; CMS reads homepage sections and referenced records. |
| `/about` | Artist introduction, journey, expertise, achievements, vision/mission and tutor sections; CMS/public site settings as configured. |
| `/services`, `/services/[slug]` | Published service catalogue, categories and service detail, packages and booking links. |
| `/courses`, `/courses/[slug]` | Course filters, batches, syllabus and enquiry form. |
| `/portfolio` | Published gallery/portfolio with media delivery and filters. |
| `/booking` | Validated booking form, availability and booking submission. |
| `/contact` | Approved contact information and general enquiry form. |
| `/testimonials` | Published testimonials only when client consent and content approval are recorded. |
| `/[policy]` | Approved privacy, terms and booking-policy content. |
| `/component-preview` | UI preview route for development/review. Do not treat it as a CMS workflow. |

The shared public shell contains brand, navigation, footer, metadata, WhatsApp contact where approved, skip navigation and responsive page layouts. Meaningful photos require alt text; decorative images are hidden from assistive technology.

## F. Administrator dashboard

Admin pages use `/admin/login`, `/admin/forgot-password`, `/admin/reset-password` and a protected dashboard under `/admin`. Protected modules include dashboard overview, CMS record list/create/edit, bookings, calendar, availability, course syllabus, media library, notification inbox and admin profile.

- **Authentication:** no public registration; passwords are salted and hashed; rate limits apply to login and sensitive operations; session validity requires an active `admin_profiles` record that matches the credential ID.
- **CMS:** typed module definitions expose allowed tables and fields. Zod schemas validate inbound values. Publication transitions and content writes are audited and transactional.
- **Bookings and enquiries:** the administrator can review intake, update status, assign services/artists, manage availability and convert eligible enquiries to bookings.
- **Academy:** courses, batches, syllabus modules/topics, course artists and admission enquiries are manageable.
- **Media:** upload status is displayed; upload, reconciliation, delivery and permanent delete actions are access controlled and reference checked.
- **Notifications/settings:** in-app intake notifications and configuration are supported. External channels remain off by default and require separate approved credentials and release verification.

Never include customer details, account credentials or session tokens in screenshots or reports.

## G. Database documentation

### Database rules and lifecycle

The backend requires a replica set (Atlas satisfies this) because related writes use transactions. Names are restricted to `reenusri_*`; `MONGO_STAGE` must agree with the configured production database. Never run tests or demo seeding against client or production data. The executable schema, record shapes and collection allow-lists are in `backend/database.ts` and `packages/shared/src/types/database.ts`.

`initializeDatabase` creates indexes idempotently and seeds only the singleton site settings, notification settings and homepage section skeletons with `$setOnInsert`; it does not wipe existing content. The optional local demo seeder creates marked fictional records only for `MONGO_STAGE=local`, and its own script documents its guarded, non-destructive update behavior. A real backup/restore must include `cms_files.files` and `cms_files.chunks` as well as MongoDB metadata.

### Collections and purpose

| Collections | Purpose and key fields |
| --- | --- |
| `categories` | Service/gallery category; `id`, `kind`, `slug`, title, publication state and ordering. |
| `artists`, `services`, `service_packages` | Artist profiles, service catalogue and package records; slugs, titles, descriptions, prices, media paths and publication/archive state. |
| `artist_services` | Many-to-many artist/service relationship keyed by both IDs. |
| `courses`, `course_batches`, `course_modules`, `course_topics`, `course_artists` | Academy catalogue, scheduled batches, ordered syllabus and instructor relationships. |
| `gallery`, `testimonials`, `faqs`, `homepage_sections`, `site_settings` | Public portfolio, consented testimonials, FAQs, home content and singleton business/policy/media settings. |
| `bookings`, `booking_services`, `booking_status_history` | Customer booking, chosen service snapshots, status history, schedule, reference and consent fields. |
| `enquiries`, `course_admissions` | General/service/course enquiries and linked admission outcome. Contact data and consent are private. |
| `artist_availability`, `artist_blocked_dates` | Weekly availability windows and exceptions. |
| `admin_credentials`, `admin_profiles`, `admin_sessions` | Hashed login material, role/display/active profile and expiring sessions. Profile and credential records share the administrator `id`. |
| `password_reset_tokens`, `rate_limits` | Hashed, expiring, one-time recovery tokens and expiring rate counters. |
| `media_assets`, `media_uploads`, `media_grants`, `cms_files.files`, `cms_files.chunks` | Provider metadata, upload jobs, expiring access grants and GridFS bytes. |
| `notifications`, `notification_settings`, `notification_templates`, `notification_outbox`, `notification_consents` | In-app notifications, delivery preferences/templates, idempotent outbox and consent/revocation state. |
| `audit_logs`, `cms_write_guard`, `service_catalogue_sources` | Admin audit trail, serialization guard and synchronized catalogue source tracking. |

Relationships are represented by IDs rather than destructive cascades: bookings link to customers/services/artists; course admissions link course, batch and enquiry; media paths are referenced by services, courses, profiles, branding and gallery records; every admin session references an admin ID whose profile must remain active. The source type `Rows` and collection-specific fields are the definitive field/type reference.

### Indexes and validation

Indexes include unique/sparse IDs and slugs, `(kind, slug)` categories, unique media paths, unique admin emails, unique homepage section keys, TTL expiration on sessions/recovery/media grants/rate limits, unique booking and enquiry references, notification idempotency, relationship uniqueness and scheduling lookup indexes. Validation happens at Express boundaries with Zod and again through operation-specific rules. Transactions and optimistic `updated_at` checks guard related updates.

## H. API reference

All examples use placeholder values. Express returns generic error objects and does not expose stack traces or credentials. The Next.js server calls Express using the secret `x-cms-key`; admin operations also carry the opaque `x-cms-session` value. Do not send the server key from browser code.

| Method and path | Description / access |
| --- | --- |
| `GET /health` | MongoDB ping and API health; no CMS key. |
| `GET /api/health` | Next.js health handler. |
| `POST /cms/auth/sign-in` | API-key protected sign-in; applies attempt limits; returns a session result or generic rejection. |
| `POST /cms/auth/recovery/request` | Generic `202` response; does not reveal whether an account exists. Delivery is unavailable absent an approved email provider. |
| `POST /cms/auth/recovery/consume` | Validates and consumes a single-use reset token. |
| `GET /cms/auth/session` | Requires API key and session; confirms active identity. |
| `POST /cms/auth/sign-out` | Revokes the submitted session. |
| `POST /cms/auth/password` | Requires active session; changes password and revokes sessions. |
| `GET /cms/media/status` | Authenticated provider/configuration status without secrets. |
| `GET /rest/v1/:table` | Typed/public published reads or authorized admin reads; filter and pagination parameters are validated. `HEAD` is supported by the handler. |
| `POST /rest/v1/rpc/portfolio_items` | Public portfolio query. |
| `POST /rest/v1/rpc/public_course_batches` | Public course batch query. |
| `POST /rest/v1/rpc/submit_notification_intake` | Public validated booking/enquiry intake with identity rate limiting and transactional persistence. |
| `POST /rest/v1/rpc/cms_*` | Authorized CMS, booking, availability, course, media-reconciliation and notification mutations. Names are listed in `backend/app.ts`; all inputs are checked and writes are transactional. |
| `/storage/v1/object/*` | Signed/authorized GridFS or provider media upload, read, info, and deletion routes; grants are short lived and private. |
| `/api/admin/media/signature` | Next.js admin upload-signature handler, session protected. |
| `/api/admin/media/delete/:id` | Next.js admin media deletion handler. |
| `/api/admin/media/:folder/:file` | Next.js private media route with authorization/grant checks. |
| `/api/media/:folder/:file` | Public delivery for referenced/published media only. |
| `/api/portfolio` | Next.js portfolio data handler. |

Important CMS RPC names include `cms_save`, `cms_transition`, `cms_save_course_syllabus`, `cms_update_course_enquiry`, `cms_create_booking`, `cms_convert_enquiry`, `cms_update_booking`, `cms_booking_settings`, `cms_save_artist_availability`, media upload lifecycle actions, `cms_remove_media`, media reconciliation scan/cleanup, `cms_booking_list`, `cms_booking_calendar`, `cms_update_profile`, `cms_notification_read`, and `cms_revoke_notification_consent`. Verify current source before adding a client.

Common responses include `200` for successful JSON, `202` for the generic recovery request, `204` for completed auth mutations, `400` for invalid fields, `401/403` for missing/invalid authority, `404` for unavailable actions, `409` for duplicate/conflicting content, `413` for upload size, `429` for throttling, and `503` for temporary backend failures. Some query handlers express counts via `Content-Range`.

## I. End-to-end workflows

1. **Visitor journey:** Next.js renders approved published content from server reads; links lead to service, course, portfolio, contact or booking detail.
2. **Booking:** the browser submits validated fields to a same-origin Next handler; Next sends to Express; Express validates schema, checks rate limits and availability, then writes booking, service snapshots and history atomically.
3. **Course enquiry:** selected course/batch and contact/consent fields are validated; Express persists the private enquiry and in-app notification in one safe workflow.
4. **Admin login/logout:** sign-in is proxied server-side; backend verifies credentials and active profile; Next sets the protected cookie. Dashboard requests revalidate session. Logout revokes it and clears the cookie.
5. **Content management:** active admin opens allowed module, saves with schema and concurrency checks, and audits the transaction. Public clients see only published/non-archived records.
6. **Media lifecycle:** upload intent, validated bytes, completion verification, metadata/reference linking, protected/public delivery depending on publication, then safe unlink and provider deletion only when no live references remain.
7. **Local to staging:** root npm workspaces install from one lockfile; local commands use `.env.local`; CI validates a commit; a reviewed staging deploy uses isolated Vercel/Render settings and Atlas database. Production promotion requires approval, backup and acceptance; no live deploy is part of this restructure.

## J. Development history and technical decisions

Project history records the move from an earlier CMS concept to the selected Express/MongoDB backend, administrator workflows and recovery, GridFS media with explicit Cloudinary controls, transactional booking/course workflows, media reconciliation, responsive UI and performance/accessibility reviews. In late November, the retired CMS provider paths were removed and the Mongo CMS, signed GridFS access, public pages and admin workflows were retained. Early December work added hashed, rate-limited recovery tokens with session revocation, transactional notification outbox records, settings and enquiry conversion workflows, media library/reference protections, reconciliation and recovery safeguards, and keyboard/accessibility corrections. Browser fixtures were expanded to exercise real sign-in, CMS publication and record lifecycle, booking/enquiry persistence, GridFS authorization/deletion and homepage edits using disposable replica sets. A visible-password option was added to operator CLI workflows while hidden input remains the default.

The staging administrator issue was traced to a branch mismatch: an earlier auth fix was on `main`, while Vercel's staging deployment followed `staging`. The regression fix was applied and pushed to `staging` as `32e7b8f`; Vercel reported success, and the staging site and health handler returned HTTP 200. A synthetic unknown-account request confirmed the generic rejection path, but the real administrator record was not checked because staging Atlas credentials were not available. Password resets remain an authorized operator action. Visual browser evidence also corrected a broken logout icon and its screenshot baseline. Historical implementation and test notes are consolidated in this document; active operational guides remain in `docs/`.

The current restructure creates workspaces without changing page design, API route names, database schema or records. Cross-layer code used by Express was extracted to `packages/shared`. Existing app code remains in `frontend`; API/integration tests and operational scripts live with `backend` or `frontend` according to their runtime. One lockfile remains at repository root.

## K. Testing and quality evidence

### Verified before the directory restructure

The pre-change baseline recorded immediately before moving files was:

| Check | Result |
| --- | --- |
| ESLint | Pass, zero warnings. |
| TypeScript | Pass for the existing app/backend. |
| Unit tests | 8/8 pass. |
| MongoDB integration | 23 pass; one pre-existing skip. Uses a disposable replica set/database. |
| Production build | Pass; 33 routes compiled. |
| Playwright smoke | 1/1 pass. |
| CMS E2E | 1/1 pass. |
| GridFS E2E | 1/1 pass. |
| Production-auth/booking/enquiry browser flows | 2/2 pass. |
| Visual smoke | 5/5 pass after refreshing the screenshot that showed the already-corrected logout icon. |

### Verification after the restructure

The first Windows clean install found Next SWC and Sharp native binaries locked by stale Node processes. After stopping only the processes holding those project files, npm 11 exposed missing optional-package entries in the lockfile; npm 10 repaired the lockfile in place and `npm ci` completed successfully. `package-lock.json` was retained. Frontend scripts now load the root `.env.local` through a Node import so Next workers do not inherit Node's unsupported `--env-file-if-exists` option. Playwright is limited to `*.spec.ts`, runs with one worker because its fixtures share `frontend/.next`, and gives the Mongo-backed visual suite longer setup and UI assertion timeouts for this Windows runner.

Verified on 2026-12-07 after the moves and fixes:

| Check | Result |
| --- | --- |
| Clean workspace install | `npm ci` passed using npm 10; lockfile retained. |
| ESLint | Pass, zero warnings. |
| TypeScript | Pass for Next route type generation, frontend and backend. |
| Unit tests | 8 passed, 0 failed. |
| MongoDB integration (latest run) | 23 passed, 0 failed, 1 optional live-browser test skipped; disposable loopback replica set. Guarded Cloudinary provider tests passed, but no staging Cloudinary credentials or media were used. |
| Production build | Pass; 33 routes generated/compiled. |
| Full Playwright suite | 10 passed, 0 failed, 1 Cloudinary live-provider placeholder skipped. The separate guarded Mongo/Cloudinary provider integration suite passed 24/24. |
| Route sweep | 13 public routes and 18 authenticated admin modules returned successfully; `/admin/profile` was separately confirmed HTTP 200 with its heading and form. |
| Health/API | Next `/api/health` returned 200; CMS, booking, enquiry and media browser checks exercised the Express API and MongoDB. |
| Current staging alias smoke | All 11 public routes returned HTTP 200. The 18 admin routes returned 307 to `/admin/login` without a session, confirming the auth redirect only; no authenticated staging dashboard test was possible. The alias is not confirmed to serve the new monorepo build. |
| Local production responsive/accessibility regression | Latest browser suite verifies hero art direction, no horizontal overflow at 320, 375, 390, 768, 1024, 1440 and 1920px under normal and reduced motion, and Axe `color-contrast`/`region` rules on the generated production fixture. 3/3 production-auth tests passed. This does not establish behavior on the staging alias until a successful current deployment is confirmed. |
| Current staging alias browser | Previous live run found overflow at all seven widths under normal motion, plus `home-section-arrive` perspective animation absent from current source. Alias is not confirmed to serve the current build; retest after deployment. |
| Current staging alias accessibility/performance | Previous single-run Axe report found three contrast targets and one landmark violation. A browser-native run reported TTFB 197ms, FCP 1.8s, LCP 11.2s, CLS 0.406, load 11.6s and 1.15MB transfer. These findings are stale-build diagnostics, not a valid before/after comparison. Current local source fixes the floating-contact landmark; repeated live performance measurements and contrast verification remain blocked by deployment failure. Lighthouse could not connect to its Chrome DevTools endpoint. |
| Container build | Not run: Docker CLI is installed, but the Docker daemon pipe is unavailable. Dockerfile and workspace paths were checked statically. |
| Dependency audit | Pass; compatible transitive `cross-spawn` and `minimatch` fixes were written to the lockfile; clean `npm ci` reports 0 vulnerabilities. No direct dependency ranges were changed. |

The guarded Cloudinary provider integration used the locally configured provider credentials and generated disposable test media; upload authorization, preview, delivery, deletion and cleanup passed. The separate Playwright live-provider placeholder remains skipped. This verifies provider behavior only; it does not verify the Cloudinary credentials configured in staging. Staging Vercel/Render secrets, Atlas records and live administrator login were not read or changed in this restructuring task.

### Known test limits

Mongo tests need a disposable local replica set (`MONGO_TEST_BINARY` or a safe `MONGODB_TEST_URI`); never use client/production data. Browser tests may need a local MongoDB executable and installed Playwright browser. External provider tests must use generated assets and isolated staging credentials.

The prior accessibility report recorded zero automated axe violations on 10 tested local public routes after the accessible-name fix. Nine contrast results required manual review. Keyboard checks covered skip navigation, gallery close/focus return, booking-step focus and course-syllabus operation; screen-reader, voice-control, high-contrast, zoom and real-device acceptance remain manual follow-ups. The historical Lighthouse mobile scores were home 92, services 96, portfolio 92, courses 95 and booking 100; desktop was 100 on the five measured routes. These were local synthetic-data runs, not staging performance guarantees. Latest production-fixture tests pass the tested contrast and landmark rules. The staging alias still reports the older 11.2s LCP / 0.406 CLS, but Vercel has not confirmed deployment of this source, so there is no comparable before/after measurement and the requested web-vitals targets are not verified.

## L. Installation, environment and deployment

### Local workflow

```powershell
npm.cmd ci
npm.cmd run dev:db       # optional local mongod on loopback
npm.cmd run dev:api      # Express
npm.cmd run dev          # Next.js
```

The local Mongo script stores data under ignored root `.data/mongodb` and writes a root `.env.local` only if absent. Frontend/backend workspace commands load that root file. Create/reset admins with `npm.cmd run admin:create` and `npm.cmd run admin:reset-password`; never place password values in source control.

### Environment variable map

Use `.env.example` as the blank template; actual values are private and intentionally omitted here.

| Scope | Variables |
| --- | --- |
| Frontend server | `CMS_BACKEND`, `MONGO_API_ORIGIN`, `MONGO_API_KEY`, `DEPLOYMENT_ENV`, `SITE_URL`, `MONGO_PRODUCTION_API_ORIGIN`, `MONGO_STAGING_API_ORIGIN`, approved public `NEXT_PUBLIC_WHATSAPP_NUMBER`. |
| Express | `MONGODB_URI`, `MONGODB_DATABASE`, `MONGODB_PRODUCTION_DATABASE`, `MONGO_STAGE`, matching `MONGO_API_KEY`, `MONGO_FRONTEND_ORIGIN`, `BACKEND_HOST`, `BACKEND_PORT`/host `PORT`. |
| Media | `MEDIA_STORAGE_PROVIDER`, `CLOUDINARY_UPLOADS_ENABLED`, server-only Cloudinary API key/secret and public cloud name, upload limits. Defaults are GridFS and Cloudinary off. |
| Notifications | `NOTIFICATIONS_MODE`, worker and provider flags/credentials. Default delivery is off. |
| Admin bootstrap | `CMS_ADMIN_EMAIL`, `CMS_ADMIN_PASSWORD`, `CMS_ADMIN_DISPLAY_NAME`, backend-only and removed after one-time bootstrap. |
| Testing | `MONGO_TEST_BINARY`, `MONGODB_TEST_URI`, test-only ports/flags. Use generated disposable databases only. |

Production/staging must use separate keys, database users, Atlas databases and service origins. `MONGO_API_KEY` must be a matching server-only secret of at least 32 characters between Next and Express. `NEXT_PUBLIC_*` is browser-visible.

### Vercel and Render checklist

1. Vercel Root Directory: `frontend`; enable **Include source files outside of the Root Directory** for `packages/shared`; use the workspace build script and root workspace lockfile. Check `frontend/vercel.json` branch rules. This task did not alter Vercel project settings.
2. Render service: build context/repository root; Dockerfile path `backend/Dockerfile`; health path `/health`; `BACKEND_HOST=0.0.0.0`; configure Atlas egress and isolated staging env in Render's secret manager. Do not set a production database/URI on staging.
3. Set Next `/api/health` and Express `/health` checks. Check both before a staging browser acceptance pass.
4. Keep Cloudinary and external notifications disabled until their separate release/approval gates are passed.
5. Staging verification requires Vercel and Render secret configuration, the actual preview URL, the matching staging API key, and a test account. Do not put any of those values in this document.

### Project and staging references

- Git repository: [Sunilvishwa2003/Reenusri-Makeup-Artist-Tutor-](https://github.com/Sunilvishwa2003/Reenusri-Makeup-Artist-Tutor-).
- Staging website: [Vercel staging deployment](https://reenusri-staging-kt4mpc0qm-sunilvishwa200-2523s-projects.vercel.app/). The supplied administrator page is `/admin/login`.
- Backend: Render service URL is not recorded because the Render project dashboard and service credentials are unavailable in this workspace. Configure the Render service with repository root as build context, `backend/Dockerfile`, startup via that Dockerfile, and `/health` as health check.
- Staging persistence target: MongoDB Atlas database `reenusri_staging`; staging runtime secrets must be configured in Vercel and Render secret settings, never in this document or a local dev `.env.local`.
- Current local `.env.local` is explicitly `MONGO_STAGE=local` and `MONGODB_DATABASE=reenusri_dev`; its credentials were not used for staging verification or deployment.
- Staging deployment workflow: commit `b8eeb5d` was pushed to `staging`; GitHub CI and browser smoke jobs passed. Vercel's staging check for the monorepo commit failed, and the documentation follow-up `45ccd53` also failed at 2026-12-07 12:24:43 UTC. The public status requests `npx vercel inspect dpl_8tT7Gmpto8diFXPiLR5XMS7kB2Qa --logs`. The Vercel deployment page did not expose logs, and this environment has no Vercel CLI session/token or dashboard access, so the underlying failure reason is unknown and cannot be safely fixed here. A separate Vercel project check failed; its settings were not changed. The supplied staging URL returned HTTP 200 for `/api/health` (`{"status":"ok"}`) and `/admin/login`, but this does not prove the monorepo commit is deployed. No Render deployment was listed for the commit; its URL and dashboard settings are unavailable. Local `.env.local` targets `reenusri_dev`, not staging. Staging secrets, API-key parity, Atlas connectivity, admin session lifecycle and staging Cloudinary operations remain unverified.

### Backups and recovery

Back up the database and GridFS collections together. Rehearse restore to a separate database, preserve client records/media and verify reference integrity. Application rollback does not reverse database writes. Use [rollback guidance](docs/ROLLBACK_GUIDE.md); do not delete records to roll back code.

## M. Evaluation and final status

| Criterion | Status | Evidence and remaining work |
| --- | --- | --- |
| UI/UX design quality | PASS | Design system and page layouts were preserved; visual admin/homepage editing fixtures passed. Final brand and content approval remains client-owned. |
| Responsiveness | PARTIAL | Latest local production browser fixture has no overflow at all seven widths under normal and reduced motion. The reachable staging alias still reflects an unconfirmed older build; physical devices/manual zoom and post-deployment staging retest remain outstanding. |
| Frontend functionality | PASS | Build passed; public page routes, booking/contact flows, homepage editor, service/category/artist editing, session boundaries and logout passed local browser checks. |
| Backend functionality | PASS | 23 isolated MongoDB integration tests passed across auth, CMS, bookings, enquiries, GridFS and media lifecycle. |
| API integration | PASS | Local Next health and browser-driven CMS, booking, enquiry, and GridFS requests reached the Express service and disposable MongoDB. Live staging secrets were not inspected. |
| MongoDB database management | PASS | Schema/index/transaction behavior passed against a generated replica set/database; no existing client database was used or modified. |
| Admin dashboard functionality | PASS | All 18 navigation modules rendered with a generated admin session; production browser coverage also verified login, session persistence, services, booking/enquiry views and logout. |
| Code quality and project structure | PASS | Workspace install, lint, frontend/backend typecheck, unit tests and production build pass after the restructuring fixes. |
| Creativity and problem-solving | PASS | Makeup/academy site features include a custom Mongo CMS, secured sessions, signed media, media reconciliation and booking workflows. |
| Deployment and documentation | PARTIAL | Workspace deployment files pass static review. GitHub status reports Vercel failures for commits `45ccd53` and current `22e2d66`; Vercel build logs are private and CLI/dashboard access is unavailable here, so the actual failure remains undiagnosed. Render deployment, staging secrets/Atlas, live admin acceptance and staging media remain unverified. Docker daemon unavailable. |

### Final checklist and remaining work

- [x] Created a local Git checkpoint before moving files; it is not pushed.
- [x] Split frontend, backend and shared domain code into npm workspaces.
- [x] Updated imports, local environment loading, Next config, Docker, Vercel source config, CI scripts, README and project instructions.
- [x] Preserved app code, tests, environment template, data scripts and database records; no production deployment was modified.
- [x] Restored dependencies with `npm ci` without deleting `package-lock.json`; corrected Windows env loading and Playwright test selection.
- [x] Reran lint, frontend/backend typecheck, unit (8 passed), Mongo integration (23 passed, 1 optional test skipped), production build and local browser checks; production-auth (3) and visual CMS (5) browser tests passed.
- [x] Checked production hero selection and overflow at 320, 375, 390, 768, 1024, 1440 and 1920px with normal and reduced motion; targeted Axe contrast/region checks passed on the local production fixture.
- [x] Consolidated the relevant development history here and removed `docs/DEVELOPMENT_LOG.md` after confirming no remaining references.
- [ ] Inspect the failed Vercel staging build logs using the authenticated Vercel CLI command above (`npx vercel inspect dpl_8tT7Gmpto8diFXPiLR5XMS7kB2Qa --logs`), fix the reported staging build issue, and confirm the exact latest source commit is deployed. Verify Vercel Root Directory/outside-source settings and Render root build context/Dockerfile settings in their dashboards.
- [ ] Verify staging environment values/key parity and Atlas connectivity, then test a real administrator login, dashboard modules, session persistence/logout, and authorized Cloudinary upload/preview/delivery/deletion. Staging credentials were unavailable; no password was reset.
- [ ] Finish manual accessibility review, broader create/edit/archive browser coverage, representative staging performance checks and backup/restore rehearsal.
- [ ] Keep external notification delivery, Cloudinary cutover and provider failure-injection work disabled until their separate approval and test gates are met.

**Checkpoint:** `50b7250` (`Checkpoint sidebar and admin reset diagnostics`). Restructure commit `b8eeb5d` (`Restructure project into npm workspaces`) was pushed to the dedicated `staging` branch. Latest known Vercel status for `staging` HEAD `22e2d66` is failure; this workspace cannot write `.git` or access Vercel logs, so the local uncommitted source fixes below are not deployed. Render and live acceptance verification remain incomplete.

**Files moved:** Next app/config/assets/tests into `frontend/`; Express tests and scripts into `backend/`; shared type/domain modules into `packages/shared/`; Vercel config into `frontend/`.

**Files added or updated:** root/npm workspace manifests and lockfile; `frontend/package.json`, `backend/package.json`, `packages/shared/package.json`; workspace TypeScript configs; backend Dockerfile; `frontend/next.config.ts`, `frontend/load-root-env.mjs`, Playwright/Vercel config and visual snapshot; `.github/workflows/ci.yml`; `.gitignore`, `.dockerignore`, ESLint config, `AGENTS.md`, `README.md`, and this document. No tracked client data, media or application feature file was intentionally deleted.

**Empty placeholders removed:** moved the three now-unneeded empty `.gitkeep` files from the app API/admin directories and empty utility folder.

**Documentation cleanup:** the following completed sprint, audit and test snapshots were consolidated into this document and removed as duplicate historical reports: `ACCESSIBILITY_REPORT.md`, `BOOKING_MANAGEMENT_TEST_REPORT.md`, `BROWSER_INFRASTRUCTURE_R2_REPORT.md`, `CLOUDINARY_INTEGRATION_REPORT.md`, `CLOUDINARY_RELEASE_REPORT.md`, `CLOUDINARY_TEST_REPORT.md`, `CMS-001_IMPLEMENTATION_REPORT.md`, `ENQUIRY_MANAGEMENT_TEST_REPORT.md`, `E2E_001_CMS_ACCEPTANCE_STATUS.md`, `FIX_001_VISUAL_FIXTURE_REPORT.md`, `FIX_003A_02_LIFECYCLE_REPORT.md`, `MASTER_PROJECT_CHECKLIST.md`, `MED-001_IMPLEMENTATION_REPORT.md`, `MED-002_IMPLEMENTATION_REPORT.md`, `MED-003_READINESS_REPORT.md`, `MCP_CAPABILITY_REPORT.md`, `NOTIFICATION_TEST_REPORT.md`, `PROJECT_COMPLETION_CHECKLIST.md`, `PROJECT_TEST_MATRIX.md`, `PRODUCTION_READINESS_REPORT.md`, `QA_BASELINE.md`, `SPRINT-002_IMPLEMENTATION_REPORT.md`, `SPRINT-002R_IMPLEMENTATION_REPORT.md`, `SPRINT-004_IMPLEMENTATION_REPORT.md`, `SPRINT-005_IMPLEMENTATION_REPORT.md`, `SPRINT-UI-003_IMPLEMENTATION_REPORT.md`, `SPRINT_006R2_REPORT.md`, `STAGING_AUTH_INVESTIGATION.md`, `UI_RELEASE_ACCEPTANCE_REPORT.md`, `UI_UX_IMPLEMENTATION_REPORT.md`, `UI_UX_IMPLEMENTATION_TRACKER.md`, `UI_UX_TEST_REPORT.md`, `UPDATED_PROJECT_AUDIT.md`, `WORKING_TREE_REVIEW.md`, `DEVELOPMENT_BACKLOG.md`, and `REMAINING_DEVELOPMENT_BACKLOG.md`. Active setup, client, media, booking, notification, testing and deployment guides remain available under `docs/`.
