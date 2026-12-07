# Reenusri Makeup Artist & Tutor

Next.js public website and admin dashboard with an Express and MongoDB CMS.

## Quick start

Requirements: Node.js 22.13+ or 24+, npm, and MongoDB Atlas or a local replica set. Copy `.env.example` to `.env.local`, configure the isolated development database and server-only API key, then run:

```powershell
npm ci
npm run dev:db       # optional when using an isolated Atlas replica set
npm run dev:api      # terminal 1
npm run dev          # terminal 2
```

Create an initial administrator from a trusted terminal with `npm run admin:create`. Open `http://localhost:3000` or `/admin/login`. Never run development seeding against staging or production.

See [MASTER_PROJECT_DOCUMENTATION.md](MASTER_PROJECT_DOCUMENTATION.md) for architecture, workflows, security, testing, deployment and known limitations.
