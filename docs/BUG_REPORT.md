# DEV-011 bug report

## QA-B01 · Public canonicals and crawler discovery

**Severity and priority** Medium / P2  
**Precondition** Configure an HTTPS site origin and run a production build.  
**Reproduction** Open home, about, services or a published service detail and inspect the canonical. Request `/robots.txt` and `/sitemap.xml`.  
**Expected** Each public page identifies its approved canonical URL. The sitemap includes published details and excludes private routes and drafts.  
**Observed** The app emitted Open Graph URLs on these routes but omitted canonicals. Three further pages lacked canonical and Open Graph data. No discovery routes existed.  
**Cause and fix** Complete route metadata and add Next.js metadata handlers. Query published slugs with anonymous credentials.  
**Files** `src/app/(public)/`, `src/app/robots.ts`, `src/app/sitemap.ts`, `src/lib/public-metadata.ts`.  
**Retest and status** Resolved locally. QA-10 and the CMS publication test verified the canonical tags, sitemap and 404 after unpublishing.

## QA-B02 · Missing browser and admin response protections

**Severity and priority** Medium / P2  
**Precondition** Serve production with or without a configured Supabase project.  
**Reproduction** Inspect headers returned by an ordinary page, an admin page and the admin notifications endpoint.  
**Expected** Browser protections apply consistently. Admin responses prohibit indexing and shared caching.  
**Observed** Default responses advertised the framework and lacked explicit CSP, frame and MIME protections. The proxy skipped its cache policy with missing CMS configuration.  
**Cause and fix** Apply browser guards at the Next.js config and preserve private caching on all proxy branches.  
**Files** `next.config.ts`, `src/lib/http-security.ts`, `src/proxy.ts`.  
**Retest and status** Resolved locally. QA-10 passed. Configured and unconfigured production response checks covered the admin cache policy. Staged edge acceptance remains open.

## QA-B03 · Service covers depend on the full media index

**Severity and priority** Medium / P2  
**Precondition** Use CMS mode with approved images referenced by different modules.  
**Reproduction** Load the services directory or a published service detail and inspect the server's media query.  
**Expected** Read metadata for the covers the page renders.  
**Observed** The app requested all approved media paths. If unrelated records fill the API result limit, a valid cover can fall outside that response.  
**Cause and fix** Select metadata by the service cover paths, skip the lookup for text-only result sets.  
**Files** `src/lib/cms/public-content.ts`, `src/lib/cms/public-services.ts`.  
**Retest and status** Resolved locally. QA-10 verified the scoped requests. Browser checks confirmed the representative cover rendered with eager loading and high priority.

## QA-B04 · Homepage link label mismatch

**Severity and priority** Medium / P2  
**Precondition** The header uses its text brand because no logo is configured.  
**Reproduction** Run axe WCAG 2.2 AA on a public route and inspect the header home link.  
**Expected** The home link's accessible name includes the visible text.  
**Observed** axe raised `label-content-name-mismatch` on all 10 checked pages.  
**Cause and fix** The explicit label overrode the visible text. Use native text naming for the text brand and retain an explicit name for the image-only variant.  
**File** `src/components/layout/public-header.tsx`.  
**Retest and status** Resolved locally. QA-14 reported zero automated violations on all 10 routes.

## QA-B05 · Browser validation attempts dynamic code under CSP

**Severity and priority** Low / P3  
**Precondition** Open the booking wizard on a production build with the new script policy.  
**Reproduction** Observe the Chrome DevTools issue stream while loading the wizard.  
**Expected** Validation works with the production policy and the page emits no CSP violations.  
**Observed** Lighthouse recorded a CSP issue. Chrome identified a blocked dynamic-code probe from the Zod bundle. The wizard had continued using Zod's interpreter.  
**Cause and fix** Configure browser validation to use the interpreter before Zod performs the probe. Keep the production script policy.  
**Files** `src/lib/validation/browser-policy.ts` and the shared browser validation schemas.  
**Retest and status** Resolved locally. Chromium and Firefox recorded zero policy violations in the tested public routes, and booking submission continued to pass.
