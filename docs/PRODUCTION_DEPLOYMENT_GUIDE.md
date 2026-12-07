# Production deployment guide

## Preconditions

Use Node.js `^22.13.0 || >=24`, a MongoDB Atlas replica set, and a dedicated production database. Never point a deployment at a developer or client-development database.

Create deployment secrets using the exact names in `.env.example`: `CMS_BACKEND`, `MONGO_API_ORIGIN`, `MONGO_PRODUCTION_API_ORIGIN`, `MONGO_API_KEY`, `MONGODB_URI`, `MONGODB_DATABASE`, `MONGODB_PRODUCTION_DATABASE`, `MONGO_STAGE`, `MONGO_FRONTEND_ORIGIN`, `BACKEND_HOST`, `BACKEND_PORT`, `DEPLOYMENT_ENV`, `SITE_URL`, `CMS_IMAGE_UPLOAD_MIB`, `CMS_VIDEO_UPLOAD_MIB`, and any approved policy-text variables. The one browser-visible optional value is `NEXT_PUBLIC_WHATSAPP_NUMBER`; leave it blank until the client approves the number.

Set `MEDIA_STORAGE_PROVIDER=gridfs`, `CLOUDINARY_UPLOADS_ENABLED=false`, `NOTIFICATIONS_MODE=off`, and `NOTIFICATION_WORKER_ENABLED=false`. Do not configure Cloudinary or external notification-provider secrets unless separately approved.

`MONGO_API_KEY` is server-only, must be at least 32 characters, and must be identical in the Next.js and Express services. Never use a `NEXT_PUBLIC_*` name for it.

## MongoDB Atlas setup

1. Create a dedicated Atlas database user with application-database permissions only. Do not use an Atlas owner credential in either application.
2. Allow only the Express deployment's outbound addresses in Atlas network access.
3. Set `MONGODB_URI` to the Atlas replica-set URI, `MONGO_STAGE=production`, and set both `MONGODB_DATABASE` and `MONGODB_PRODUCTION_DATABASE` to the same approved `reenusri_...` production database name. The backend rejects a production start when the names do not match.
4. Start the protected Express service first with `npm run start:api`. It calls `initializeDatabase`, safely creating application indexes and default CMS settings.
5. Set `CMS_ADMIN_EMAIL`, `CMS_ADMIN_PASSWORD`, and `CMS_ADMIN_DISPLAY_NAME` only in the protected backend environment, then create the first administrator with `npm run admin:create`. Remove the bootstrap password from that environment after the account is created.

`initializeDatabase` creates application indexes for content, authentication, bookings, rate limiting, notifications and relationships. It also creates the GridFS filename index on `cms_files.files`; MongoDB/GridFS maintains `cms_files.chunks`. Confirm the collections and indexes after first start instead of applying hand-written index changes to client data.

GridFS files and chunks are part of the production database backup scope: `cms_files.files` and `cms_files.chunks`.

## Build and deployment sequence

1. Install the locked dependency tree: `npm ci`.
2. Validate the release candidate: `npm run typecheck`, `npm run lint`, and `npm run build`.
3. Deploy Express as a separate service with `npm run start:api`; configure `BACKEND_HOST`, `BACKEND_PORT`, `MONGO_FRONTEND_ORIGIN`, and HTTPS termination for the hosting architecture.
4. Confirm `GET /health` from the deployment network.
5. Deploy Next.js as a separate service with `npm run build` then `npm run start`.
6. Set `DEPLOYMENT_ENV=production`, `SITE_URL`, and `MONGO_FRONTEND_ORIGIN` to the final HTTPS public origin. Set `MONGO_API_ORIGIN` and `MONGO_PRODUCTION_API_ORIGIN` to the same HTTPS Express origin. The Next.js build rejects non-matching hosted origins.
7. Configure DNS and HTTPS, then run the live smoke checklist below before accepting public traffic.

