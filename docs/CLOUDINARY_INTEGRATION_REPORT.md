# Cloudinary integration audit

> **Sprint 002 update (2026-11-30):** This historical report is superseded for test counts by [SPRINT-002_IMPLEMENTATION_REPORT.md](SPRINT-002_IMPLEMENTATION_REPORT.md). The native API/browser workflow now has isolated evidence for generated JPEG, PNG, WebP, multi-file, cancel/retry, authenticated preview, publication, deletion, and rollback delivery. Production activation remains disabled and unapproved; the remaining recovery gaps are listed in [DEVELOPMENT_BACKLOG.md](DEVELOPMENT_BACKLOG.md).

Status: **Incomplete. Do not enable Cloudinary uploads for client media yet.**

The local Cloudinary credentials passed a read-only API authentication check. Existing local uploads use MongoDB GridFS. The Cloudinary SDK and an unfinished signed-upload path were already present. No client images were migrated or deleted.

The current Cloudinary implementation has unresolved blockers:

- The upload completion action verifies authenticated delivery and returned metadata against the upload intent. A generated upload has been exercised through the browser using the isolated test-only workflow described below; normal application uploads remain disabled.
- The signing helper specifies the `authenticated` delivery type and disallows overwriting. It is wired only into the isolated test workflow; unpublished images must be protected at the provider, not merely hidden by the website.
- The content security policy permits connections to the specific Cloudinary upload API origin; production application uploads remain blocked.
- Cloudinary permanent deletion does not yet implement a durable deletion-pending and reconciliation workflow for failures between provider deletion and database commit.
- A generated test image was uploaded directly through the Cloudinary SDK as an authenticated asset, its provider metadata was retrieved, and that exact test image was deleted. This did not test the application upload workflow, private delivery, replacement or public rendering.
- New uploads are rejected when complete Cloudinary credentials are configured, until the private delivery workflow is implemented and verified. Existing GridFS uploads continue when Cloudinary is unconfigured.
- Existing GridFS assets require an explicitly reviewed migration. Cloudinary remains an optional provider and is disabled until its release checklist is approved.

## Existing image locations

| Public location | Admin management and database field | Current status and test |
| --- | --- | --- |
| Homepage hero and artist | `/admin/homepage`, `homepage_sections.image_path` | Existing selection and public display; Cloudinary unverified |
| Homepage course section | `/admin/homepage`, `homepage_sections.image_path` | Existing selection and public display; Cloudinary unverified |
| Homepage service, portfolio and testimonial previews | `/admin/services`, `/admin/gallery`, `/admin/testimonials` and their image fields | Reuses related published records; Cloudinary unverified |
| About artist | `/admin/artists`, `artists.profile_path` | Existing selection and public display; Cloudinary unverified |
| Services and booking selection | `/admin/services`, `services.cover_path` | Existing selection and public display; Cloudinary unverified |
| Service categories | `/admin/categories`, `categories.image_path` | Existing field; public placement needs separate verification |
| Service, artist and course galleries | `/admin/gallery`, `gallery.media_path` and related IDs | Existing selection and public display; Cloudinary unverified |
| Course cards and details | `/admin/courses`, `courses.image_path` | Existing selection and public display; Cloudinary unverified |
| Portfolio | `/admin/gallery`, `gallery.media_path`, `thumbnail_path` | Existing selection and public display; Cloudinary unverified |
| Testimonials | `/admin/testimonials`, `testimonials.image_path` | Existing selection and public display; Cloudinary unverified |
| Header logo | `/admin/settings`, `site_settings.logo_path` | Existing selection and public display; Cloudinary unverified |

Current fields can be cleared in their editors; safe Cloudinary replacement and deletion have not been validated. Distinct mobile/carousel heroes, page banners, package images, mobile/footer logos, favicon, default sharing image and fallback image do not all have dedicated CMS fields and public rendering. They remain outstanding. Existing illustrative fallback images remain in the code.

## Verified during this audit

- The admin preview route now uses the signed-in administrator's database session. Unauthenticated admin-preview requests are denied; unpublished GridFS assets remain unavailable through the public media route.
- The isolated MongoDB and browser suite passed seven tests, including private media preview, public denial and existing GridFS upload behavior.
- Lint, TypeScript and the production build passed.
- On the latest check, Cloudinary API authentication and an isolated provider upload/metadata/delete passed. The MongoDB suite passed eight checks with the browser check skipped. Application Cloudinary uploads remain disabled.
- Finalization validation now checks the provider asset's exact public ID, delivery type, resource type, format, byte count and dimensions. Unit tests exercise mismatched values. The MongoDB suite including its existing browser test passed ten checks; this is not an end-to-end Cloudinary dashboard test.

## CLD-003 controlled delivery

