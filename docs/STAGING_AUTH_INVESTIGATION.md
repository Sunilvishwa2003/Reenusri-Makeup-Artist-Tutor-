# Staging administrator sign-in investigation

## Root cause

The application bug was in the Next.js Mongo sign-in path: every non-success response, including a missing backend response, API-key rejection, HTTP 5xx, and HTTP 429, was returned to the page as the same “credentials could not be verified” error. That made infrastructure and configuration failures look like incorrect account credentials. This fix separates those outcomes while keeping wrong password, unknown account, and inactive profile indistinguishable. The exact trigger for the latest live failure (bad password/profile state versus Vercel-to-Render configuration) is still unconfirmed because staging admin records, deployment variables, and sign-in logs are not accessible from this workspace.

## Code changes

- Next.js now reports invalid credentials, rate limiting, backend outage, and invalid API configuration separately. Invalid account, password, and inactive-profile cases retain one generic message to avoid account discovery.
- Vercel logs contain only outcome, HTTP status, and deployment stage. Express logs only generic credential rejection or rate limiting. Neither layer logs email, password, token, Mongo URI, or API key.
- Added a staging-only read-only `npm run admin:verify-staging` command. It reports aggregate credential/profile counts and matching active/inactive/missing profile counts, and refuses non-Atlas or non-staging databases.
- Session cookie flags remain HttpOnly and SameSite=Lax. Secure is set for HTTPS and every non-loopback host; the local production-build browser test checks its protocol-specific value, persistence, logout, and protected routes.
- Production CSP was left unchanged. The live staging response uses self-hosted/inline scripts and does not permit third-party scripts or `unsafe-eval`. A headless browser observed Vercel injecting `https://vercel.live/_next-live/feedback/feedback.js`; the CSP correctly blocks it. This is Vercel's feedback widget warning, not an application script failure, and the policy was not weakened.

## Checks performed

- The provided Vercel staging login URL returned HTTP 200 and title `Admin | Reenusri`; a headless browser found the email/password fields. Vercel `/api/health` returned HTTP 200 (`status: ok`). Render `/health` also returned HTTP 200 (`status: ok`), confirming Express and its MongoDB ping are available.
- The Vercel and Render deployment environments and their API-key equality could not be inspected from this workspace; no Vercel or Render CLI/account session is available. Health checks establish service readiness, not that the staging API key matches.
- Workspace `.env.local` is configured for local `reenusri_dev` and a loopback API, not Atlas staging. The staging admin verifier correctly refuses this environment. No admin records or passwords were read or changed.
- A single sanitized probe against Render using the local development API key was rejected. This is expected because that key belongs to the local configuration; it does not reveal whether Vercel's key matches Render's.

## Test results

- Lint, typecheck, 8 unit tests, and production build pass.
- MongoDB integration suite: 23 passed, 1 skipped, using a disposable local replica set.
- Production-build Playwright administrator flow passed: invalid-password rejection, valid fixture login, dashboard redirect, cookie flags, reload persistence, sign-out and protected-route denial. The booking/enquiry workflow also passed. These use a disposable local Mongo replica set, not staging accounts.
- Atlas admin/profile counts, Vercel/Render key equality, sanitized live sign-in logs, and valid live staging login remain unverified because this workspace has no deployment account session and no approved staging test credentials. The code fix is not deployed by these local changes. Do not use the public administrator account for a live test; deploy the fix and use an approved test account through the staging browser.

No password reset, production change, or staging database write was performed.
