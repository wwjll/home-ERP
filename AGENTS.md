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

- Requirements: `docs/01-requirements/prd.md`
- Glossary: `docs/01-requirements/glossary.md` (use these terms in code and docs)
- Open questions: `docs/01-requirements/open-questions.md`
- Deferred work and pending checks: `docs/TODO.md`
- Design and ADRs: `docs/02-design/` (ADR-0001 hosting: proposed;
  ADR-0002 backend stack, ADR-0003 system of record and ADR-0004
  authentication, ADR-0005 files and backups, ADR-0006 local monorepo,
  ADR-0007 data grid, ADR-0008 shipping plans and ADR-0009 overview map: accepted; UI: `ui.md`; super admin rights:
  `super-admin.md`, accepted)
- Interaction states and flows (generated, do not edit by hand): `docs/02-design/interaction-map.md`
- UI prototype (static, not production code): `prototypes/ui-v01/index.html`
  - Screens, navigations and record lifecycles are defined in
    `prototypes/ui-v01/js/machines.js`; it is the source of the interaction documentation.
- Feature specs: `docs/03-specs/NNN-feature-name/` (TBD)
- Seed data (one JSON file per database table, loaded by `npm run seed`):
  `docs/03-data/test/` (test data, into `.data-test`) and
  `docs/03-data/real/` (real data, into `.data`, with `SEED_SOURCE=real`).
  The floating debug control (DEV-01) switches between them, and saves and
  resets the data set in use, when `DEBUG_PANEL=1`.

## Code layout

- API routes: `apps/api/src/operations.ts` mounts one route file per domain
  from `apps/api/src/operations/` (`people`, `warehouses`, `products`,
  `stock`, `records`, `settlements`, `audit`). Helpers used by several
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
- Use glossary terms consistently; do not invent synonyms.
- Record significant technical decisions as ADRs in `docs/02-design/adr/`.
- When a screen, navigation or lifecycle transition changes, update
  `prototypes/ui-v01/js/machines.js` and regenerate the interaction documentation.
  Keep business transitions and permissions current. The visual System Flow
  Overview is frozen beyond maintenance fixes (see `docs/TODO.md`).

## Tech stack

- Database: SQLite is the only system of record (ADR-0003 and ADR-0006).
- Files: private local storage under `.file/` via `FileStore`, also on the
  deployed server (ADR-0005 and ADR-0006).
- Backend: TypeScript, Hono, Drizzle ORM; multi-row writes go through one
  atomic `db.batch()`; the PWA is rendered on the client, no SSR or Next.js
  (decided, ADR-0002)
- Frontend: `apps/web` (plain JavaScript) is the current UI. A React rewrite in
  `online/fe`, served under `/online`, follows
  `docs/04-migration/02-proposal.md`; once it starts, `apps/web` takes bug
  fixes only.
- Hosting: self-hosted Node + SQLite on the owner's machine, reached through
  a forwarding Worker on `workers.dev` and a Cloudflare Tunnel (accepted,
  ADR-0001)
- Authentication: username + password with backend password hashing
  (ADR-0004), plus an optional verified sign-in email for code sign-in and
  password recovery, sent over Gmail SMTP (ADR-0011).
- AI access: CLI and MCP for Codex, deferred until the frontend migration is
  done (`docs/04-migration/02-proposal.md`)
- Everything else: TBD (see `docs/02-design/`)

## Commands

- Install and run from the repository root: `npm ci`, `npm run owner -- owner`,
  `npm run dev`.
- Verify API and browser source: `npm run check`.
- Regenerate the interaction documentation (repo root):
  `node prototypes/ui-v01/tools/gen-interaction-map.js`
- Everything else: TBD
