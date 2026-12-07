# Git and continuous integration

## Workspace model

The root `package.json` defines npm workspaces for `frontend`, `backend` and `packages/shared`. Install with `npm ci` from the repository root and commit the root `package-lock.json` whenever dependency manifests change. Root scripts forward into workspace commands. CI must use the committed lockfile and must never receive production or client database credentials.

## GitHub Actions

`.github/workflows/ci.yml` uses Node 24 on pull requests, `main` and `staging`. It runs lint, frontend/backend typechecking, unit tests, MongoDB integration tests on an ephemeral replica set, a production frontend build, and an independent Chromium smoke fixture. The MongoDB test URI points at the workflow's disposable loopback database. Cloudinary asset tests are excluded from normal CI because they need separately approved provider credentials and create/delete an external asset.

Run the same checks locally from the root:

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:unit
npm.cmd run test:mongo
npm.cmd run build
npm.cmd run test:e2e:smoke
```

The full CMS/visual browser fixtures require local `mongod` and Playwright browser setup. Keep `MONGO_TEST_BINARY` pointed to a local binary and use only the fixture's generated disposable databases. Do not use an Atlas client or production URI.

## Deployment boundaries

The workflow validates source only; it does not deploy. Vercel configuration is in [`frontend/vercel.json`](../frontend/vercel.json), and the Vercel project Root Directory must be `frontend` with source outside the root enabled for `packages/shared`. Render builds from the repository root using [`backend/Dockerfile`](../backend/Dockerfile). Platform settings and secrets are not managed or changed by CI. See [master project documentation](../MASTER_PROJECT_DOCUMENTATION.md) for deployment and release gates.
