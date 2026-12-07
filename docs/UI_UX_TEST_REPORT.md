# SPRINT-UI-001 UI/UX test report

## SPRINT-UI-003 incremental verification

- Booking and general enquiry flows passed browser validation, confirmation, MongoDB persistence and admin queue checks.
- Axe service-filter WCAG 2 A/AA/2.2 AA scope passed after contrast changes.
- GridFS 21/21: 52.928s. Guarded Cloudinary 21/21: 48.463s; generated 8×8 hero at 390px measured 645ms/395 bytes.

## SPRINT-UI-002 incremental verification

- `npm run typecheck` and `npm run lint` passed.
- `npm run test:unit` passed 2/2, with the existing non-failing Node module-type warning.
- The isolated GridFS browser suite passed 21/21 in 89.4134574 seconds after one transient protected-media `ECONNRESET` occurred before new assertions; the immediate rerun passed.
- The guarded Cloudinary browser suite passed 21/21 in 76.3053245 seconds. It used generated test assets only, cleaned them, and measured a generated 8x8 hero at 390px as 635ms resource duration and 395 bytes transfer size.
- The fixture now checks service detail, course detail, booking and contact pages for desktop containment, and confirms a collapsed desktop CMS sidebar still navigates to Services.
- The final normal-environment `npm run build` passed after test-specific builds. This remains limited automated evidence, not complete visual, accessibility or real-user performance certification.

Date: 2026-12-02  
Result: **PARTIAL VERIFICATION — all executed automated suites passed**

Passing automated checks do not constitute complete WCAG conformance, visual approval or production readiness.

## Test isolation

Browser tests used an automatically created disposable MongoDB replica-set database, generated administrators/content and temporary generated images. The suite launched its own Express and production Next.js processes. It did not use or alter production records. The Cloudinary run was enabled only through the existing test-only controls; normal application storage configuration was not changed and production uploads were not enabled.

## Executed results

| Run | Conditions | Result | Duration |
| --- | --- | --- | --- |
| MongoDB/GridFS browser regression | `MONGO_TEST_BROWSER=1`, isolated backend on the test origin, normal GridFS branch | 21 passed, 0 failed, 0 skipped | 40.2056921 s |
| Cloudinary browser regression | `MONGO_TEST_BROWSER=1`, `CLOUDINARY_UPLOAD_TEST=1`, `CLOUDINARY_DELIVERY_TEST=1`, isolated fixture database | 21 passed, 0 failed, 0 skipped | 65.9064118 s |
| Final post-fix MongoDB/GridFS confirmation | Same isolated browser conditions, after the semantic not-found/footer correction | 21 passed, 0 failed, 0 skipped | 118.2767682 s |

The build used by the browser runs completed successfully against the isolated backend origin. Final `npm run lint`, `npm run typecheck`, `npm run test:unit` (2/2) and the default-origin `npm run build` all passed. The unit command emitted the existing non-failing Node module-type warning. The final normal build was generated after the isolated-origin run.

## Responsive verification

The image-backed service-category flow was exercised at:

- 320px mobile
- 375px mobile
- 390px mobile
- 768px tablet
- 1024px laptop
- 1440px desktop
- 1920px large desktop

At each width, the published category control rendered, its protected image completed with a positive natural width, the controlled media URL was used, the category could be selected, `aria-pressed` became `true`, and the document did not overflow horizontally. The 375px screenshot uses generated noise pixels and demonstrates delivery/containment only, not visual quality.

The route sweep ran at 320, 768 and 1440 for these 11 public routes:

- `/`
- `/about`
- `/services`
- `/portfolio`
- `/courses`
- `/testimonials`
- `/booking`
- `/contact`
- `/privacy-policy`
- `/terms-and-conditions`
- `/booking-policy`

It also ran for these 18 administrator listing/overview routes:

- `/admin`
- `/admin/services`
- `/admin/categories`
- `/admin/artists`
- `/admin/courses`
- `/admin/gallery`
- `/admin/media`
- `/admin/packages`
- `/admin/bookings`
- `/admin/calendar`
- `/admin/availability`
- `/admin/enquiries`
- `/admin/notifications`
- `/admin/testimonials`
- `/admin/faqs`
- `/admin/homepage`
- `/admin/settings`
- `/admin/profile`

