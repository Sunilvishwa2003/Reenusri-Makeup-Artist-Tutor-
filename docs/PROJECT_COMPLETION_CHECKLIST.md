# Project completion checklist

## SPRINT-005 update

- [x] MongoDB password recovery token storage, expiry, one-time consumption, rate limiting and session revocation.
- [x] Generic recovery request/reset UI with trusted CLI fallback.
- [x] Transactional idempotent intake outbox records alongside existing in-app notifications.
- [ ] Approved provider adapters, recovery email delivery, worker scheduling/reminders, webhook verification and the full CMS browser editor matrix remain open.

## SPRINT-004 update

- [x] Removed the stale settings notification link that targeted a removed route.
- [x] Added/persisted public business-description settings in the existing singleton document.
- [x] Corrected enquiry-to-booking source relations and duplicate-conversion routing.
- [x] MongoDB regression covers settings persistence, conversion source links, duplicate prevention and notification read state.
- [ ] Full per-module browser mutation matrix, clean captured browser rerun, manual screen-reader/device work, staging and approved-content UAT remain.

## SPRINT-UI-003 update

- [x] Public booking and general enquiry browser journeys through MongoDB persistence and administrator queues.
- [x] Public CMS service detail tolerates omitted arrays.
- [x] Service-filter axe scope passes after contrast remediation.
- [x] GridFS/browser and guarded Cloudinary/browser suites pass 21/21 with disposable/generated assets.
- [ ] Slow-network transport, complete editor mutation matrix, manual screen-reader/device checks, staging and approved-content UAT remain release work.

## SPRINT-UI-002 checklist update

This update supersedes the historical Stitch status for SPRINT-UI-002 only. The project owner excluded Stitch, so **Stitch connectivity** and **Stitch responsive designs** are **NOT APPLICABLE** and no Stitch tool was invoked in this sprint.

- [x] MotionSites research reused for luxury portfolio, gallery, booking and editorial reference patterns.
- [x] Node REPL motion timing verification: 220ms to 900ms active transitions remain in the selected lightweight range.
- [x] Reusable editorial card/image interaction treatment applied to service, package, course, portfolio and testimonial cards.
- [x] Inner-page banner, portfolio loading state, booking/enquiry feedback and course syllabus accordion refinements implemented.
- [x] Collapsed desktop CMS sidebar keeps every supported navigation link available as an icon-only labelled control.
- [x] Fixture service detail, course detail, booking and contact routes passed desktop containment checks.
- [x] GridFS browser regression passed 21/21 in 89.4134574 seconds after a transient pre-assertion media reset was rerun.
- [x] Guarded Cloudinary browser regression passed 21/21 in 76.3053245 seconds with generated assets only; normal Cloudinary uploads remain disabled.
- [x] TypeScript, lint, 2/2 unit tests and final normal-environment production build passed.
- [ ] Full public/admin workflow redesign, manual accessibility audit, representative performance benchmark and staging UAT remain partial release work.

## Master UI delivery checklist

Legend: `[x]` means implemented and verified within the named scope. An unchecked item marked `PARTIAL` has working implementation or test coverage but is not complete enough for release. `BLOCKED` requires an external prerequisite.

### Historical MCP integration (SPRINT-UI-001)

The historical Stitch rows below describe the earlier discovery attempt only. For SPRINT-UI-002, both Stitch checklist items are **NOT APPLICABLE** as recorded in the update above.

- [x] MotionSites connectivity — library and account reads succeeded
- [x] MotionSites design retrieval — relevant design metadata and prompts were retrieved and documented
- [ ] Stitch connectivity — **BLOCKED:** registered endpoint responded, but authentication is required
- [ ] Stitch responsive designs — **BLOCKED:** no authenticated project, screen, preview or export exists
- [x] Node REPL verification — contrast calculations executed successfully
- [x] `DESIGN.md` — selected direction, tokens, patterns, accessibility and implementation mapping documented

### Public website

