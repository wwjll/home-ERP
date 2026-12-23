# AGENTS.md — Home-ERP

## Project

Home-ERP is a small ERP for managing a network of **home warehouses**: partner
households (mainly in North America) that store inventory, receive returns and
forward goods for the business. Initial product domain: CPAP / respiratory
devices and accessories (masks, batteries, humidifiers, nebulizers, etc.).

Status: **local application baseline**. The API and browser app are npm workspaces.

## Working directory

- Repository root: `/home/wwjll/home-ERP` in WSL (Ubuntu 26.04).
  From Windows: `\\wsl.localhost\Ubuntu-26.04\home\wwjll\home-ERP`.
- All coding, builds, tests and commands run inside WSL from the repository root.

## Source of truth

- Requirements: `docs/business/prd.md` (roles, permission matrix, legend and
  the index of requirement files). Each requirement ID lives in exactly one
  file under `docs/business/`, `docs/ui/` or `docs/tech/`; withdrawn IDs are
  in `docs/business/withdrawn.md`.
- Glossary: `docs/business/glossary.md` (use these terms in code and docs)
- Open questions: `docs/business/open-questions.md`
- Deferred work and pending checks: `docs/TODO.md`
- Documentation layout, file purposes and the map from old to new paths:
  `docs/README.md`
- Design: the Design section at the end of each requirement file (UI:
  `docs/ui/style.md`, visual references in `docs/ui/references/`; super admin
  rights: `docs/business/super-admin.md`, accepted)
- Decision history: `docs/history/`. ADRs in `docs/history/adr/` (ADR-0001
  hosting to ADR-0011 email sign-in, all accepted); business decisions in
  `docs/history/decisions.md`
- The PRD is the source of truth for screens and lifecycles. The UI
  prototype `prototypes/ui-v01` was deleted on 2026-12-21.
- Feature specs: `docs/03-specs/NNN-feature-name/` (TBD)
- Seed data (one JSON file per database table, loaded by `npm run seed`):
  `docs/data/test/` (test data, into `.data-test`) and
  `docs/data/real/` (real data, into `.data`, with `SEED_SOURCE=real`).
  The floating debug control (DEV-01) switches between them, and saves and
  resets the data set in use, when `DEBUG_PANEL=1`.

## Code layout

- API routes: `apps/api/src/operations.ts` mounts one route file per domain
  from `apps/api/src/operations/` (`people`, `warehouses`, `products`,
  `stock`, `records`, `audit`). Helpers used by several
  domains, such as record access, import dates and stock line splitting, live
  in `operations/shared.ts`.
- Audit: every business write adds an audit entry in the same batch. Updates
  use `auditUpdate` (or `updatePayload`) from `apps/api/src/database.ts`,
  which stores only the changed fields as `{ field: { from, to } }`;
  creations and deletions use `auditChange` with a snapshot (ADR-0010).
- Browser pages: `apps/web/public/views.js` collects one file per page from
  `apps/web/public/views/`. Formatting, form and table helpers live in
  `views/shared.js`, and the app frame and sign-in screen in `views/shell.js`.
- Read only the files for the domain or page being changed. Use `git diff` to
  review changes.

## Rules for agents

- All project documentation is written in English.
- Do not implement anything that is not covered by an approved spec.
- When requirements change, update the docs first, then the code.
- **Check every requirement change against what exists.** Before building a
  change, search for everything that covers the same role, capability,
  record state or glossary term:
  - the docs: requirement rows, glossary, design documents and ADRs;
  - the code: API checks, the screens that show or hide the action, other
    paths to the same data (for example the database page) and tests.

  Fix every conflict in the same change, in docs, code and tests together.
  Do not leave a conflict for later. If fixing one needs a business decision,
  ask the owner before building. The final report lists each conflict and how
  it was resolved, or says that none were found and what was searched.
- Use glossary terms consistently; do not invent synonyms.
- Record significant technical decisions as ADRs in `docs/history/adr/`, and
  the owner's business decisions in `docs/history/decisions.md`.
- When a screen, navigation or lifecycle transition changes, update the
  requirement rows and the Design sections (`docs/ui/style.md` for screens).

## Tech stack

- Database: SQLite is the only system of record (ADR-0003 and ADR-0006).
- Files: private local storage under `.file/` via `FileStore`, also on the
  deployed server (ADR-0005 and ADR-0006).
- Backend: TypeScript, Hono, Drizzle ORM; multi-row writes go through one
  atomic `db.batch()`; the PWA is rendered on the client, no SSR or Next.js
  (decided, ADR-0002)
- Frontend: `apps/web` (plain JavaScript) is the UI. No rewrite is planned
  (the migration proposal was withdrawn on 2026-12-21).
- Hosting: self-hosted Node + SQLite on the owner's machine, reached through
  a forwarding Worker on `workers.dev` and a Cloudflare Tunnel (accepted,
  ADR-0001)
- Authentication: username + password with backend password hashing
  (ADR-0004), plus an optional verified sign-in email for code sign-in and
  password recovery, sent over Gmail SMTP (ADR-0011).
- AI access: CLI and MCP for Codex, not built yet (AI-01 to AI-06)
- Everything else: TBD (see `docs/tech/`)

## Commands

- Install and run from the repository root: `npm ci`, `npm run owner -- owner`,
  `npm run dev`.
- Verify API and browser source: `npm run check`.
- Everything else: TBD
