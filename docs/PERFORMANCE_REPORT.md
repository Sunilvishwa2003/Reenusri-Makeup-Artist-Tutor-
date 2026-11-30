# DEV-011 performance report

Lighthouse 13.6.0 measured production builds on the local workstation using Chrome for both presets. Each build used the same published synthetic service, course, gallery and booking records. The before build used the pre-fix source. The after build includes the final response headers, metadata and service optimizations. Reports contain single runs per route and preset.

The service directory and detail pages now fetch media metadata by cover path. A detail page with no cover skips its own media lookup. The scoped request reduces unrelated database rows even when a small fixture produces little timing difference. Lighthouse also identified the first service cover as an LCP candidate. The directory now loads that cover eagerly with high fetch priority and keeps later service images lazy.

## Before and after

| Preset | Route | Performance score | LCP, seconds | Transfer, kB |
| --- | --- | ---: | ---: | ---: |
| Mobile | `/` | 93 → 92 | 3.18 → 3.19 | 338 → 351 |
| Mobile | `/services` | 96 → 96 | 2.69 → 2.72 | 250 → 264 |
| Mobile | `/portfolio` | 96 → 92 | 2.83 → 3.17 | 289 → 303 |
| Mobile | `/courses` | 95 → 95 | 2.83 → 2.83 | 291 → 309 |
| Mobile | `/booking` | 100 → 100 | 0.66 → 0.68 | 293 → 311 |
| Desktop | `/` | 100 → 100 | 0.60 → 0.60 | 360 → 382 |
| Desktop | `/services` | 100 → 100 | 0.61 → 0.60 | 299 → 324 |
| Desktop | `/portfolio` | 100 → 100 | 0.68 → 0.60 | 298 → 319 |
| Desktop | `/courses` | 100 → 100 | 0.62 → 0.61 | 301 → 324 |
| Desktop | `/booking` | 100 → 100 | 0.19 → 0.19 | 302 → 324 |

Accessibility, Best Practices and SEO scored 100 on both runs for all five routes. The final measurements meet the requested Lighthouse score targets. Mobile home and portfolio LCP exceed three seconds locally, and total transfer increased on every measured route. On services, Lighthouse confirms eager loading and still flags the preload request's priority. The browser confirmed the image element carries its high-priority hint. Single workstation runs are sensitive to load and do not establish a site-wide speedup.

Raw artifacts under `test-results/performance/before` and `test-results/performance/release-candidate` include scores, transfer bytes, layout shift and server response timings. These are loopback lab measurements. Re-run with approved imagery, the real database and the deployment edge to evaluate release performance.

For the original baseline, set `QA_SOURCE_SNAPSHOT` to the pre-fix source copy before running `npm run test:performance -- before`. This workspace's copy is in the ignored `.npm-cache/dev011-baseline` directory. Clear the variable for a current-source run.

The existing site already self-hosts Poppins and Playfair Display. The hero uses a responsive eager image. CMS images use private Storage and short-lived signed URLs, which leaves edge and media delivery as staging performance checks.
