# DEV-011 baseline

Recorded on 28 November 2026 before application fixes. The working tree already contained DEV-005 through DEV-010 changes. The audit uses that working tree as its baseline.

| Area | Initial observation |
| --- | --- |
| Build and tooling | Next.js 16.4.6, React 19.3.1 and Node 24.12.0. Baseline lint, TypeScript and the production build passed. Notification unit tests and five SQL regression suites existed. There was no repeatable npm browser suite. |
| Public SEO | Public pages and service/course details exist. There are no robots or sitemap routes. Booking, contact and testimonials lack page-specific canonical and Open Graph metadata. Home, about, services and service details have Open Graph URLs and omit canonicals. |
| Response security | Admin pages already request no indexing. Default responses advertise Next.js, and the application config does not set transport, frame, referrer or MIME protections. The proxy returns before setting private cache headers when CMS configuration is missing. |
| Services performance | The service directory and detail loader fetch the full approved media index to resolve a subset of covers. This transfers unrelated rows and makes cover lookup dependent on the API row limit. |
| Data and providers | The configured browser tests will use loopback Auth and Storage fixtures and a disposable embedded PostgreSQL database. Hosted Auth, Storage, providers and migration drift require a separate acceptance environment. |
| Dependency audit | npm reported zero known vulnerabilities in the initial lockfile. |

The Lighthouse baseline uses the pre-fix source with representative synthetic catalogue data. Raw artifacts and measurement methodology are described in [the performance report](PERFORMANCE_REPORT.md).