- The Express media endpoint resolves the saved media record, validates its application-owned identifier and authenticated delivery type, and obtains a short-lived Cloudinary private-download URL server-side. The provider URL and credentials are not returned to the browser. The Next.js media route proxies the response with `private, no-store`; existing GridFS delivery remains supported.
- Anonymous delivery checks active published references when issuing a grant and again when the grant is used. An authenticated administrator can preview draft media. Unpublishing or archiving blocks subsequent requests, including use of an already-issued application grant. Already downloaded bytes cannot be recalled.
- A real isolated browser run used a generated authenticated Cloudinary image and disposable MongoDB records. It verified unsigned provider access was denied, the administrator preview rendered, anonymous draft access failed, published homepage rendering succeeded, unpublishing invalidated an existing application grant, republishing restored access, archiving denied access, and invalid IDs and provider failures were handled. The generated Cloudinary image was deleted. The existing GridFS tests also passed.
- Limitations: Cloudinary assets are streamed at their stored dimensions without dynamic provider transformations. The reusable error-fallback component is not yet integrated into the hero because a browser test exposed a rendering regression. Cloudinary application uploads remain disabled, and safe deletion/reconciliation and other image fields remain separate work.

## CLD-004 deletion work in progress

- The MongoDB backend reserves an unreferenced asset in a transaction before storage deletion, blocks new references during deletion, and retains a tombstone or a retryable failure. A stale pending reservation can be retried after five minutes; a provider response of `not found` permits recovery when deletion succeeded before the database update. Administrator actions and outcomes are audited. This is request-driven recovery, not an automatic worker.
- Checks cover the current explicit image fields in gallery, services, artists, categories, courses, testimonials, homepage sections and site settings, including drafts and archived records. Nested or future image fields are not automatically discovered and require additional reference tracking before this task is complete.
- In an isolated replica set, the GridFS regression test confirmed shared draft and archived references block deletion, an unused file is physically removed, and repeat deletion is idempotent. The real Cloudinary browser-enabled integration test used a generated asset and confirmed that authenticated deletion through the Express application removed it at the provider and marked its MongoDB record deleted. It also checked admin preview and public delivery. It did not exercise a complete replacement or removal through the browser UI.
- Cloudinary upload remains blocked. Bulk deletion, reference usage display, abandoned-upload reconciliation, complete failure-injection coverage and the end-to-end replacement workflow remain outstanding; CLD-004 is not complete.

## CLD-005 image-field audit (in progress)

The reusable `MediaUpload` component is available in the Media Library, gallery and existing record editors. Those editors load the existing library into image selectors, offer private previews, and allow a saved selection to be cleared or replaced with another library asset. An upload refreshes server-provided selectors; it does not automatically select the new asset. Cloudinary production uploads remain disabled. The test-only path requires an explicit constructor option, Node's test runner, a loopback MongoDB host and a generated `reenusri_test_` database name; the normal Express server never passes that option.

| Location | Admin and stored field | Upload / preview / replacement / removal | Cloudinary browser status and limitations |
| --- | --- | --- | --- |
| Homepage hero, artist and course section | `/admin/homepage`, `homepage_sections.image_path` | Shared editor uploader and library selector; private preview and field clearing supported | Individual field not browser-tested; mobile hero, carousel and extra banners absent |
| About portrait | `/admin/artists`, `artists.profile_path` | Shared uploader and selector | Individual field not browser-tested; biography, studio and certificate image fields absent |
| Service cover | `/admin/services`, `services.cover_path` | Shared uploader and selector; gallery relationships separate | Individual field not browser-tested |
| Category image | `/admin/categories`, `categories.image_path` | Shared uploader and selector | Individual field not browser-tested |
| Package images | `/admin/packages` / `service_packages` | No dedicated image field | Not implemented |
| Artist portfolio | `/admin/gallery`, `gallery.media_path`, `artist_id` | Shared uploader and gallery relationship | Individual field not browser-tested; no dedicated cover field |
| Course cover | `/admin/courses`, `courses.image_path` | Shared uploader and selector; related gallery records supported | Individual field not browser-tested; dedicated banner absent |
| Portfolio | `/admin/gallery`, `gallery.media_path`, `thumbnail_path` | Shared uploader and selectors; gallery has display order | Multiple-file queue exists; per-field ordering and featured workflow not verified |
| Testimonial photo | `/admin/testimonials`, `testimonials.image_path` | Shared uploader and selector, optional removal | Individual field not browser-tested; review image arrays absent |
| Website logo | `/admin/settings`, `site_settings.logo_path` | Shared uploader and selector | Individual field not browser-tested; mobile/footer logo, favicon and SEO image fields absent |
| Booking and contact banners | No dedicated image fields | Not implemented | Not browser-tested |

Permanent deletion uses the CLD-004 lifecycle and protects registered fields, but nested/future references, bulk deletion and complete reconciliation remain unfinished. Existing fallback illustrations in public components remain; no public-site redesign is included. Hardcoded local visual placeholders can be identified in `src/components/ui/editorial-photo.tsx` and the public section components that use it. Browser and backend verification must not be inferred for individual fields from the general selector implementation.

