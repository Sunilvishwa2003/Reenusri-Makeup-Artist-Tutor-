# Supabase setup

## Create or select a project

1. Use an authorized Supabase project for the client. Set a strong database password and keep it in the team's secret store.
2. In Auth settings, disable new user sign-ups and every unused sign-in provider. Set a minimum password length of 12 and set the site URL to the approved HTTPS website. Add exactly `https://<your-approved-host>/api/admin/auth/callback` to the recovery redirect allow-list.
3. Configure production SMTP and verify email delivery. Keep password recovery rate limits enabled. For recovery on another device, set the recovery email action to `{{ .SiteURL }}/api/admin/auth/callback?token_hash={{ .TokenHash }}&type=recovery`. The standard PKCE redirect also works when opened in the requesting browser. Verify email-link handling on staging.
4. Use the [Supabase Cloud runbook](SUPABASE_CLOUD_SETUP.md) for hosted targets. Confirm the target and obtain approval before any migration or content import. For local development, follow the local Supabase setup below.

The migrations set up private `cms-media` and `cms-media-incoming` buckets with a 50 MiB object ceiling. Check the project-level Storage limit and keep both buckets private. The app defaults to 10 MiB for images and 50 MiB for videos. The local seed provides sample catalogue categories and 31 catalogue drafts. The [reviewed production import](SUPABASE_CLOUD_SETUP.md#reviewed-production-content) uses a separate entry point for draft initialization and preserves editor changes.

## Set Next.js configuration

Copy `.env.example` to `.env.local`. Set the isolated local project URL and publishable key. Preview, staging and production require the target settings in the [environment inventory](PRODUCTION_ENVIRONMENT.md). The CMS uses the public key with role policies. Set `SUPABASE_SECRET_KEY` and `CRON_SECRET` as server-only secrets when enabling the notification worker. Set environment values before building so browser and server headers use the same backend origin. Keep notification providers off until verified. See [scheduler setup](SCHEDULER_SETUP.md).

For local Supabase, use `supabase start` with Docker running and apply pending migrations with `supabase migration up`. Populate the catalogue with `supabase/seed.sql` using the local connection. Use the local API URL and public key printed by `supabase status`. A local Auth inbox can be used for password recovery testing. Never run a reset against an existing database.

## Provision an administrator

1. Create a user with the approved email address in **Authentication → Users** or invite the user. Use the recovery flow to set a private password as needed. Record the Auth user's UUID.
2. Run this in the Supabase SQL Editor after replacing the placeholders with the approved user's data.

```sql
insert into public.admin_profiles (id, display_name)
values ('REPLACE_WITH_AUTH_USER_UUID', 'REPLACE_WITH_DISPLAY_NAME');
```

3. Open `/admin/login`. Confirm the user can sign in and another account cannot access the CMS. To revoke access, set that profile's `is_active` to `false` and revoke Auth sessions through the project dashboard.

## Existing homepage content

The static site and legacy editor remain available while all Supabase variables are blank. Setting any Supabase variable switches the app to the CMS and disables write access to the legacy editor. Archive a private backup of `.data/homepage.json` or the configured content volume before switching. Review that content and re-enter approved text and media through the CMS.

## Backup and recovery

Set a database backup schedule and retention period for the client project. Back up published and draft files in the media bucket separately because database backups store object metadata. Test database and media restoration in a separate project, preserve generated object paths, then verify RLS, admin access, and public content. Large gallery uploads go directly to private Storage. Check the deployment's execution limits for the server-side validation and registration step. [Gallery storage workflow](GALLERY_MODULE.md)