Set platform-specific `BACKEND_PORT` or `PORT` values as required. Do not leave `BACKEND_HOST=127.0.0.1` if Express must be reached from a separate container or host; bind only as broadly as the private network architecture requires and terminate TLS at the reverse proxy.

## Authorized deployment procedure

`frontend/vercel.json` disables Git-triggered deployments for all branches except `staging`. The staging branch is enabled. This restructure does not push code or invoke a deployment. Confirm the Vercel project Root Directory is `frontend` and allow source files outside that directory for `packages/shared`.

After approval, choose and document the frontend and backend hosts, regions, billing owners, domain, and rollback owner. Supply the reviewed production secrets through each host's secret manager, build Next.js with `npm run build`, start it with `npm run start`, and deploy Express separately with `npm run start:api` (or the supplied backend Dockerfile). Confirm both health endpoints and the live smoke checklist before directing DNS traffic to the release.

## Owner actions: Atlas and Render backend

1. **Owner approval required:** create the Atlas production project/cluster and the `reenusri_production` database. Atlas is replica-set compatible, which the backend requires for transactions.
2. Create one non-owner database user with `readWrite` access limited to `reenusri_production`. Keep its password only in Render's secret store as part of `MONGODB_URI`.
3. In Atlas Network Access, allow only Render's documented outbound address range or the specific Render static outbound addresses if that paid option is approved. Do not allow all addresses for launch.
4. In Render, create a new **Web Service** from this repository using the existing `backend/Dockerfile`. Its container command is already `npm run start:api`; do not add a second start command.
5. Let Render provide `PORT`. Set `BACKEND_HOST=0.0.0.0`; leave `BACKEND_PORT` unset unless the selected platform explicitly requires a fixed port, because the backend otherwise uses `PORT`.
6. Set Render health check path to `/health`. After the first protected start, verify HTTP 200 and confirm indexes plus `cms_files.files` and `cms_files.chunks` in Atlas.
7. Use the protected Render shell/job context to run `npm run admin:create` once with temporary `CMS_ADMIN_*` bootstrap variables. Remove `CMS_ADMIN_PASSWORD` immediately after successful creation.

### Express/Render secret names

Set these on Render: `MONGO_API_KEY`, `MONGODB_URI`, `MONGODB_DATABASE=reenusri_production`, `MONGODB_PRODUCTION_DATABASE=reenusri_production`, `MONGO_STAGE=production`, `MONGO_FRONTEND_ORIGIN`, `BACKEND_HOST=0.0.0.0`, `CMS_BACKEND=mongo`, `MEDIA_STORAGE_PROVIDER=gridfs`, `CLOUDINARY_UPLOADS_ENABLED=false`, `NOTIFICATIONS_MODE=off`, and `NOTIFICATION_WORKER_ENABLED=false`.

Use `CMS_ADMIN_EMAIL`, `CMS_ADMIN_PASSWORD`, and `CMS_ADMIN_DISPLAY_NAME` only during the one-time bootstrap. Do not set Cloudinary, email, or WhatsApp provider secrets.

### Render staging backend values

For the approved staging backend `https://reenusri-makeu-staging-backend.onrender.com`, configure `MONGO_STAGE=staging`, `MONGODB_DATABASE=reenusri_staging`, and a staging-only `MONGODB_URI`. Set `MONGODB_PRODUCTION_DATABASE=reenusri_production` so a staging process cannot satisfy the production database-name check. Set `MONGO_FRONTEND_ORIGIN` only after the Vercel staging URL is known. Never use the production Atlas URI or production database user in this service.

## Owner actions: Vercel frontend

