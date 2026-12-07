# CLD-008 release report

SPRINT-002R remains partial. Production Cloudinary activation is not approved; see [SPRINT-002R report](SPRINT-002R_IMPLEMENTATION_REPORT.md).

> **Sprint 002 update (2026-11-30):** Cloudinary has isolated application-level evidence but is still **not approved for client activation**. The active configuration remains GridFS/disabled. See [MED-003 readiness report](MED-003_READINESS_REPORT.md) for the cutover/rollback result and blockers.

**Status: NOT READY FOR CLIENT USE. Production Cloudinary uploads remain disabled.** No external deployment or client-media migration was performed.

## Current architecture and configuration

Next.js renders the public site and administrator interface. Its server talks to the authenticated Express CMS, which stores records in MongoDB. The controlled `/api/media/` route checks published references and proxies authorized media from GridFS or authenticated Cloudinary delivery. Existing GridFS assets are not migrated. Express selects new-upload storage only with `MEDIA_STORAGE_PROVIDER` and `CLOUDINARY_UPLOADS_ENABLED`; credentials do not select a provider. The current release default is GridFS with Cloudinary uploads disabled. Cloudinary credentials must be supplied through deployment secrets to the backend, the MongoDB URI and CMS API key must remain server-side, and the frontend and backend origins must match the deployment. `.env.example` contains no actual Cloudinary API values. A non-destructive authenticated Cloudinary `ping` succeeded against the ignored local environment on 2026-11-30 without printing credentials. Production hosting configuration and its secrets have not been verified in this task.

## Evidence and limitations

The CLD-008 isolated browser test uploaded a generated PNG, verified provider metadata and MongoDB persistence, previewed the image, attached it to a published hero, decoded it at seven widths, removed the reference and deleted the test asset. A separate provider fixture verified unpublished-media restrictions. All 13 MongoDB/browser tests passed, including an added expired-intent and unauthorized-upload regression. GridFS upload and deletion regression tests passed; public GridFS decoding and the complete restart, replacement and rollback journeys remain unverified. The full results and incomplete cases are in [Cloudinary test report](CLOUDINARY_TEST_REPORT.md); the field inventory is in [Cloudinary integration report](CLOUDINARY_INTEGRATION_REPORT.md).

Lint, `npm run typecheck`, production build, 12 unit tests, 11 local integration tests and 4 local security tests passed. `npx tsc --noEmit` could not launch because the workspace path contains `&`; the project typecheck invokes the local TypeScript compiler directly and passed. The isolated hero image request measured 559 ms and 395 transferred bytes for an 8×8 generated image at a 390px viewport; it is not a production performance measure.

The supported CMS selectors cover existing homepage sections, services, categories, artists, courses, gallery, testimonials and the main logo. Mobile/carousel hero images, various banners, package images, dedicated branding and default SEO images remain missing. Bulk deletion, usage display, orphan reconciliation and comprehensive failure recovery remain incomplete. The public media proxy uses original images; authenticated responsive transformations have not been verified.

## Backup and recovery

Before activation, establish and test an encrypted backup of MongoDB including GridFS files and chunks, together with a separately secured copy of required Cloudinary originals and a manifest mapping media records to provider assets. The existing backup document contains legacy-platform guidance and does not establish a verified MongoDB/Cloudinary restore procedure. A restoration drill, retention policy and authorized operators are still required. Provider deletion may be irreversible; a database backup alone cannot restore a deleted Cloudinary asset.

## Rollback while uploads remain blocked

Set `MEDIA_STORAGE_PROVIDER=gridfs` and `CLOUDINARY_UPLOADS_ENABLED=false`, then restart Express to block new Cloudinary intents while retaining controlled delivery for existing media. A previously issued Cloudinary intent cannot finalize after the switch; cleanup stays retriable until provider deletion is confirmed. For a code rollback, restore the last verified release's application and configuration without deleting MongoDB records, GridFS files or Cloudinary assets. Retain the existing controlled media delivery routes and verify that published images still load. If rollback also reverts those routes, Cloudinary delivery may stop; do not assume it remains available. Preserve logs without secrets and investigate failed operations. No production rollback drill has been performed. See [media storage configuration](MEDIA_STORAGE_CONFIGURATION.md).

## Blocking work

Complete the missing image fields and public rendering; validate all upload formats, failure cases and administrator workflows; complete reference tracking, replacement, deletion and reconciliation; perform isolated security, GridFS, restart and rollback tests; verify production deployment secrets and backups; and rerun the complete release suite. The explicit provider-selection policy is now in place, but it does not remove the remaining release blockers. Do not remove the upload block until every mandatory condition is satisfied.
