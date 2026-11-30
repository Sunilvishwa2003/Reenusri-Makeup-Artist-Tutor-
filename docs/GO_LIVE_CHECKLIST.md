# Go-live checklist

**Decision pending.** Record developer and client sign-off after the checklist is reconciled.

## Approval record

| Item | Current status |
| --- | --- |
| Client-owned GitHub repository and release commit | Configured remote verified. Ownership confirmation and branch reconciliation pending. |
| Hosting target, region and billing | Next.js and Express can deploy separately. Approved hosts, regions, plans and costs are pending. |
| MongoDB environments | Pending approved replica sets or Atlas targets, network access and environment-specific secrets. [MongoDB setup](MONGODB_CMS.md) |
| Preview and staging URLs | Pending approved protected deployments. |
| Production hostname and candidate | Pending domain approval, protected candidate and TLS verification. |
| Data and media migration | Pending source inventory, staging transfer, import validation and a backup checkpoint. |
| QA and UAT | Local evidence in the [readiness record](PRODUCTION_READINESS.md). Hosted acceptance and named client sign-off pending. |
| Communications | Off by default. Provider, consent, callback and scheduler approval pending. |
| Rollback owner and identifier | Pending the client operations assignment and recorded recovery target. See [rollback](ROLLBACK_GUIDE.md). |

## Before publication

- Obtain explicit approval for plans and spend, production migrations and content import, any registrar or DNS change, public promotion and provider test sends. Record the approved recurring estimate and responsible owners. [Budget estimate](DEPLOYMENT_GUIDE.md)
- Reconcile the release branch, verify required GitHub checks, review dependency and security evidence and resolve launch-blocking findings.
- Confirm approved content, legal review, retention, reference catalogue and recovery backup. Record the recovery drill and previous compatible release.
- Verify MongoDB role and network access, Express API authentication, administrator session revocation, edge headers, customer privacy, GridFS file validation, booking overlap across independent connections and restricted deployment protection.
- Verify canonical redirects, published-only sitemap, secure cookies and scheduler readiness. Keep optional provider channels disabled pending their specific sign-off.

## After authorized promotion

1. Verify both hostnames, the HTTPS certificate, redirect chain, explicit canonical origin, `/api/health`, public navigation and the three approved policy pages.
2. Load approved services and details, course details, portfolio images and videos, and check expected 404s and crawler rules.
3. Sign in with the authorized administrator. Confirm private responses and CMS access. Verify public synchronization using a clearly labelled authorized smoke fixture.
4. Submit only the approved synthetic booking and enquiry, confirm receipt and queue persistence, and remove or archive the test records through agreed procedures. Keep existing customer records untouched.
5. Check monitoring and private logs for launch errors. Record the timestamps and actual outcomes. Escalate failures to the rollout owner and use the approved rollback plan.
