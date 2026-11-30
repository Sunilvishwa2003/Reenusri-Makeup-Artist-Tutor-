# Supabase Cloud setup

Use a client-owned organization with separate preview, staging and production projects. Mumbai `ap-south-1` is the proposed region for an application serving mostly Chennai-area customers. Confirm latency, data residency and plan requirements with the client. [Supabase regions](https://supabase.com/docs/guides/platform/regions)

## Before enabling the application

1. Confirm the project reference, Postgres version, region and plan in the dashboard. Enforce SSL for database connections. Use the dashboard's direct connection or session-pooler details for administrative access, as appropriate for the network. Vercel connects through the project's HTTPS API.
2. Keep private schemas out of the exposed Data API schemas. Review platform default privileges for newly created objects. Apply the versioned migrations and compare hosted RLS, indexes, functions, triggers and grants against staging and the recorded migration list. Disable unused Auth providers and user sign-ups.
3. Confirm that `cms-media` and `cms-media-incoming` remain private. Check the 50 MiB project and bucket ceilings and the MIME allowlists from the migrations. The application currently uses up to 10 MiB for images and 50 MiB for videos. Large gallery uploads first go to private Storage by signed upload. Test approved test media, image optimization, draft access denial and deletion with existing references.
4. Require strong unique account passwords, use platform MFA for GitHub, Vercel and Supabase dashboard operators, and review ownership and recovery access. Application CMS access currently uses password sign-in and active administrator membership. Any CMS MFA requirement needs app-side verification of the Auth assurance level before it can be considered enforced. [Supabase Auth MFA](https://supabase.com/docs/guides/auth/auth-mfa)

## Auth and administrator

Set **Site URL** to the exact approved HTTPS origin for that project. Allow the exact `/api/admin/auth/callback` URL on that origin. Use the fixed protected staging origin for reset tests. Disable public sign-up and unused providers and set a minimum password length of 12. Configure custom SMTP with the approved sender and verify delivery, expiry, session revocation and rate limits on staging.

Create or invite the named client owner in the project's Auth dashboard. Confirm email ownership and provision their existing Auth UUID with the reviewed SQL below. The client completes password setup directly. Verify their dashboard access and verify that an authenticated account without active membership is denied. Store no password in the release record.

```sql
insert into public.admin_profiles (id, display_name)
select id, 'APPROVED_DISPLAY_NAME'
from auth.users
where id = 'APPROVED_AUTH_USER_UUID'::uuid
  and email_confirmed_at is not null
on conflict (id) do nothing;
```

Check exactly the intended membership was created or already exists. For cross-device recovery templates use the repository's documented token-hash recovery callback. The standard PKCE flow is tested in the requesting browser. [Existing Auth setup](SUPABASE_SETUP.md) · [Auth redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## Migrations and drift

The repository uses a TOML-based Supabase CLI setup. The commands below use `2.122.1`, the verified stable 2.x release. On this Windows workspace with an ampersand in the path, run them in Git Bash or set npm's script shell to Git Bash for the current PowerShell session. Install and start local Supabase for a full platform test on a machine with an available container runtime. The embedded SQL tests run independently.

```bash
npx --yes supabase@2.122.1 --version
npx --yes supabase@2.122.1 login
npx --yes supabase@2.122.1 link --project-ref "$APPROVED_PROJECT_REF"
npx --yes supabase@2.122.1 migration list --project-ref "$APPROVED_PROJECT_REF"
npx --yes supabase@2.122.1 db push --project-ref "$APPROVED_PROJECT_REF" --dry-run --skip-vault
```

Check the ref in the client dashboard and verify that only the expected versioned files are pending. Stop on unexpected remote-only versions, missing history or manual schema differences. Compare the schema and policies with staging and review a forward migration if needed. After staging approval, test the SQL suite there with a direct or session-pooler connection. Before approved production apply, record a backup checkpoint, the source commit and the exact pending versions. Then run the apply command and repeat the migration list and health checks.

```bash
npx --yes supabase@2.122.1 db push --project-ref "$APPROVED_PROJECT_REF" --skip-vault
npx --yes supabase@2.122.1 migration list --project-ref "$APPROVED_PROJECT_REF"
```

The seven migrations cover the CMS, private media, courses and batches, booking and lead intake, notification events and delivery history, and audits. Current DEV-012 changes add no schema migrations. [Supabase CLI reference](https://supabase.com/docs/reference/cli/introduction)

## Reviewed production content

Before importing, compare all 31 entries against the client originals and obtain approval to create the draft records. Preserve separate entries and flag truncated source titles for confirmation. Use a `psql` session configured for the approved project via an approved password prompt or protected client configuration. Check the connection target first. Run the dedicated draft import from the repository root.

```bash
psql -X -c '\conninfo'
psql -X -v ON_ERROR_STOP=1 -f supabase/production/catalogue.sql
```

The import reuses the catalogue transcription and stable source keys. It creates newly seeded categories, services and the Reenusri profile as drafts and preserves existing editor changes. Keep the normal local seed out of the production migration push. Review categories created by the earlier gallery migration separately. Confirm settings, brand assets, media consent, contact details, prices and enrolment copy in the CMS before publication. Review the application's default notification templates with the owner and leave external delivery off until provider approval. [Catalogue transcription](CLIENT_SERVICE_CATALOGUE.md)
