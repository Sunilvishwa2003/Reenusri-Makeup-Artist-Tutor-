# Performance optimization report

Public CMS GET requests now use Next's 60-second tagged cache. Admin/session requests and writes stay `no-store`; CMS mutations invalidate the public tag. Home, About and testimonial routes request only referenced media metadata. Added a compact public route loading state.

Production build HTTP response times (ms), including body download, from local `scripts/perf-probe.mjs`:

| Route | Before cold | Before warm | After cold | After warm |
|---|---:|---:|---:|---:|
| Home | 2074 | 971 | 331 | 19 |
| About | 1115 | 762 | 135 | 46 |
| Services | 263 | 197 | 19 | 14 |
| Courses | 454 | 241 | 95 | 35 |
| Portfolio | 60 | 36 | 17 | 16 |
| Contact | 218 | 140 | 22 | 11 |
| Booking | 275 | 140 | 29 | 12 |
| Admin landing | 87 | 45 | 28 | 15 |

These are local server timings, not browser navigation or Lighthouse/LCP/INP/CLS scores. Staging latency and user devices are not represented. Mongo integration and Cloudinary E2E tests could not start because no disposable local MongoDB binary/replica set is configured. Visual browser checks were not run.
