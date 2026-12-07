# Staging administrator login

The live login screen showed the old generic credential error. The Vercel staging URL was still serving the older `staging` branch; the earlier authentication fix existed only on `main`. That is why the fix did not reach staging and the problem repeated.

This staging change reports invalid credentials, rate limiting, backend outage, and API-key/configuration errors separately, while keeping unknown user, wrong password, and inactive profile indistinguishable. Auth logs contain no account identifiers or secrets. Session cookies remain HttpOnly and SameSite=Lax, and Secure on HTTPS/non-loopback hosts. The Vercel feedback script warning is caused by Vercel injecting `vercel.live`; the production CSP continues to block that script.

Regression coverage includes valid fixture login, invalid password, inactive account, API-key rejection, unavailable backend, rate limiting, cookie flags, dashboard redirect, persistence, and logout.

The staging database verifier (`npm run admin:verify-staging`) only reports aggregate profile/credential counts and refuses any database except Atlas `reenusri_staging`. It does not print account data or password hashes. It refused the workspace's local development database, as intended.

The fix was pushed to the `staging` branch in commit `32e7b8f`; Vercel reported the staging deployment successful. The current branch alias is `https://reenusri-staging-git-staging-sunilvishwa200-2523s-projects.vercel.app`. Its login page and frontend health endpoint returned HTTP 200. One generated fake-account sign-in returned the generic invalid-credentials message, confirming the live API key and backend path work. The older deployment-specific URL remains pinned to its old build.

The real administrator account was not tested. A wrong password, inactive/missing profile, or ID mismatch still needs read-only Atlas verification; the workspace has no staging database credentials. No test administrator was created, so no persistent credentials were introduced.

No administrator password was reset, no existing data was changed, and no production branch/resource was modified.
