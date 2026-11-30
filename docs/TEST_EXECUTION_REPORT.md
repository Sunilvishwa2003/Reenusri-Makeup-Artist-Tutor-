# DEV-011 test execution report

The production app was built and launched locally with the synthetic CMS fixture. A second production smoke test with Supabase unset verified 10 public and metadata URLs, three 404 responses, booking and enquiry fallback states and the protected administrator redirect.

## Execution totals

| Automation | Total | Passed | Failed or blocked |
| --- | ---: | ---: | ---: |
| Unit | 8 | 8 | 0 |
| Database integration | 9 | 9 | 0 |
| Database security | 4 | 4 | 0 |
| Production browser and HTTP | 10 | 9 | 1 blocked at browser launch |
| **Total** | **31** | **30** | **1** |

The runner reports the WebKit launch error as one failure and exits nonzero. The application assertions reached by the other 30 cases passed. Three external acceptance groups remain blocked and one manual group was outside the available environment. See QA-16 through QA-19.

| Module | Verified locally |
| --- | --- |
| Unit and notifications | Eight unit cases covering calendar boundaries, provider stubs, rendering, eligibility checks, signature projection and dispatch gates |
| Database | All seven migrations and all five rollback suites applied. Nine integration cases include the 31-record seed, preservation of an edited title, RLS inventory, and two submitted confirmations competing for one slot. |
| Security | Four additional role and definer-function cases passed. npm audit found zero known vulnerabilities. |
| Public website and SEO | Ten populated routes, draft and unknown detail 404s, canonical and Open Graph tags, robots rules and sitemap checks |
| Gallery | Approved media and keyboard lightbox, API category and search filters, protected draft media and recoverable backend error |
| Course and intake | Course empty and failed listings, syllabus, batch linking, failed booking retry, saved references, contact consent and notification inbox event |
| Accessibility | Ten axe scans after the shared header fix. Automated violations cleared. Manual contrast items remain. |
| Performance | All five routes measured before and after on mobile and desktop. Final performance scores were 92–100 on mobile and 100 on desktop. The other three requested Lighthouse categories scored 100 throughout. |

## Browsers and widths

Chromium and Firefox verified five representative public layouts at 320, 375, 390, 414, 768, 1024, 1280, 1440 and 1920 px. Chromium also checked the admin calendar, bookings and gallery creation screen at each width. No document-level horizontal overflow was detected in these checks. Mobile emulation exercised the public menu with touch and the admin menu with Escape. Screenshots cover 320 and 1440 px.

The earlier WebKit run rendered the five representative pages and captured screenshots. The final WebKit run stopped at launch. Windows Code Integrity event 3077 identified `harfbuzz-icu.dll` as failing the workstation's signing policy. [Microsoft App Control event reference](https://learn.microsoft.com/en-us/windows/security/application-security/application-control/app-control-for-business/operations/appcontrol-debugging-and-troubleshooting)

The populated flow exercised valid and invalid administrator credentials, sign-out, active membership removal, recovery request acknowledgement, registered CMS views, and service publication and unpublication with immediate public and sitemap updates.

Unit coverage reported 81.11% line, 76.61% branch and 77.63% function coverage across the loaded application paths. The report includes transpiled notification test modules and the calendar utility. The percentages cover that unit-test scope.

Lint, TypeScript and the production build passed. The `npx tsc --noEmit` invocation used Git Bash for npm's script shell because the Windows path contains an ampersand.

Hosted acceptance, real external delivery and client content approval are blocked. Screen-reader and physical-device acceptance remains unexecuted. Full CMS lifecycle combinations, multi-file upload and video playback were not repeated in this run. The SQL suite covers relevant Storage and mutation safeguards. Hosted migration drift, deployment headers, recovery email, expired staging sessions and independent PostgreSQL transaction concurrency have separate acceptance cases. Embedded PostgreSQL serialized the two simultaneously submitted confirms. See [test cases](TEST_CASES.md), [bug report](BUG_REPORT.md), [accessibility report](ACCESSIBILITY_REPORT.md), [performance report](PERFORMANCE_REPORT.md) and [release decision](PRODUCTION_READINESS.md).
