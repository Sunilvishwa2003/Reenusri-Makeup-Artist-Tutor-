# Project test matrix — AUDIT-002

| Test | Current result | Limitation |
| --- | --- | --- |
| Independent Playwright infrastructure smoke | PASS 1/1 | Local HTTP diagnostic only; no application workflow |
| TypeScript | PASS | current audit |
| ESLint | PASS | current audit |
| Unit | PASS 2/2 | existing module-type warning |
| MongoDB integration | PASS 22/23 | browser test skipped |
| CMS isolated E2E | PASS 1/1 | Express, authentication, draft privacy, publication, archive and MongoDB persistence; request-level, not a visual editor journey |
| GridFS isolated E2E | PASS 1/1 | generated WebP persistence, protected signed retrieval and safe deletion; request-level, not a visual editor journey |
| Guarded Cloudinary browser | NOT VERIFIED CURRENTLY | intentionally requires explicit live-provider authorization (`CLOUDINARY_E2E=1`) and fixture migration |
| CMS responsive editor browser matrix | BLOCKED | no completed visual editor journey at mobile/tablet/desktop widths |
| Production build | PASS | `npm run build` — 2026-12-03 |