- [ ] Homepage — **PARTIAL:** CMS hero and selected sections enhanced; complete visual/content UAT remains
- [ ] About — **PARTIAL:** responsive route and legacy-data fix verified; full approved editorial profile remains
- [ ] Services — **PARTIAL:** listing and responsive filters verified; detail workflow and complete visual audit remain
- [x] Categories — published image filters, controlled delivery, selection and draft privacy verified at seven widths
- [ ] Packages — **PARTIAL:** existing package presentation preserved; complete public workflow audit remains
- [ ] Portfolio — **PARTIAL:** listing and lightbox entrance preserved; full keyboard/touch workflow remains
- [ ] Gallery — **PARTIAL:** existing gallery retained; filters, navigation, imagery and touch behavior need complete verification
- [ ] Academy — **PARTIAL:** represented through existing course content; dedicated presentation is not complete
- [ ] Courses — **PARTIAL:** routes preserved and listing swept; detail/admission workflow remains
- [ ] Testimonials — **PARTIAL:** route preserved and swept; approved-content visual UAT remains
- [ ] Booking — **PARTIAL:** persistence and overlap protection tested; full browser form workflow remains
- [ ] Enquiry — **PARTIAL:** contact/course-enquiry persistence tested; full browser form and recovery testing remains
- [ ] Contact — **PARTIAL:** route preserved and swept; complete action/form/content audit remains
- [x] Header and footer — sticky navigation, mobile menu focus behavior, responsive footer and approved fallback address verified
- [x] Custom 404 — branded recovery state returns a genuine HTTP 404 at mobile, tablet and desktop widths

### Admin dashboard

- [x] Admin login — authentication, session persistence and sign-out passed the isolated browser suite
- [x] Dashboard overview — real statistics and supported module links verified
- [ ] Responsive sidebar — **PARTIAL:** routes fit tested widths; collapse, touch and complete keyboard audit remain
- [ ] CMS editors — **PARTIAL:** existing functionality preserved; every new/edit/detail workflow was not individually exercised
- [ ] Media Library — **PARTIAL:** uploads, validation, preview, progress, lifecycle and reconciliation have coverage; full UI audit remains
- [ ] Booking management — **PARTIAL:** dashboard/route and backend constraints covered; complete browser management workflow remains
- [ ] Enquiries — **PARTIAL:** route and persistence covered; complete status/edit workflow remains
- [ ] Website settings — **PARTIAL:** singleton save behavior and route covered; complete settings/SEO editor workflow remains

### Motion and quality

- [x] Cinematic hero — editorial frame, responsive media and reduced-motion-aware entrance implemented
- [ ] Scroll reveal — **PARTIAL:** progressive reveal is used on selected homepage headings only
- [ ] Parallax — **NOT STARTED:** intentionally deferred until representative imagery and performance evidence exist
- [ ] Page transitions — **NOT STARTED:** no global route transition was introduced
- [ ] Micro-interactions — **PARTIAL:** card/image/menu/lightbox interactions exist; full control-state system remains
- [ ] Interactive gallery — **PARTIAL:** existing lightbox retained; filter, next/previous, touch and focus workflows need complete testing
- [ ] Skeleton loaders — **PARTIAL:** targeted loaders exist; a global public loader is intentionally absent to preserve real 404 status
- [x] Reduced-motion support — tested entrance animation computes to `none`; smooth scrolling is disabled
- [ ] Keyboard accessibility — **PARTIAL:** mobile Escape and focus restoration passed; full application keyboard audit remains
- [ ] Responsive testing — **PARTIAL:** seven service widths and 29 listing/policy routes at three widths passed; detail/editor states remain
- [ ] Functional regression — **PARTIAL:** all executed 21-test suites passed; not every browser workflow was individually exercised
- [ ] Performance testing — **PARTIAL:** generated fixture resource timing exists; representative LCP, CLS, INP and Lighthouse baselines remain
- [x] Production build — final normal-environment Next.js production build passed

