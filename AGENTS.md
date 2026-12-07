# Reenusri Makeup Artist & Tutor

This is a live client project for a makeup artist and tutor website. The CMS uses Express and MongoDB. Site copy, imagery, offerings, prices and contact details require client approval before publication. Clearly mark any interim content.

## Architecture

- This npm-workspaces monorepo has `frontend/` (Next.js), `backend/` (Express/MongoDB), and `packages/shared/` (domain types and validators). `CMS_BACKEND=mongo` selects the CMS. Keep MongoDB credentials and integrations in `backend/`. Next.js calls Express from the server, and private media uses expiring GridFS grants. See [MongoDB CMS](docs/MONGODB_CMS.md) and [master documentation](MASTER_PROJECT_DOCUMENTATION.md).

- Use Next.js App Router inside `frontend/src/app`. Keep the public site shell in `(public)`, admin pages in `(admin)/admin`, and HTTP handlers in `api`.
- Use Server Components by default. Limit Client Components to interactive elements that need browser APIs or client state.
- Put shared presentation in `frontend/src/components/ui`, site layout in `frontend/src/components/layout`, frontend modules in `frontend/src/lib`, and cross-workspace types/schemas in `packages/shared/src`.
- Use `@/` inside the frontend and `@reenusri/shared/*` for shared workspace imports. Reuse the Tailwind theme tokens in `frontend/src/app/globals.css`.
- Keep MongoDB collection indexes, validation and atomic CMS mutations in versioned application code. Use public Express reads only for published content and authorized server clients for CMS access.

## Coding standards

- Keep TypeScript strict and use explicit types at shared boundaries. Parse untrusted inputs with Zod when a feature accepts them.
- Use semantic HTML, descriptive link text, visible keyboard focus and mobile-first layouts. Give meaningful images descriptive alternatives and hide decorative icons from assistive technology.
- Keep dependencies focused. Use npm and include `package-lock.json` with dependency changes.

## Security and privacy

- Keep credentials in ignored local environment files or deployment secrets. Commit only blank values or harmless samples to `.env.example`.
- Treat every `NEXT_PUBLIC_*` value as browser-visible. Keep privileged keys server-side and out of logs, screenshots, commits and client bundles.
- Validate inputs at the server boundary and verify active administrator membership on every CMS entry point. Keep customer data private and GridFS/private provider media protected by signed grants.
- Publish client images and testimonials only with approval and the required consent.

## Development workflow

1. Check Git status and the active task scope before editing.
2. Install from the root lockfile with `npm ci`; root scripts start the frontend or backend workspace.
3. Run `npm run lint`, `npm run typecheck` and `npm run build`. Check affected pages with keyboard navigation and at narrow and wide widths when a browser is available.
4. Run `npm run test:mongo` against a disposable MongoDB replica set for Express CMS, session, media and booking changes. Preserve client records and record verified results in `MASTER_PROJECT_DOCUMENTATION.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
