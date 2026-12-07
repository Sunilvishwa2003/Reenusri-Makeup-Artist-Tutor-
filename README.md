# Reenusri Makeup Artist & Tutor

Professional website and private content-management dashboard for a makeup artist and training academy.

The application uses Next.js for the public website and dashboard, Express for the CMS API, MongoDB for content and customer data, GridFS for current media, and optional Cloudinary delivery. Cloudinary uploads are disabled by default and must remain disabled until the security and integration checklist is approved.

## Requirements

- Node.js 22.13+ or 24+
- MongoDB replica set or MongoDB Atlas; standalone MongoDB is not supported because content and booking writes use transactions
- npm

## Local setup

1. Copy `.env.example` to `.env.local` and set the MongoDB/Express values. Keep `MONGO_API_KEY` server-only and at least 32 characters.
2. Start a local replica set with `npm run dev:db`, or use an isolated Atlas development database.
3. Start the Express API in one terminal:

   ```powershell
   npm.cmd run dev:api
   ```

4. Start Next.js in a second terminal:

   ```powershell
   npm.cmd run dev
   ```

5. Create the first administrator:

   ```powershell
   npm.cmd run admin:create
   ```

Open `http://localhost:3000` for the website and `http://localhost:3000/admin/login` for the dashboard.

## Quality checks

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run test:unit
npm.cmd run test:mongo
npm.cmd run build
```

`test:mongo` requires a disposable loopback MongoDB replica set. Provide `MONGO_TEST_BINARY` pointing to `mongod`, or an isolated `MONGODB_TEST_URI`; never point it at client data.

## Project structure

| Location | Purpose |
| --- | --- |
| `src/app/(public)` | Public website routes and layout |
| `src/app/(admin)/admin` | Administrator login and protected dashboard |
| `src/app/api` | Next.js health and media route handlers |
| `src/components` | Reusable UI, layout, business and CMS components |
| `src/lib` | CMS client, validation, actions and domain utilities |
| `backend` | Express API, MongoDB access, authentication and media lifecycle |
| `tests/mongo` | MongoDB/Express integration tests |
| `docs/MONGODB_CMS.md` | MongoDB CMS setup and operational notes |

Use only client-approved business details, prices, testimonials and media in published content. See [AGENTS.md](AGENTS.md) for project rules.
