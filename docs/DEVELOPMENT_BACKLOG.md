# Development backlog

## SPRINT-005 follow-up

- Implement and test approved email/WhatsApp adapters, templates, consent checks, webhook signatures, retry scheduling, and worker lifecycle before any live enablement.
- Complete the CMS browser editor matrix with generated records and document responsive/keyboard evidence.

## SPRINT-004 follow-up

- Capture a clean isolated browser-suite result for the settings, booking-note and enquiry-note assertions.
- Complete the per-module create/edit/publish/archive/restore browser matrix with generated data only.
- Run manual keyboard/screen-reader and physical-device checks, then staging UAT with client-approved content.
- Keep normal Cloudinary uploads disabled pending production activation approval and separately tracked failure-injection work.

## SPRINT-UI-003 remaining work

- Run a dedicated controlled slow-network upload transport test outside the all-in-one browser regression.
- Complete representative Lighthouse/LCP/CLS testing, manual screen-reader/device testing and staging UAT.
- Complete remaining editor permutations using approved client content only.

## SPRINT-UI-002 update

Stitch is excluded by project-owner direction and is no longer a delivery dependency. Continue with the existing Next.js component system and MotionSites research only. Remaining UI work should prioritize complete public/admin workflow verification, manual accessibility, representative performance baselines and staging UAT rather than a design-tool migration.

SPRINT-UI-001 implemented a focused visual foundation and verified its affected service-category, route, accessibility, media, and session paths. The sprint remains partial: it did not redesign or exhaustively exercise every page and administrator workflow, and Stitch design generation was unavailable without authentication.

## UI/UX release work

1. Stitch is excluded by the project owner for SPRINT-UI-002. Do not authenticate it or generate Stitch designs; continue with the established local design system and MotionSites research.
2. Complete the cohesive page-level redesign for About/artist detail, service/package/detail views, portfolio and lightbox touch navigation, academy/course/detail/admission flows, testimonials, booking/enquiry/contact forms, policies, and all relevant loading, error, empty, and confirmation states.
3. Complete the administrator workflow refinement for login, all editors and detail/new routes, responsive tables, search/filter/pagination, dialogs, upload/replacement/removal, unsaved changes, reconciliation, retry/failure states, and mobile navigation. Add controls only where backend support already exists.
4. Expand browser coverage beyond listing routes to public service/course details and administrator detail/new/edit pages. Exercise buttons, links, dropdowns, filters, forms, dialog positioning, touch behavior, lightbox keyboard order, image cropping/decoding, sticky elements, animation clipping, and browser console/page errors.
5. Run complete accessibility review using keyboard, screen reader and representative touch devices. Cover full-page axe scans, headings/landmarks, focus order/restoration, form errors and announcements, dialogs, tables, image alternatives, touch targets, contrast, reduced motion, and disabled/error/success states. Automated checks alone are not WCAG certification.
6. Capture equivalent before/after performance evidence for representative public pages: Lighthouse, LCP, CLS, INP/interaction responsiveness, route and client JavaScript, duplicate requests, hero/gallery image transfer and lazy loading, font behavior, and motion smoothness. The current 501 ms/395-byte value covers only a generated 8x8 Cloudinary fixture at 390 pixels.
7. Perform staging visual and functional UAT at all required breakpoints using client-approved copy and consented media. Obtain explicit client approval for the selected direction, content, imagery, contact details, offerings, prices, claims, and publication readiness.
8. Inject and verify public error/loading/empty states and representative form/server failures without changing production records. Preserve form input across any future multi-step booking treatment.

## UI/UX non-blocking improvement

- Replace generated integration screenshots with approved-content comparison captures after staging exists; retain the current `.npm-cache/ui-001` images only as test evidence.
- Revisit the test harness hard-coded ports and the long combined browser timeout so local port collisions and slower machines produce clearer failures.
- Consider broader scroll-reveal/parallax/page-transition motion only after content visibility, reduced motion, and representative performance have been revalidated. Do not add a new animation dependency unless a measured need justifies it.

SPRINT-002R added a bounded dry-run and explicit cleanup; complete pagination, provider orphan inventory, remaining failure injections and Cloudinary cutover/restart verification remain open. See [SPRINT-002R report](SPRINT-002R_IMPLEMENTATION_REPORT.md).

Follow-up: the GridFS browser upload and full Express/Next.js restart journey has now passed; Cloudinary cutover/restart, actual database failure injection, provider orphan inventory and pagination remain open.

## Release-blocking media work

1. Add a safe dry-run orphan reconciliation inventory with a documented grace period; never auto-delete production assets.
2. Exercise corrupted/renamed files, slow-network progress, duplicate finalization, provider timeout, provider-delete failure, database-write failure, and restart/interleaving recovery in the isolated suite.
3. Add browser coverage for image replacement/removal on every managed route and bulk deletion per-item reporting.
4. Establish and rehearse MongoDB/GridFS backup and restore, monitoring, alerting, and operational rollback.
5. Run staging verification under the real HTTPS host/origins and obtain release-owner approval for any Cloudinary activation.

## Non-blocking improvement

- Resolve the Node module-type warning emitted by `npm run test:unit` after checking that the package-module change will not affect Next.js tooling.
