# Domain and search setup

Confirm domain ownership through the client registrar. Record the approved apex or www canonical host, the redirect host and the current DNS configuration. Take a copy of the zone and plan the cutover with whoever manages email and DNS.

1. In the approved Vercel project's Domains view, add the two approved hostnames and read the exact values Vercel asks the owner to configure. Add the requested apex record and www CNAME or verification TXT as shown for this project. Keep unrelated records and existing MX, SPF, DKIM and DMARC intact. [Vercel domain setup](https://vercel.com/docs/domains/working-with-domains/add-a-domain)
2. Keep the public alias assignment gated until release approval. Confirm ownership verification, TLS certificate provisioning and apex and www behavior in the project dashboard. Redirect the secondary host to the approved canonical HTTPS host. Verify the chain, certificate and lack of loops after authorization.
3. Set the same approved `SITE_URL` in production and as Supabase Auth's Site URL. The allow-list should contain the exact HTTPS password recovery callback at `/api/admin/auth/callback`. Avoid broad preview host wildcard redirects. Verify password reset and signed-out redirection using the approved account.
4. Verify the canonical hero and detail metadata, Open Graph images, favicon, approved policy links, `robots.txt`, `sitemap.xml`, draft 404s and admin crawler exclusion. Preview and staging must use deployment protection as well as noindex.
5. After public release and owner approval, verify the domain property in Search Console and submit the production sitemap. [Google Search Console ownership verification](https://support.google.com/webmasters/answer/9008080)

Record expected redirects and the verified results for both hostnames in the [go-live checklist](GO_LIVE_CHECKLIST.md).
