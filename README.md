# Reenusri Makeup Artist & Tutor

Website for Reenusri’s makeup artistry and training. The homepage introduces the artist and previews services, portfolio work, courses and testimonials. A homepage editor publishes approved content to those four sections.

## Getting started

Use Node.js 22.13 or later in the 22.x line, or Node.js 24 and later. From the repository root, use npm to install the locked dependencies and start the development server.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. In Windows PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`.

The public site runs without environment variables. The [.env.example](.env.example) lists the optional homepage editor settings and the public configuration names reserved for Supabase.

## Edit the homepage

1. Create a local `.env.local` and set `HOME_ADMIN_PASSWORD` to a unique, randomly generated password of at least 16 characters. Restart Next.js after changing it.
2. Open `http://localhost:3000/admin/home` and sign in.
3. Choose **Hero banner** to edit the headline or description, or choose a content list to add, edit, remove, or reorder entries. Select **Publish changes** to update the homepage.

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
| Courses | `/courses` |
| Testimonials | `/testimonials` |
| Booking | `/booking` |
| Contact | `/contact` |

## Project structure

| Location | Purpose |
| --- | --- |
| `src/app/(public)/` | Public App Router pages and shared site shell |
| `src/app/(admin)/admin/` | Password-protected homepage editor |
| `src/app/api/` | Reserved for future API route handlers |
| `src/components/layout/` | Header, navigation and footer |
| `src/components/ui/` | Reusable presentation components |
| `src/components/business/` | Service, portfolio, course and testimonial cards |
| `src/lib/site.ts` | Navigation and provisional public copy |
| `src/lib/validation/` | Shared Zod schemas for homepage content |
| `src/lib/utils/` | Reserved for shared utilities |
| `src/types/` | Shared TypeScript types |
| `public/images/` | Static images, including the illustrative homepage still life |

`@/` resolves to `src/`. Theme tokens live in `src/app/globals.css`. See the [design system](docs/DESIGN_SYSTEM.md) for component usage, or open `http://localhost:3000/component-preview` in development.

## Verify and run production locally

```bash
npm run lint
npm run typecheck
npm run build
npm run start
```

The stack uses Next.js App Router, React, strict TypeScript, Tailwind CSS, Lucide React and Zod. Supabase is planned for later database, authentication and storage work.

See [AGENTS.md](AGENTS.md) for project rules, the [project plan](docs/PROJECT_PLAN.md) for scope, and the [development log](docs/DEVELOPMENT_LOG.md) for verification history.
