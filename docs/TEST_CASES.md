# DEV-011 test cases

| ID | Scenario | Expected result | Evidence |
| --- | --- | --- | --- |
| QA-01 | Calendar time zone and day, week and month boundaries | Calendar periods remain correct across leap days and year changes | `tests/unit/booking-time.test.mjs` |
| QA-02 | Outbound provider stubs, consent and callback signature guards | Only eligible messages reach the provider stub and signed callback fields are validated | `scripts/notifications.test.mjs` |
| QA-03 | Fresh migration, CMS CRUD and referenced media safeguards | Transactional role, reference and mutation assertions pass | `supabase/tests/DEV006.sql`, `DEV007.sql` |
| QA-04 | Academy syllabus, batch admissions and enrolment confidentiality | Lifecycle and capacity checks preserve seats and privacy | `supabase/tests/DEV008.sql` |
| QA-05 | Booking and enquiry histories, overlap, retries and conversion | Two submitted confirmations produce one commit and a conflict. Duplicate conversions fail. | `supabase/tests/DEV009.sql` and `tests/integration/database.test.mjs` |
| QA-06 | Notification events and queue invariants | Consent gates, duplicate controls, retries and reminder assertions pass | `supabase/tests/DEV010.sql` |
| QA-07 | Reapply the catalogue seed after an editor update | 31 unique draft records match the documented transcription and preserve the updated title | `tests/integration/database.test.mjs` |
| QA-08 | Access checks under anonymous, non-admin and admin identities | Private data and writes are limited to the intended identity | `tests/security/policies.test.mjs` |
| QA-09 | Public routes, gallery search and outage, navigation, responsive layout and lightbox keyboard use | Public content renders, draft routes and media return 404 and controls remain operable | `tests/e2e/site.test.mjs` |
| QA-10 | Production metadata, headers and service media query | Canonicals and sitemap respect visibility, private responses prohibit caching, and media lookups are scoped | `tests/e2e/site.test.mjs` |
| QA-11 | Admin sign-in, sign-out, recovery request, membership removal, navigation and service publication | Active membership grants access and actual publication controls direct links and sitemap entries | `tests/e2e/site.test.mjs` |
| QA-12 | Booking preselection, validation, failed save and retry | The failure shows feedback and retry creates exactly one pending reference | `tests/e2e/site.test.mjs` |
| QA-13 | Course empty and unavailable states, syllabus and batch selection | Each state remains distinct and the selected published batch survives navigation | `tests/e2e/site.test.mjs` |
| QA-14 | Public axe runs and manual navigation assertions | Automated violations are recorded and keyboard paths remain visible and operable | `tests/e2e/site.test.mjs` |
| QA-15 | Lighthouse for five routes on both presets | Reports include scores and metrics under identical synthetic data | `tests/performance.mjs` |
| QA-16 | Hosted Auth, Storage, migration drift and independent transaction concurrency | Real staging matches local authorization and supports recovery, signed uploads and concurrent writes | Blocked pending an isolated Supabase project |
| QA-17 | Approved external notification delivery and callbacks | Verified provider sends reach designated test recipients | Blocked pending credentials, setup and approval |
| QA-18 | Original media and catalogue confirmation | Client verifies titles, images, rates, contact details and publication consent | Blocked pending client review and original files |
| QA-19 | Screen reader and physical devices | Announcements, visibility and playback work with assistive tech and physical devices | Manual acceptance pending |
