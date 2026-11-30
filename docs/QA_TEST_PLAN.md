# DEV-011 QA test plan

Start with the [workspace baseline](QA_BASELINE.md). Regress the existing public site, admin CMS, gallery, academy, booking, enquiry and notification workflows against synthetic content. Use the same populated catalogue in the pre-fix and current Lighthouse runs.

| Test layer | Approach |
| --- | --- |
| Unit | Node's existing test runner, with TypeScript source for calendar tests and stubbed provider calls for notification tests |
| Database and security | Apply every versioned SQL migration to fresh embedded PostgreSQL, replay the seed and run the transaction-rollback suites and role checks |
| Browser | Playwright against a locally built production app with loopback-only Supabase fixtures and a new database per run |
| Accessibility and performance | Browser keyboard checks, axe WCAG 2.2 AA rules, and Lighthouse mobile and desktop lab presets |
| Release acceptance | Isolated hosted Supabase, approved content and domain, and a configured staging delivery environment |

Browser and database tests use generated credentials, synthetic records and mock or disabled notification delivery. The fixture passes only system variables and synthetic settings to Next.js. Test runners do not use the application's local environment file. Artifacts go to the ignored `test-results/` directory.

Run the quality commands after fixes. Review failed cases and their artifacts, then rerun affected cases before updating [release readiness](PRODUCTION_READINESS.md). Record evidence by case in the [execution report](TEST_EXECUTION_REPORT.md).
