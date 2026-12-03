# Rollback guide

Before promotion, record the previous stable Vercel deployment, its commit, the current migration version, the environment revision and the backup checkpoint. The first launch may have no stable deployed predecessor. In that case record the previous DNS destination and the agreed maintenance response.

| Incident | Response |
| --- | --- |
| Application regression | Hold promotion or assign the previous compatible production deployment through Vercel. Verify HTTPS, health, published content, admin access and intake with authorized test records. [Vercel Instant Rollback](https://vercel.com/docs/deployments/instant-rollback) |
| Database migration failure | Stop rollout and preserve the failed log and current data. Compare the migration ledger and deployed schema. Prepare a reviewed forward fix and test it on isolated staging. Use the recorded checkpoint for an authorized recovery only when required. |
| Invalid environment change | Verify the intended project and restore the approved configuration from the secret store. Rebuild any browser-visible configuration and retest. Rotate credentials if they were exposed. |
| Provider or scheduler failure | Pause the scheduler and disable the affected channel. Review failed or unknown deliveries before retrying. Resume with one approved scheduler after a verified test. |
| Storage failures | Pause affected uploads or publication. Verify GridFS, provider policy, egress, object manifest and signing behavior. Restore authorized bytes with their original paths using the approved MongoDB/GridFS recovery procedure. |

Application deployment rollback changes which build serves the domain. Database writes and migration state remain in place. Check backward compatibility before selecting an older build, especially grants, schema constraints and notification RPC signatures. Plan additive changes and delayed removal where possible. Record owner, start time, mitigation, verification and follow-up in the incident log.
