# Reenusri Makeup Artist & Tutor

Next.js public website and administrator dashboard backed by an Express CMS, MongoDB and private GridFS media. This repository uses npm workspaces for the frontend, backend and shared domain package.

## Quick start

Requirements: Node.js 22.13+ (or 24+) and npm. Copy `.env.example` to the repository root as `.env.local`; configure the local MongoDB replica set or an isolated development Atlas database and a server-only `MONGO_API_KEY` of at least 32 characters.

```powershell
npm.cmd ci
npm.cmd run dev:db       # optional local MongoDB, needs mongod installed
npm.cmd run dev:api      # Express at http://localhost:4000
npm.cmd run dev          # Next.js at http://localhost:3000
```

The frontend and backend can be started in separate terminals. Admin bootstrap and reset commands are `npm.cmd run admin:create` and `npm.cmd run admin:reset-password`; these operate only on the configured database. Never point local tests at client or production data.

## Quality checks

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:unit
npm.cmd run test:mongo   # disposable local replica set or MONGODB_TEST_URI
npm.cmd run build
npm.cmd run test:e2e:smoke
```

See [MASTER_PROJECT_DOCUMENTATION.md](MASTER_PROJECT_DOCUMENTATION.md) for architecture, workflows, database/API reference, deployment setup, evaluation evidence and known limitations. See [AGENTS.md](AGENTS.md) for repository rules.

Published site copy, photos, offerings, prices and contact details require client approval. Interim content must be labeled. Cloudinary credentials remain server-side; Cloudinary uploads are disabled unless explicitly enabled for an approved release.
