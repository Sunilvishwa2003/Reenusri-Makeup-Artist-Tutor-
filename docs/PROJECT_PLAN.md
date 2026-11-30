# Project plan

## Project goal

Build a responsive website where visitors can learn about Reenusri’s makeup services and training, browse approved work and find booking and contact information.

## DEV-001 · Project initialization

- Set up Next.js App Router, React, strict TypeScript, ESLint, Tailwind CSS, Lucide React, Zod and npm.
- Establish the eight public routes, responsive site shell, provisional theme and clearly identified placeholder content.
- Reserve folders for admin pages, API handlers, validation and utilities. Document the project and reserve environment names for the future Supabase integration.
- Verify lint, TypeScript and the production build. Database connectivity, authentication, form submission and admin workflows belong to later tasks.

## Homepage and content editor

The homepage includes an artist introduction, featured services, portfolio, course highlights, testimonials and booking links. The homepage editor supports publishing the four content lists. Replace the illustrative imagery and starter copy with approved assets and information as they become available.

## DEV-005 · Services directory

The services directory and detail pages share a service model, publication gates, and booking slug contract.

## DEV-006 · Supabase CMS

- DEV-006A prepares migrations, the private media bucket, types and environment configuration.
- DEV-006B adds administrator Auth, recovery, authorization and dashboard.
- DEV-006C through DEV-006F cover the client catalogue, services, categories, artists, courses, gallery, packages, testimonials, FAQs, homepage and site settings.
- DEV-006G adds private booking and enquiry queues. DEV-006H connects approved content to public pages and verifies the release path.
- Provision the client Supabase project, import the 31 drafts and review the data and media before launch.

## DEV-007 · Portfolio and gallery

The public portfolio and CMS use the shared gallery, signed uploads, publication controls and approved display assets.

## DEV-008 · Makeup academy

The academy adds a published course directory, course details, shared instructors, structured syllabi, multiple batches and course enquiries. Seat allocation occurs when an administrator confirms admission. The homepage uses published courses.

## DEV-009 · Bookings and enquiries

The booking form creates pending requests with service snapshots. The CMS manages schedules, artist working hours, conflicts, private enquiries and calendar views. Customer transactions record notification events.

## DEV-010 · Notifications and communication

The existing outbox powers the administrator inbox, consent-based provider communication and appointment and course reminders. The worker manages leases and retries, and verified callbacks update delivery state.

## Later phases

DEV-011 covers the pre-release QA baseline, repeatable local regressions, SEO and response hardening, and the [production readiness checklist](PRODUCTION_READINESS.md).

Launch follows client approval and verification on the target Supabase project. Payment processing requires separate approved work.
