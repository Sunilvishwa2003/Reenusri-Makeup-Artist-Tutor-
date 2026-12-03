# E2E-001 to E2E-004 acceptance status

Last reviewed: 2026-12-03. This separates implemented module coverage from completed visual browser verification.

## E2E-001 — Core CMS

| Item | Status | Current evidence |
| --- | --- | --- |
| Homepage | Integration verified | Seeded homepage/settings records and protected CMS save paths; visual editor journey remains pending. |
| Artists | Integration verified | Mongo regression creates a published artist and connects it to a bookable service. |
| Services | E2E verified | `npm run test:e2e:cms` creates draft content, verifies public privacy, publishes, archives and reads persisted MongoDB data. |
| Categories | Implemented | Legacy optional browser scenario only; dedicated independent E2E remains pending. |
| Packages | Implemented | Schema/editor exists; dedicated generated-data E2E remains pending. |

## E2E-002 — Academy and portfolio

| Item | Status | Current evidence |
| --- | --- | --- |
| Courses and batches | Integration verified | Mongo regression creates a course and open batch, then verifies public batch selection and course enquiry persistence. |
| Course syllabus | Implemented | CMS mutation exists; dedicated independent E2E remains pending. |
| Gallery and portfolio | Integration verified | Media lifecycle, publication protection and GridFS access are verified; visual journey remains pending. |
| Testimonials and FAQs | Implemented | CMS modules exist; dedicated independent E2E remains pending. |

## E2E-003 — Media and settings

| Item | Status | Current evidence |
| --- | --- | --- |
| Image upload, selection, replacement and removal | Integration/E2E verified for GridFS | `npm run test:e2e:gridfs` uses generated media, persists it, serves a signed protected read and safely deletes it. Mongo regression covers shared-reference and concurrency protections. |
| Media Library | Implemented | UI browser journey remains pending. |
| Website settings and branding | Integration verified | Mongo regression updates singleton settings and verifies branding reference protection/public visibility. |
| SEO and public synchronization | Implemented | Fields exist; full public-page visual synchronization journey remains pending. |

## E2E-004 — Quality verification

| Item | Status | Current evidence |
| --- | --- | --- |
| Mobile, tablet and desktop editor tests | Pending | Dedicated visual browser fixture has not been migrated. |
| Keyboard accessibility and browser regression | Pending | Existing legacy browser path is optional and not counted as a current pass. |
| MongoDB regression | PASS | `npm run test:mongo`: 22 passed, 1 skipped optional legacy browser test, 2026-12-03. |
| Production build | PASS | `npm run build`, 2026-12-03. |
| Fixture cleanup | PASS for independent E2E | Disposable database and test-owned process cleanup passed in CMS/GridFS E2E runs. |

## Explicit blockers

- A dedicated Next.js visual editor fixture is required before claiming responsive editor, keyboard, Media Library or all-module browser coverage.
- A guarded Cloudinary provider E2E needs explicit authorization for generated external upload/delete activity, valid server-only credentials and completion of its independent fixture migration. It must not be replaced by a skipped or mocked test.
