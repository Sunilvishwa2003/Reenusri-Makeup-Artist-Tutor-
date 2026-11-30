# Reenusri Makeup Artist & Tutor

Website for Reenusri’s makeup artistry and training. The homepage introduces the artist and previews services, portfolio work, courses and testimonials. The Express and MongoDB CMS manages public content and private customer queues.

## Getting started

Use Node.js 22.13 or later in the 22.x line, or Node.js 24 and later. From the repository root, use npm to install the locked dependencies and start the development server.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. In Windows PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`.

The public site starts in preview mode with no CMS configured. Follow the [Express and MongoDB setup](docs/MONGODB_CMS.md) to configure the backend and provision your administrator.

For a hosted release, start with [deployment preparation](docs/DEPLOYMENT_GUIDE.md), [environment settings](docs/PRODUCTION_ENVIRONMENT.md) and the [go-live checklist](docs/GO_LIVE_CHECKLIST.md). GitHub CI runs with disposable fixtures. Vercel promotion requires the approved release and target.

## Manage the website

1. Configure an isolated MongoDB database and the Express service using [.env.example](.env.example).
2. Start Express with `npm run dev:api` and Next.js with `npm run dev`.
3. Provision the administrator with `npm run admin:create`. Open **Admin Dashboard** in the footer or visit `/admin/login` and review drafts before publishing.

The existing Supabase setup is available for installations using the legacy backend. [Supabase setup](docs/SUPABASE_SETUP.md)

See the [admin dashboard](docs/ADMIN_DASHBOARD.md), [client guide](docs/CLIENT_USER_GUIDE.md), [database schema](docs/DATABASE_SCHEMA.md), [courses module](docs/COURSES_MODULE.md), and [booking workflow](docs/BOOKING_MODULE.md).

## Edit the homepage in legacy mode

1. Create a local `.env.local` and set `HOME_ADMIN_PASSWORD` to a unique, randomly generated password of at least 16 characters. Restart Next.js after changing it.
2. Open `http://localhost:3000/admin/home` and sign in.
3. Choose **Hero banner** to edit the headline or description, or choose a content list to add, edit, remove, or reorder entries. Select **Publish changes** to save the homepage content. Featured service copy stays in development until approved in the [services catalog](docs/SERVICES_MODULE.md).

Use an HTTPS image URL or a file path under `/images/` for approved images. Add a short image description. Replace the labeled sample entries and publish testimonials, photos, and ratings with the client's permission.

The starter entries, image references, artist introduction, and approved brand strengths are configured in `src/data/homepage.ts`. Existing published lists take priority over starter entries. Set `SITE_URL` to the approved HTTPS site origin to include the homepage’s Open Graph image and URL.

Changes are stored in `.data/homepage.json` by default. For a single-instance deployment, point `HOME_CONTENT_DIRECTORY` at a writable persistent volume, back it up, and serve the editor over HTTPS. Use managed authentication and shared storage before scaling the editor across multiple instances.

## Public routes

| Page | Route |
| --- | --- |
| Home | `/` |
| About | `/about` |
| Services | `/services` |
| Portfolio | `/portfolio` |
| Courses | `/courses`, `/courses/[slug]` with CMS configuration |
| Testimonials | `/testimonials` |
| Booking | `/booking`, with optional `service` and `artist` slug preselection |
| Contact | `/contact`, with makeup and general enquiries, plus course admission and batch preselection |
| Policies | `/privacy-policy`, `/terms-and-conditions`, `/booking-policy`, listed after approved text is configured |

## Project structure

| Location | Purpose |
| --- | --- |
| `src/app/(public)/` | Public App Router pages and shared site shell |
| `src/app/(admin)/admin/` | Admin dashboard, account routes and legacy homepage editor |
| `src/app/api/` | Password recovery callback and authorized media serving |
| `src/components/layout/` | Header, navigation and footer |
| `src/components/ui/` | Reusable presentation components |
| `src/components/business/` | Service, portfolio, course and testimonial cards |
| `src/lib/site.ts` | Navigation and provisional public copy |
| `src/lib/validation/` | Shared Zod schemas for homepage content |
| `src/lib/utils/` | Reserved for shared utilities |
| `src/types/` | Shared TypeScript types |
| `supabase/` | Migrations, catalogue seed and database tests |
| `public/images/` | Static images, including the illustrative homepage still life |

`@/` resolves to `src/`. Theme tokens live in `src/app/globals.css`. See the [design system](docs/DESIGN_SYSTEM.md) for component usage, or open `http://localhost:3000/component-preview` in development.

## Verify and run production locally

Run the QA suite with disposable fixtures. Install the three Playwright engines once before browser testing. On Windows, use `npm.cmd` if PowerShell blocks npm's script shim.

```bash
node ./node_modules/playwright/cli.js install chromium firefox webkit
npm test
npm run test:unit
npm run test:integration
npm run test:security
npm run test:e2e
npm run test:coverage
npm run test:performance -- current
```

Browser tests build a separate production copy and start the app and synthetic Supabase endpoints on loopback ports 3230 and 3231. Set `QA_PORT` to change the pair. Use `QA_CHROME_PATH` to specify a local Chrome executable for Lighthouse. Screenshots and audit results are saved under `test-results/`. The coverage command reports exercised unit-test source files.

For isolated Supabase acceptance and environment setup, see the [QA plan](docs/QA_TEST_PLAN.md), [Supabase guide](docs/SUPABASE_SETUP.md) and [release status](docs/PRODUCTION_READINESS.md).

The workstation used for DEV-011 blocked a WebKit library under Windows Code Integrity. Run the WebKit case on a supported environment where its browser dependencies can load. The [execution report](docs/TEST_EXECUTION_REPORT.md) records the exact failure.

```bash
npm run lint
npm run typecheck
npm run build
npm run start
```

The stack uses Next.js App Router, React, strict TypeScript, Tailwind CSS, Lucide React, Zod and Supabase for database, authentication and storage. See [testing](docs/TESTING.md) for database and release checks.

See [AGENTS.md](AGENTS.md) for project rules, the [project plan](docs/PROJECT_PLAN.md) for scope, and the [development log](docs/DEVELOPMENT_LOG.md) for verification history.