## SPRINT-UI-001 verified scope

- [x] Document the Luxury Bridal Editorial direction, design tokens, contrast calculations, motion rules, and reduced-motion behavior
- [x] Display published CMS service-category images through controlled public delivery and keep draft category media private
- [x] Refine the CMS hero, sticky header, public footer, custom 404/error states, and administrator overview without changing backend contracts
- [x] Return a real HTTP 404 for an unknown public route and safely render legacy artist records with missing optional lists
- [x] Check the image-led service filter at 320, 375, 390, 768, 1024, 1440, and 1920 pixels with no horizontal overflow
- [x] Sweep 11 public listing/policy routes and 18 administrator listing routes at 320, 768, and 1440 pixels for HTTP success and horizontal overflow
- [x] Verify mobile-menu Escape/focus restoration, reduced-motion animation removal, and selected automated accessibility rules for the service-filter region
- [x] Pass the isolated GridFS/browser suite: 21/21 in 40.2056921 seconds
- [x] Pass the test-only Cloudinary/browser suite: 21/21 in 65.9064118 seconds, using and cleaning generated temporary assets
- [x] Pass the final post-fix GridFS/browser confirmation: 21/21 in 118.2767682 seconds; close fixture ports and remove temporary replica-set data
- [x] Pass final lint, TypeScript, 2/2 unit tests, and a normal-environment production build
- [x] Preserve normal GridFS configuration and disabled Cloudinary uploads; do not change client data, deploy, commit, or push
- [ ] Historical SPRINT-UI-001 follow-up only: authenticate Stitch and generate/retrieve real responsive designs, specifications, previews, and export identifiers. **NOT APPLICABLE to SPRINT-UI-002** by owner direction.
- [ ] Complete per-page public and administrator visual redesign and test every detail/new/edit route and workflow
- [ ] Run representative before/after Lighthouse, LCP, CLS, INP, bundle, image, and console-error benchmarks under equivalent conditions
- [ ] Complete keyboard, screen-reader, touch, dialog, table, form/error, lightbox, and assistive-technology testing
- [ ] Run staging visual UAT with approved client copy/media and obtain client approval

## Sprint 002R follow-up

- [x] Bounded administrator dry-run and confirmed cleanup for selected expired uploads and stale deletion records
- [x] Isolated concurrent cleanup and service-image attachment/deletion tests
- [x] Generated GridFS corrupt-image, renamed-file and MIME-mismatch checks; throttled progress visibility
- [x] Isolated GridFS upload, publication and complete Express/Next.js restart journey
- [x] Isolated competing finalization/deletion and simulated provider-failure recovery
- [ ] Complete Cloudinary corrupted-file, throttled cancellation/timeout and database failure-injection matrix
- [ ] Complete provider orphan inventory, pagination, and Cloudinary cutover/restart regression

## Verified in Sprint 002

- [x] MongoDB-only CMS and native Express client
- [x] GridFS upload, draft preview, published delivery, and deletion regression coverage
- [x] Guarded Cloudinary dashboard upload/delivery/deletion coverage
- [x] CMS-managed branding and page-image fields
- [x] Lint, typecheck, unit, browser/MongoDB, and production-build checks

## Required before production release

- [ ] Review and commit the current working tree.
- [ ] Provision production MongoDB replica set, encrypted backups, retention policy, and restore drill including GridFS chunks/files.
- [ ] Configure HTTPS, reverse proxy upload limits, production origins, deployment secrets, health checks, and log redaction.
- [ ] Run a staging browser/UAT pass with approved client content and consent records.
- [ ] Verify responsive/accessibility checks for every public page and image replacement path.
- [ ] Obtain client approval for all copy, testimonials, contact information, prices, and media.
- [ ] Obtain separate release-owner approval before enabling Cloudinary uploads.
- [ ] Close the remaining SPRINT-UI-001 design, performance, accessibility, workflow, staging, and client-approval gates above.