### Verified isolated upload

The browser-enabled MongoDB suite passed 12 tests. In a disposable loopback replica set, a signed-in test administrator selected a generated PNG in the actual Media Library, uploaded it through the signed Cloudinary endpoint under the site's CSP, and completed application finalization. The test verified the persisted provider metadata, authenticated preview and application-level deletion, and checked the test asset was absent at Cloudinary. The fixture rejected enabling test uploads against a database outside the generated test naming convention. This is one Media Library workflow, not verification of each form, multiple-file ordering or replacement. The existing GridFS regression passed in the same run.

Lint, direct TypeScript checking and the production build passed. On this Windows workspace `npx tsc --noEmit` failed because the workspace path contains `&`; running the same local TypeScript executable with `node ./node_modules/typescript/bin/tsc --noEmit` passed.

## CLD-006 public rendering audit (in progress)

Existing public image paths resolve through `publicImage` / `getCmsImage` and the same-origin `/api/media/` route. MongoDB checks published references before returning metadata and again for delivery; the proxy uses `private, no-store` and does not expose Cloudinary private download URLs. Existing GridFS paths use the same route. Already downloaded bytes cannot be recalled. Provider-side responsive transformations are not enabled because authenticated transformation delivery has not been verified; original image bytes are delivered.

| Public location and component | Admin / MongoDB reference | Current rendering and verification |
| --- | --- | --- |
| Homepage hero / `HeroSection` | `/admin/homepage`, `homepage_sections.image_path` | CMS image resolves through public media; missing or failed image uses a neutral frame. Real browser test results are recorded below. Separate mobile and carousel fields do not exist. |
| Homepage introduction / `AboutPreview` | Homepage section image, then published `artists.profile_path` | Controlled media, with neutral failure state; per-field browser verification pending. |
| Homepage academy / `CoursesPreview` | Homepage course section image | Controlled media; section image is hidden when missing; browser verification pending. |
| Service listings, details and related cards | `/admin/services`, `services.cover_path` | Shared public resolver and resilient cards; service detail gallery uses published related gallery records. Per-field browser verification pending. |
| About profile | `/admin/artists`, `artists.profile_path` | Published profile through shared resolver and editorial image; browser verification pending. Additional biography, studio and certificate fields do not exist. |
| Course cards and detail | `/admin/courses`, `courses.image_path` | Shared resolver, resilient cards/editorial image and controlled Open Graph and Twitter image when a site origin is configured; per-field browser verification pending. |
| Portfolio | `/admin/gallery`, `gallery.media_path` and `thumbnail_path` | Published gallery uses the existing media route and resilient thumbnail; individual lightbox/browser checks pending. |
| Testimonials | `/admin/testimonials`, `testimonials.image_path` | Published approved testimonials resolve their own image; browser verification pending. |
| Header and footer | `/admin/settings`, `site_settings.logo_path` | Main logo is reused in both; failure falls back to the business name. Independent mobile/footer logos and favicon do not exist; browser verification pending. |
| Booking, contact, packages, default SEO image | No matching CMS image fields | Not implemented. The selected service may use its existing cover; dedicated banners, package images and default sharing image remain blocked by absent fields. |

The legacy non-CMS demo mode still references local illustrative assets in `src/data/homepage.ts`; the CMS hero and academy no longer substitute those images for a missing configured photograph. Other intentional static/decorative assets and unsupported public image fields require a full audit. The normal production Cloudinary upload block remains enabled.

The isolated browser/MongoDB suite passed 12 tests, including upload through the application, saving the generated image as the published hero, successful image decoding at 320, 768 and 1440 pixels without horizontal overflow, a simulated request failure rendering the fallback, and anonymous denial after the reference was removed. The test image was deleted. The same suite passed existing GridFS upload, authorization and deletion regressions; it did not verify GridFS image decoding in the public browser. The other rows above have not been independently browser-tested. Lint, direct TypeScript checking, production build, 12 unit tests and 11 existing integration tests passed. Dedicated mobile assets, default SEO image configuration, complete per-field tests and CLD-004/005 remain outstanding.

## CLD-007 release gate

**NOT READY FOR CLD-008.** See [Cloudinary test report](CLOUDINARY_TEST_REPORT.md) for actual test results, skipped scenarios, the credential-example fix, fixture performance measurement and remaining blockers. The production upload safety block remains enabled.

## CLD-008 release decision

**NOT READY FOR CLIENT USE.** Upload intent expiry is now enforced at finalization and the isolated 13-test MongoDB/browser suite passed. Missing fields, provider selection, recovery and the other release blockers remain open. See [release report](CLOUDINARY_RELEASE_REPORT.md) and [client media guide](CLIENT_MEDIA_MANAGEMENT_GUIDE.md).