Each listed route returned HTTP 200 and passed the automated horizontal-overflow assertion at all three widths. An unknown route returned HTTP 404, showed the branded Back to home link and did not overflow. The route sweep is not a pixel-diff test and does not prove that every control, table, image crop or content combination is visually correct.

## Functional regression evidence

The combined 21-test suite covers:

- administrator session creation, validation, revocation and sign-out;
- dashboard authentication and process-restart persistence;
- service save/publish, draft privacy and optimistic concurrency;
- singleton website settings updates;
- branding media reference protection;
- overlapping-booking prevention;
- private contact and course-enquiry persistence;
- upload-intent authentication and expiration;
- explicit fail-closed provider configuration;
- GridFS upload grants, private/public delivery and idempotent deletion;
- provider/database deletion failure recovery and reconciliation serialization;
- concurrent reference/deletion/replacement protection;
- generated image uploads and Cloudinary delivery through test-only controls;
- category publication/filtering and media privacy;
- responsive public/admin listing-route availability.

The GridFS browser branch additionally rejected corrupted JPEG, PNG and WebP samples, renamed PDF content and a MIME-mismatched image. Its throttled generated PNG displayed upload progress before reaching the saved state and remained available after Express/Next process restarts.

These results do not mean that every archive/restore, editor, form submission, calendar action, notification, dialog, upload failure or destructive confirmation was individually exercised through the browser.

## Accessibility evidence

- Mobile navigation closed on `Escape`, changed `aria-expanded` to `false` and returned focus to the trigger.
- With emulated `prefers-reduced-motion: reduce`, the tested `.motion-reveal` element computed to `animation-name: none`.
- Node REPL contrast calculations returned 6.88:1 for action/white, 14.70:1 for charcoal/ivory, 6.74:1 for muted/ivory and 16.60:1 for white/burgundy.
- Axe Core ran the selected `wcag2a`, `wcag2aa` and `wcag22aa` rule tags against the service-category filter section and returned no violations.

The axe scan occurred after the fixture image category had been changed to draft. It therefore covered the fallback/filter region but not the new image-backed category tile. It was not a full-page scan. No screen-reader session, complete keyboard-order audit, dialog-focus audit, touch-target measurement or assistive-technology certification was performed. No claim of complete WCAG 2.2 AA compliance is made.

## Performance evidence

In the Cloudinary fixture run, the generated 8×8 hero requested at a 390px viewport reported:

- resource duration: 501 ms
- transfer size: 395 bytes

This is a single local fixture observation, not a representative client image or production network benchmark. LCP, CLS, INP, JavaScript bundle change, animation frame rate and equivalent before/after Lighthouse measurements remain unmeasured. No performance improvement claim is made.

## Screenshot evidence

Generated fixture screenshots are stored locally at:

- `.npm-cache/ui-001/services-mobile.png`
- `.npm-cache/ui-001/admin-desktop.png`
- `.npm-cache/ui-001/home-desktop.png`

They contain generated test content. They are not client-approved design screenshots and are not a before/after pair.

## Confirmed defects fixed during verification

- A partial legacy artist record with missing optional arrays caused `/about` to return 500. Optional lists now safely default to empty arrays, and `/about` subsequently passed the route sweep.
- A route-group public loading boundary caused a streamed not-found response to return HTTP 200. The global boundary was removed while targeted skeletons were retained; the unknown route then returned HTTP 404.

## Remaining verification gaps

- Public service/course detail paths and administrator new/edit/detail paths were not in the responsive route sweep.
- The route sweep checked status and horizontal overflow; it did not collect page-console errors or verify every image on every page.
- Lightbox next/previous/touch behavior, form usability, responsive tables, dialogs, sticky clipping and animation clipping were not individually tested.
- Error-boundary injection and targeted loading/empty-state visual tests remain.
- Screenshot capture has no font/image stabilization or visual-diff baseline.
- Client-approved-content UAT on representative mobile, tablet and desktop devices remains required.
