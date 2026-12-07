# CLD-007 Cloudinary QA report

SPRINT-002R adds reconciliation and concurrency coverage; corrupted-file, throttled-network and injected-failure coverage remain incomplete. See [SPRINT-002R report](SPRINT-002R_IMPLEMENTATION_REPORT.md).

> **Sprint 002 update (2026-11-30):** `npm run test:mongo` ran with browser and both guarded Cloudinary options against a disposable loopback replica set: **15 passed, 0 failed, 0 skipped**. It exercised generated JPEG, PNG, WebP, multiple dashboard uploads, cancellation, retry, private preview, publication, secure delivery, deletion, and generated-asset cleanup. Corrupted binary, slow-network progress timing, and injected recovery failures remain unexecuted; this report's release recommendation therefore remains conservative.

Date: 2026-11-30. Recommendation: **NOT READY FOR CLD-008**. Production Cloudinary uploads remain disabled.

CLD-008 follow-up: the isolated browser-enabled suite was rerun after fixing upload finalization to enforce intent expiry as well as the processing lease. All 13 MongoDB tests passed, including a regression with a stored GridFS fixture and checks for unauthorized upload/finalization. This does not change the release recommendation or the skipped cases below.

The browser suite used Next.js, an Express instance, a disposable loopback MongoDB replica set with a generated database name and administrator, and generated Cloudinary images under that generated administrator's path. The test-only upload option is rejected for a nonfixture database. Credentials and client records were not printed or modified. The test checks application deletion and provider absence for the uploaded PNG; its cleanup also checks the result for its exact generated public ID. The additional delivery-security fixture is created with the Cloudinary SDK and cleaned up by the test; it is not counted as a dashboard upload.

## Upload cases

| ID | Scenario and expected result | Actual result / evidence | Status |
| --- | --- | --- | --- |
| TC-001 | JPEG dashboard upload succeeds | Not exercised | Skip |
| TC-002 | PNG dashboard upload succeeds | Generated PNG uploaded, finalized, persisted and previewed via application; `tests/mongo/cms.test.ts` | Pass |
| TC-003 | WebP dashboard upload succeeds | Not exercised | Skip |
| TC-004 | Multiple dashboard uploads succeed | Not exercised | Skip |
| TC-005 | Unsupported format rejected | Browser showed type error and disabled upload | Pass |
| TC-006 | Oversized image rejected | Browser rejected generated 11 MiB file | Pass |
| TC-007 | Corrupt image rejected | Not exercised end to end | Skip |
| TC-008 | Empty image rejected | Browser showed size error and disabled upload | Pass |
| TC-009 | Repeated upload handling | Not exercised | Skip |
| TC-010 | Interrupted network handling | Not exercised for upload | Skip |
| TC-011 | Upload progress | Not measured | Skip |
| TC-012 | Upload failure message | File validation errors checked; provider failure message not exercised | Skip |
| TC-013 | Upload retry | Not exercised | Skip |
| TC-014 | Cancellation | Not exercised | Skip |
| TC-015 | Authenticated delivery | Real provider fixture rejected unsigned access; authenticated application preview worked | Pass |

Upload case totals: 15 listed, 5 passed, 0 failed in the final run, 10 skipped. Skipped cases are not release evidence.

## Executed automated suites

| Suite | Result | Evidence and scope |
| --- | --- | --- |
| MongoDB, Cloudinary and browser | 12 passed, 0 failed, 0 skipped | `npm run test:mongo`, browser and both Cloudinary test flags enabled; tests use an isolated replica set. Includes provider metadata negative cases, session checks, GridFS storage/deletion, dashboard PNG upload, hero rendering and private delivery. |
| Unit | 12 passed | `npm run test:unit` |
| Existing integration | Historical result | Retired SQL compatibility suite; it is no longer part of the MongoDB test command. |
| Existing security | 4 passed | `npm run test:security`; local compatibility security tests, not a full Cloudinary penetration test |
| Lint / TypeScript / build | Passed | `npm run lint`, `node ./node_modules/typescript/bin/tsc --noEmit`, `npm run build` |
| Requested `npx tsc --noEmit` | Failed to launch | Windows command parsing splits this workspace path at `&`; the direct invocation of the same local compiler passed. |

The four test suites above executed 39 test cases, all passed in their final runs. The 15 upload scenarios are a separate feature-coverage inventory and overlap with these suites; they are not additional automated-suite totals. No screenshots or traces were captured. An earlier run failed because an assertion expected a relative image URL; it was corrected to accept the actual same-origin absolute URL and the suite passed on rerun.

## Security and public delivery

- The real dashboard PNG was attached to a published hero, decoded at 320, 375, 390, 768, 1024, 1440 and 1920 pixels without horizontal overflow, displayed a neutral fallback when its request was blocked, and was denied anonymously after removal. This does not verify cropping or every page at every width.
- The separate real-provider delivery fixture checked draft preview, anonymous draft denial, published access, unpublish and archive denial, stale application-grant denial, and provider URL protection. Private responses use `no-store`. Previously downloaded bytes cannot be recalled.
- Metadata tests cover wrong ID, resource type, delivery type, format, dimensions and size; they are unit-level validation, not every application finalization scenario. CSRF, all authorization paths, file signature handling for direct Cloudinary uploads, race conditions and failure recovery require further testing.
- `.env.local` is Git-ignored and absent from tracked HEAD. Matching Cloudinary API values were found in the working copy of `.env.example` and removed without printing them. HEAD did not contain those matching values. Rotate the Cloudinary secret if the previous example file was shared or committed elsewhere.

## Performance

On the final run, browser Resource Timing reported **547 ms** and **395 transfer bytes** for a generated 8×8 PNG through the local hero media endpoint at a 390px viewport. This single fixture measurement includes local application and provider conditions and is not representative of real photographs. LCP, CLS, Lighthouse scores, production bandwidth and performance targets were not measured.

## Release blockers and required evidence

1. Missing CMS image fields: implement the mobile/carousel hero, banners, package imagery, additional branding and SEO fields; test each existing and new editor through upload, save, preview, public rendering, replacement and removal.
2. Upload coverage: exercise JPEG, WebP, multiple files, corrupt inputs, retry, cancellation, interruption and finalization abuse through the real dashboard and backend. Validate direct-upload file content and limits without weakening security.
3. Media integrity: complete usage reporting, nested reference protection, safe bulk deletion, orphan reconciliation and failure recovery; test concurrency and injected provider/database failures with generated assets.
4. Public and regression coverage: test each requested page, social metadata, replacement and GridFS decoding, all specified responsive layouts, navigation, forms and accessibility. Run representative performance measurements.
5. Confirm credentials were not shared; rotate any exposed secret and verify ignored deployment configuration. Keep the production safety block until all release checks pass.

Files changed in CLD-007: `.env.example`, `tests/mongo/cms.test.ts`, `docs/CLOUDINARY_TEST_REPORT.md`, `docs/CLOUDINARY_INTEGRATION_REPORT.md`, and `docs/DEVELOPMENT_LOG.md`.
