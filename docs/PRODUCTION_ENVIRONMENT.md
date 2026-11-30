# Environment configuration

Configure environment variables in the matching Vercel target. Keep Vercel system variables exposed so the application can compare the build target with `DEPLOYMENT_ENV`. Use an approved canonical HTTPS origin without a path. The three hosted scopes use separate Supabase projects and separate credentials.

| Target | Application mode | Database and access |
| --- | --- | --- |
| Local and CI | Leave `DEPLOYMENT_ENV` blank or set `local` | Local Supabase or loopback test fixture. Set the known production ref as an additional local guard. |
| Preview | `preview` | A preview-only project with synthetic records and Vercel authentication protection. |
| Staging | `staging` | An isolated staging project with synthetic records. Use a Vercel custom environment named `staging` and protect its domain. |
| Production | `production` | The approved production project. Keep the candidate deployment behind protection until launch approval. |

| Setting | Where and when |
| --- | --- |
| `DEPLOYMENT_ENV`, `SITE_URL` | Required on hosted builds. Use the approved fixed origin for each environment and its Auth callback. |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Required on hosted builds. Use the Supabase project API origin and publishable key. Both are browser-visible. `NEXT_PUBLIC_SUPABASE_ANON_KEY` is the existing legacy fallback. |
| `SUPABASE_PROJECT_REF`, `PRODUCTION_SUPABASE_PROJECT_REF` | Required on hosted builds. Enter the active project ref and the independently confirmed production ref. The production ref must match the production API origin and must differ from the preview and staging API origins. |
| `SUPABASE_SECRET_KEY`, `CRON_SECRET` | Server-only pair for the optional worker. Use a distinct 32-character-or-longer cron secret. `SUPABASE_SERVICE_ROLE_KEY` is the legacy fallback. |
| `NOTIFICATIONS_MODE` | Defaults to `off`. `mock` is local development only. `test` uses the exact approved recipient and needs `NOTIFICATIONS_ALLOW_TEST_SENDS=1`. `live` requires an explicit production deployment with the matching database. |
| `NOTIFICATION_TEST_EMAIL`, `NOTIFICATION_TEST_WHATSAPP`, `NOTIFICATION_MOCK_RESULT` | Optional test controls. Use an international test number or an approved test inbox. Mock accepts the existing `transient`, `permanent` and `unknown` outcomes. |
| `RESEND_API_KEY`, `EMAIL_FROM_ADDRESS`, `EMAIL_FROM_NAME`, `RESEND_WEBHOOK_SECRET` | Server-only optional email settings. Keep the email channel disabled until the provider check and approved delivery test pass. |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_BUSINESS_ACCOUNT_ID`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_API_VERSION` | Server-only optional Meta settings. Use the configured account and an approved API version. |
| `CMS_IMAGE_UPLOAD_MIB`, `CMS_VIDEO_UPLOAD_MIB` | Optional lower upload ceilings. Defaults are 10 MiB and 50 MiB. Keep them within the project and bucket limits. |
| `SITE_PRIVACY_POLICY_TEXT`, `SITE_TERMS_AND_CONDITIONS_TEXT`, `SITE_BOOKING_POLICY_TEXT` | Optional approved plain text supplied at build time. A blank value leaves the page unlisted and marked noindex. Approved text appears in the footer and production sitemap. |
| `HOME_ADMIN_PASSWORD`, `HOME_CONTENT_DIRECTORY`, `NEXT_PUBLIC_WHATSAPP_NUMBER` | Legacy local setup. Hosted CMS settings supply website content and the approved contact number. |

Use the [blank environment template](../.env.example). Validate setup with `npm run build` in the target environment. Errors list failing configuration requirements without printing values. Hosted builds require the standard Supabase `https://<project-ref>.supabase.co` endpoint for project verification. Site discovery blocks preview and staging with both HTTP robots headers and crawler rules. Vercel Deployment Protection controls who can enter those environments. [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables)

## Policy approval

Request approval for collected data, retention, deletion requests, communication consent, cookies, booking and course admission rules. Ask the client for the exact cancellation and refund language they want reviewed. Upload only the final approved text and verify its three public URLs before launch. Keep private material out of these values because the pages render them publicly.