1. **Owner approval required for production:** Git deployments are disabled for other branches and enabled for `staging` in `frontend/vercel.json`. Confirm the intended project/team and Vercel root-directory settings before relying on a staging deployment.
2. Create the Vercel project from this repository. Use the repository's default build command, `npm run build`; the runtime start command is managed by Vercel.
3. Set production environment variables: `CMS_BACKEND=mongo`, `DEPLOYMENT_ENV=production`, `SITE_URL`, `MONGO_API_ORIGIN`, `MONGO_PRODUCTION_API_ORIGIN`, and the identical server-only `MONGO_API_KEY` used by Render. Set `NEXT_PUBLIC_WHATSAPP_NUMBER` only after client approval.
4. `MONGO_API_ORIGIN` and `MONGO_PRODUCTION_API_ORIGIN` must both be the final HTTPS Render API origin. `SITE_URL` must be the final HTTPS Vercel/custom-domain origin. The Next.js build rejects incompatible production values.
5. Confirm `/api/health` on the Vercel deployment, then perform the administrator and public smoke checks before assigning the production domain.

Do not put `MONGODB_URI`, `CMS_ADMIN_PASSWORD`, Cloudinary secrets, notification credentials, or `MONGO_API_KEY` in `NEXT_PUBLIC_*` variables. Vercel environment values without that prefix remain server-only.

### Vercel Preview staging values

Configure these values for the Vercel **Preview** environment only:

```text
CMS_BACKEND=mongo
DEPLOYMENT_ENV=staging
SITE_URL=https://<actual-vercel-preview-domain>
MONGO_API_ORIGIN=https://reenusri-makeu-staging-backend.onrender.com
MONGO_STAGING_API_ORIGIN=https://reenusri-makeu-staging-backend.onrender.com
MONGO_PRODUCTION_API_ORIGIN=
MONGO_API_KEY=<same-server-only-staging-key-configured-on-Render>
MEDIA_STORAGE_PROVIDER=gridfs
CLOUDINARY_UPLOADS_ENABLED=false
NOTIFICATIONS_MODE=off
NOTIFICATION_WORKER_ENABLED=false
```

Replace only `SITE_URL` with the actual Preview URL assigned by Vercel. Do not invent a production URL: leave `MONGO_PRODUCTION_API_ORIGIN` blank until an approved HTTPS production API exists. If it is later set, it must differ from the staging API. The staging API must always exactly match `MONGO_STAGING_API_ORIGIN`.

## Live smoke checklist

- `GET /health` on Express returns a successful MongoDB ping.
- `GET /api/health` on Next.js returns successfully.
- A newly created test administrator can sign in, reload `/admin`, open one protected route, sign out, and is denied protected access after sign-out.
- A generated booking and enquiry can be submitted, observed in the administrator interface, then removed according to the approved non-production process.
- A generated GridFS image can upload, render through its authorized path, be replaced and safely removed.
- Public pages load over the canonical HTTPS domain with no mixed content or browser console errors.

## Security and operations

- Require HTTPS. Secure administrator cookies depend on production HTTPS behavior.
- Restrict Express `MONGO_FRONTEND_ORIGIN` to the approved Next.js origin. The API also requires the server-only CMS API key.
- Keep secrets in the host secret manager. Redact API keys, MongoDB connection strings, session tokens and signed-media grants from logs.
- Keep Atlas network access restricted and database privileges least-privilege.
- Monitor `/api/health` for Next.js and `/health` for Express. Alert on authentication spikes, API 5xx responses and MongoDB connectivity failures.
- Take encrypted Atlas backups before releases. Rehearse a restore to a separate database, including GridFS files and chunks, before launch.
- Roll back applications to the last compatible Next.js and Express builds while retaining the current database. Do not roll back by deleting records or GridFS files.

## Release gate

An isolated production-mode test has verified the built application's administrator login, session persistence, protected-route access, logout, and post-logout denial against generated data. The historical development-server failure did not reproduce there, but FIX-AUTH-001 remains open until its development-fixture root cause is identified.

Do not deploy until the final public/mobile browser acceptance, client-content sign-off, owner-controlled Atlas/HTTPS/backup setup, and a conclusive visual-smoke result are recorded as passing. See [CLIENT_CONTENT_APPROVAL_CHECKLIST.md](CLIENT_CONTENT_APPROVAL_CHECKLIST.md).
