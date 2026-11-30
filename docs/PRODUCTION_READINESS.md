# Production readiness

The active release target now uses Express and MongoDB. The setup guide covers separate frontend and API deployment and a staging data transfer. This document also retains evidence from the legacy Supabase release candidate. [MongoDB CMS](MONGODB_CMS.md) · [Go-live checklist](GO_LIVE_CHECKLIST.md)

**NOT READY for a public launch.** See the [execution report](TEST_EXECUTION_REPORT.md) for the verified local release checks.

## Required before launch

1. Run hosted acceptance against an isolated Supabase project. Compare migration versions and run the rollback suites over a direct database connection. Verify Auth recovery email delivery, session expiry and revocation, disabled sign-ups, live Storage signing and policies, and simultaneous confirms from independent connections.
2. Approve the canonical HTTPS hostname, configure `SITE_URL` and confirm the recovery redirect allow-list. Check effective HTTPS, browser headers and private cache behavior at the deployment edge.
3. Complete client content approval. Review the 31 imported drafts, confirm ambiguous original titles, replace synthetic or illustrative media with approved originals, and obtain required publication consent. Set the approved contact channels, privacy notice and data retention requirements.
4. Configure SMTP, the scheduler and any client-approved notification channels. Exercise provider delivery and webhook verification in a designated test environment. Use off mode until external delivery is approved and verified.
5. Complete WebKit regression in a working environment, along with assistive technology and physical-device checks. Remeasure with approved imagery and the real staging service.

The local availability check submitted two confirmations for the same artist slot to embedded PostgreSQL. One committed and the other was rejected by the exclusion constraint. Hosted acceptance still needs the independent-connection test. The final Lighthouse scores meet the requested targets, with home and portfolio mobile LCP above three seconds in the lab.

## DEV-012 deployment preparation

The repository includes hosted environment validation, crawler protection on preview and staging, a health probe, configurable policy pages, a draft-only catalogue entry point, CI definitions and manual Vercel promotion controls. The configured GitHub remote remains divergent and needs a reviewed release branch. Cloud project references, access, billing approval, DNS, hosted migration drift, provider credentials, client UAT and public launch approval are pending.

Use the [deployment guide](DEPLOYMENT_GUIDE.md) and [go-live checklist](GO_LIVE_CHECKLIST.md) to collect release evidence. Run the hosted restore drill before accepting the recovery targets. Keep automated delivery off until the provider-specific checklist is approved.

### DEV-012 local evidence

| Check | Result |
| --- | --- |
| Clean install, lint, TypeScript and build | Passed in a disposable workspace copy. The main workspace install encountered a locked Next.js native module. Missing workspace dependencies were restored from the clean copy and their versions matched the lockfile. |
| npm advisory check | Zero known vulnerabilities. The scoped source and reachable-history pattern scan reported no matches for the checked credential formats. |
| Tests | 12 unit, 11 database integration and 4 database security cases passed. Production browser and HTTP tests passed 10 of 11 cases. WebKit stopped before navigation under the workstation's Code Integrity policy. |
| Database | All seven migrations applied to embedded PostgreSQL. All five rollback suites passed. The reviewed catalogue import left 31 draft services and preserved an edited category. A synthetic snapshot restored a booking, Storage metadata and RLS in a separate database. |
| Production-style checks | A mismatched preview build rejected the production project. A valid loopback preview build returned a noindex response, blocked crawling and omitted sitemap entries. Configured policy content and the CMS health success and failure routes passed. |
| Accessibility and performance | axe found zero automated violations on 10 public routes. The Lighthouse loopback regression covered five routes on both presets. Mobile performance was 94–100 and desktop performance was 100. These are local lab results. |
| CI | The workflow was checked locally. GitHub-hosted execution and repository rules await the reviewed branch. |

The WebKit case remains a required acceptance check. Docker's local daemon was unavailable, so full local Supabase services and the managed cloud restore procedure await an approved environment. The restore drill exercised embedded PostgreSQL data and metadata. Hosted object bytes, Auth and provider delivery still need verification.

The local checkout retains the Lighthouse and axe summaries under the ignored `test-results/dev012/` directory.
