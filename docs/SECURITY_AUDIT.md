# DEV-011 security audit

Scope includes administrator authorization, application responses, CMS mutation boundaries, public intake, Storage, notification callbacks and dependency configuration. OWASP ASVS provided review categories. [OWASP ASVS](https://asvs.owasp.org/downloads/)

| Control | Verified approach or remaining review |
| --- | --- |
| Authorization | Protected server layouts and CMS entry points use an authenticated user and active membership. Embedded tests check three identities against private tables and CMS writes. |
| Cookies and caching | Supabase server cookies specify HttpOnly, SameSite Lax and Secure in production. Admin responses request private, no-store caching and crawler exclusion. Edge enforcement needs staging verification. |
| CSRF and public input | Server Actions use Next.js origin checks and server-side validation. Public intake uses validation, a honeypot, idempotency keys and database rate limits. Test provider callbacks must use the matching signing secret. |
| Browser response headers | Static CSP restricts frames, objects, form destinations and connections. The browser validator uses Zod's interpreter, so production CSP can deny string compilation. Next.js hydration still requires inline scripts with this policy. Review rendering and caching implications before switching to a nonce-based policy. [Next.js CSP guide](https://nextjs.org/docs/app/guides/content-security-policy) |
| Storage | Versioned policies require published references for anonymous access and active membership for administration. The HTTP fixture signs temporary links for synthetic assets. Hosted signing, file limits and revocation require staging acceptance. |
| Database privileges | SQL suites exercise policy and constraint behavior. The additional inventory checks that all public tables enable RLS and application definer functions set a search path. Validate deployed grants and drift separately. |
| Dependencies | npm audit reported zero known vulnerabilities against the final lockfile. |
| Secret handling | `.env.example` is the visible template. Private environment files are ignored. A pattern scan of the current source and reachable Git history found no matches for the checked private-key, Supabase service-key and Resend-key formats. |

Current validation used the source and local fixtures. Hosted Auth configuration, real browser session revocation, provider setup, and published-site caching remain release checks. See [production readiness](PRODUCTION_READINESS.md).
