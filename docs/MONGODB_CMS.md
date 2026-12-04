# Express and MongoDB CMS

The public site and administrator dashboard use the existing Next.js, React and Tailwind application. Express handles MongoDB access, administrator sessions, content, submissions and GridFS media. The Next.js server uses a MongoDB CMS client to call Express.

## Local setup

1. Run `npm ci` from the project root.
2. Run `npm run dev:db` for a dedicated local MongoDB replica set. With `mongod` installed outside your PATH, set `MONGO_LOCAL_BINARY` to its executable path first. The command starts a loopback database in the ignored `.data/mongodb` directory on port 37426 and creates `.env.local` if absent. Use this database for development with synthetic data. If using Atlas or an existing replica set, select a dedicated development database and skip `dev:db`. The API checks the topology because booking and content writes use transactions.
3. Create an ignored `.env.local` from `.env.example` if you do not already have one. Set the values below. Supply the connection URI and a randomly generated API key through the private file. Generate a key locally with Node using `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.

| Name | Local value or purpose |
| --- | --- |
| `CMS_BACKEND` | `mongo` |
| `MONGO_API_ORIGIN` | `http://127.0.0.1:4000` |
| `MONGO_API_KEY` | Same generated server secret for Next.js and Express |
| `MONGODB_URI` | Connection string for the approved isolated replica set or Atlas database |
| `MONGODB_DATABASE` | `reenusri_dev` |
| `MONGO_STAGE` | `local` |
| `MONGO_FRONTEND_ORIGIN` | `http://localhost:3000` |
| `NOTIFICATIONS_MODE` | `off` |

4. Provision your first administrator from a trusted terminal. Enter your authorized email and name, then choose and confirm a password of 12–72 bytes. The prompts keep the password hidden as you type.

```powershell
npm.cmd run admin:create
```

To populate a local development database with clearly marked fictional records for every main CMS workflow, run:

```powershell
npm.cmd run seed:demo
```

The command only runs when `MONGO_STAGE=local`. It is idempotent and adds only records marked as demo content. It never replaces existing records, except that it fills blank homepage and website-settings text fields with sample copy. Do not run it against client, staging or production data.

5. Run `npm run dev:api` and `npm run dev` in separate terminals. Open the **Admin Dashboard** link in the public footer or go to `http://localhost:3000/admin/login`. Enter the administrator credentials you provisioned. The Express health endpoint is `http://127.0.0.1:4000/health` and the frontend health endpoint is `http://localhost:3000/api/health`.

If port 3000 is occupied, use `npm run dev -- --hostname 127.0.0.1 --port 3100`. Set `MONGO_FRONTEND_ORIGIN=http://127.0.0.1:3100` and restart Express. Use that exact origin when opening the site and uploading media.

When running a production build locally with `npm run start`, open the dashboard on the computer running the site using the configured loopback address. For admin access from another device, serve the site over HTTPS. A plain HTTP network address cannot store the secure admin session cookie.

The LAN sign-in page detects this condition and links to the configured local administrator address. Use that link only on the computer running the site. A browser on another device needs the HTTPS deployment URL.

The administrator can change their password from the profile page. For recovery, an authorized operator can run `npm run admin:reset-password` and enter the account email and new password. Password changes revoke sessions. Public sign-up is unavailable.

To see both password entries while typing in a private terminal, run `npm run admin:reset-password -- --show-password`. The default prompt hides them.

## Separate deployment

Deploy Next.js and Express from the same reviewed Git commit. For Express, build the supplied container from the repository root with `docker build -f backend/Dockerfile -t reenusri-api .`. A Node.js host can run `npm ci --omit=dev` and `npm run start:api`. Set the service bind address and port to match the host and check `/health`.

- Set `CMS_BACKEND=mongo` and `NOTIFICATIONS_MODE=off` on the Next.js host. Give it the approved HTTPS `SITE_URL`, HTTPS `MONGO_API_ORIGIN`, `MONGO_PRODUCTION_API_ORIGIN`, `MONGO_API_KEY` and matching `DEPLOYMENT_ENV`. Provide these at build and runtime so the content security policy uses the correct API origin.
- On Express set `MONGODB_URI`, `MONGODB_DATABASE`, `MONGODB_PRODUCTION_DATABASE`, `MONGO_STAGE`, the exact HTTPS `MONGO_FRONTEND_ORIGIN` and the matching `MONGO_API_KEY`. Keep network access limited to the approved topology. The browser uses the Express origin only for time-limited media grants. Use private credentials and distinct keys and MongoDB databases across environments.
- Configure the HTTPS proxy to accept the configured media upload size on the signed upload routes. Redact token query strings and authorization headers from host, proxy and application logs. Include GridFS collections and objects in the database backup and restore drill.
- Require GitHub CI and a protected staging browser check before promotion. Verify anonymous media access, authenticated uploads, protected admin navigation, booking concurrency and recovery. Record sign-off and the rollback snapshot in the [go-live checklist](GO_LIVE_CHECKLIST.md).

## Existing records and cutover

A fresh database gets settings and editable homepage section records. Confirm which approved content and records need to move from the old CMS. Export them to a restricted location and rehearse the conversion in staging. Preserve record IDs, publication and consent state, relationships, booking references and media paths. Validate the converted records and copy referenced media into GridFS before switching traffic. Provision fresh administrator credentials in MongoDB.

Keep a verified source backup and compare counts and sampled records before and after the rehearsal. Pause customer writes during final transfer to avoid losing new submissions. Keep the last compatible deployment and its database available through acceptance. A rollback after writes have resumed requires reconciling new records before restoring traffic.

The MongoDB CMS plugs into the existing dashboards for in-app intake notifications. External email and WhatsApp delivery and automated reminders require separate migration and approval.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:mongo` and `npm run build`. GitHub CI starts a short-lived replica set for the MongoDB suite. Locally, set `MONGO_TEST_BINARY` to your `mongod` executable to start the isolated test process automatically, or set `MONGODB_TEST_URI` to an isolated loopback replica set. The suite creates and drops a disposable database with a generated name.

For the browser check, run `npm run build` first, install Playwright Chromium, set `MONGO_TEST_BROWSER=1`, and rerun the MongoDB suite.
