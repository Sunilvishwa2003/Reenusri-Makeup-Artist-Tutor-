# Reenusri Makeup Artist & Tutor

This is a live client project for a makeup artist and tutor website. DEV-001 covers project initialization. Site copy, imagery, offerings, prices and contact details require client approval before publication. Clearly mark any interim content.

## Architecture

- Use Next.js App Router inside `src/app`. Keep the public site shell in `(public)`, admin pages in `(admin)/admin`, and HTTP handlers in `api`.
- Use Server Components by default. Limit Client Components to interactive elements that need browser APIs or client state.
- Put shared presentation in `src/components/ui`, site layout in `src/components/layout`, shared types in `src/types`, and reusable schemas and utilities in `src/lib/validation` and `src/lib/utils`.
- Use `@/` for imports across source areas. Reuse the Tailwind theme tokens in `src/app/globals.css`.

## Coding standards

- Keep TypeScript strict and use explicit types at shared boundaries. Parse untrusted inputs with Zod when a feature accepts them.
- Use semantic HTML, descriptive link text, visible keyboard focus and mobile-first layouts. Give meaningful images descriptive alternatives and hide decorative icons from assistive technology.
- Keep dependencies focused. Use npm and include `package-lock.json` with dependency changes.

## Security and privacy

- Keep credentials in ignored local environment files or deployment secrets. Commit only blank values or harmless samples to `.env.example`.
- Treat every `NEXT_PUBLIC_*` value as browser-visible. Keep privileged keys server-side and out of logs, screenshots, commits and client bundles.
- When integration work is approved, validate inputs at the server boundary and enforce access controls and least privilege in route handlers and Supabase policies.
- Publish client images and testimonials only with approval and the required consent.

## Development workflow

1. Check Git status and the active task scope before editing.
2. Install from the lockfile with `npm ci` and use `npm run dev` for local work.
3. Run `npm run lint`, `npm run typecheck` and `npm run build`. Check affected pages with keyboard navigation and at narrow and wide widths when a browser is available.
4. Record completed tasks and verification outcomes in `docs/DEVELOPMENT_LOG.md`. Keep database, authentication, business logic and admin implementation for their approved phases.
