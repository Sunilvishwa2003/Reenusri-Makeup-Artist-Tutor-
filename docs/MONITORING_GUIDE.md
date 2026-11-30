# Production monitoring

| Signal | Where to check | Proposed first response |
| --- | --- | --- |
| HTTPS, home, health | Approved probe against the canonical host, with `/api/health` as the readiness endpoint | Page the designated operator after consecutive failures. Check recent Vercel changes and Supabase availability. |
| Application errors | Vercel runtime logs, response status and build history | Compare deploy revision and route. Reproduce with synthetic inputs and isolate the failing integration. |
| Database and Storage | Supabase reports for errors, connections, database disk, storage and egress | Inspect resource limits, contention, service incidents and recent migration changes. |
| Worker and reminders | Supabase Cron run history and admin delivery history | Check 401/503 counts, oldest pending items, terminal or unknown outcomes and dispatch mode. Trace by safe event identifier. |
| Usage | Vercel spend controls and Supabase billing alerts | Set initial owner-approved budget thresholds and examine usage trends before raising limits. |

A healthy hosted app returns HTTP 200 with `{"status":"ok"}`. The check uses a time-bounded anonymous CMS settings read. Unavailable CMS returns HTTP 503 with a generic status. Both are uncached and excluded from search. Health does not include provider credentials or customer records. Avoid intervals that create unnecessary load.

Redact credentials, reset tokens, phone numbers, email addresses, booking addresses, cookies, request payloads and authorization headers. Use timestamps, routes, status codes, request IDs and safe aggregate counts. Limit logs to approved operators and align retention with the client's data policy. Add a third-party tracker or paid log drain only after approving cost and data handling. [Vercel runtime logs](https://vercel.com/docs/runtime-logs) · [Supabase logging](https://supabase.com/docs/guides/telemetry/logs)
