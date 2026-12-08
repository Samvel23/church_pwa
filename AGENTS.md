<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project Engineering Rules

- **Language & Types:** Write strict TypeScript across UI and server code. Avoid `any`; keep types clear and minimal.
- **Functions:** Prefer arrow functions (`const fn = (...) => ...`) everywhere possible instead of `function` declarations.
- **Styling:** Use `.scss` for global styles/variables and `.module.scss` for component styles. Do not use Tailwind CSS or inline style objects for layout/theme styling.
- **Folder Structure (Atomic Design):**
  - `src/components/atoms/`
  - `src/components/molecules/`
  - `src/components/organisms/`
  - `src/components/templates/`
  - `app/`, `db/migrations/`, `scripts/`, `src/db/`, `src/lib/`, `src/types/`, `src/styles/`
- **Simplicity & Self-Review:** Write the least code needed to solve the task cleanly—no over-engineering, premature abstractions, or unused helpers. Before finishing any task, review every created or modified file at least twice and trim unnecessary complexity.

## Security Standards (Mandatory)

- **Server-Side Enforcement:** Never rely on client-side checks or hidden UI. Verify authentication, `approved === true`, `disabled === false`, and role permissions (`superadmin` > `admin` > `member`) inside every Server Action and Route Handler before reading or mutating data. Use `src/lib/permissions.ts` as the central permission matrix.
- **SQL & Input Safety:** Use parameterized PostgreSQL queries (`$1, $2...`) exclusively—never interpolate strings into SQL. Validate and length-limit all external inputs with `zod` on the server.
- **Authentication & Sessions:** Hash passwords with `node:crypto` (`scrypt` + random per-user salt) and compare secrets/tokens with `timingSafeEqual`. Store session tokens in `HttpOnly`, `Secure` (in production), `SameSite=Lax` cookies; store only hashed session/invite tokens in PostgreSQL.
- **Abuse & Origin Protection:** Verify `Origin`/`Host` headers on mutating API routes, rate-limit login and invite-redemption attempts, never leak stack traces or internal errors to clients, and never expose private keys/secrets in `NEXT_PUBLIC_*` variables.

## Database migrations and administration

- `db/migrations/` is the source of truth for database schema changes. Do not edit or recreate an ad-hoc schema file; add a numbered SQL migration and run `npm run migrate`.
- Migrations are checksum-verified and protected by a PostgreSQL advisory lock. Never change an applied migration.
- Create or promote a superadmin only with `npm run create-superadmin`. Use `SUPERADMIN_NAME`, `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, and, for non-interactive promotion of an existing account, `SUPERADMIN_CONFIRM_PROMOTION` set to the exact email.
- Run the role and display-name tests with `npm test`.
- The `/developer` route is superadmin-only. Guard page data and every server action with `can(actor, "developer:access")`; return 404 for all other account states. Developer mutations require the same-origin check, the stricter developer rate limit, and an audit-log entry. Never expose secret values, emails, SQL execution, shell access, or file browsing in developer tools.
- Keep developer diagnostics read-only except for explicit, confirmed maintenance actions. Render environment configuration as set/missing booleans only. Add developer UI strings to both i18n dictionaries and `docs/translations-review.md`; use existing design tokens and components.
