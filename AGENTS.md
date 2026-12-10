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

- Vision: `docs/00-vision.md`
- Requirements: `docs/01-requirements/prd.md`
- Glossary: `docs/01-requirements/glossary.md` (use these terms in code and docs)
- Open questions: `docs/01-requirements/open-questions.md`
- Deferred work and pending checks: `docs/TODO.md`
- Design and ADRs: `docs/02-design/` (ADR-0001 hosting: proposed;
  ADR-0002 backend stack, ADR-0003 system of record and ADR-0004
  authentication, ADR-0005 files and backups, ADR-0006 local monorepo and
  ADR-0007 data grid: accepted; UI: `ui.md`; super admin rights:
  `super-admin.md`, accepted)
- Interaction states and flows (generated, do not edit by hand): `docs/02-design/interaction-map.md`
- UI prototype (static, not production code): `prototypes/ui-v01/index.html`
  - Screens, navigations and record lifecycles are defined in
    `prototypes/ui-v01/js/machines.js`; it is the source of the interaction documentation.
- Feature specs: `docs/03-specs/NNN-feature-name/` (TBD)
- Test data (JSON, loaded by `npm run seed`): `docs/03-data/json/`.
  `docs/03-data/sql/` is reserved for SQL versions of the data.

## Code layout

- API routes: `apps/api/src/operations.ts` mounts one route file per domain
  from `apps/api/src/operations/` (`people`, `warehouses`, `products`,
  `stock`, `records`, `settlements`, `audit`). Helpers used by several
  domains, such as record access, import dates and stock line splitting, live
  in `operations/shared.ts`.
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
- Files: private disk storage for local use and Google Drive via `FileStore`
  (ADR-0005 and ADR-0006).
- Backend: TypeScript, Hono, Drizzle ORM; multi-row writes go through one
  atomic `db.batch()`; the PWA is rendered on the client, no SSR or Next.js
  (decided, ADR-0002)
- Hosting: one Cloudflare Worker on `workers.dev` serving static assets, API,
  MCP and Cron jobs, with D1 (proposed, see ADR-0001)
- Authentication: username + password with backend password hashing. Email
  binding is deferred (ADR-0004).
- AI access: remote MCP server for Codex (agreed)
- Everything else: TBD (see `docs/02-design/`)

## Commands

- Install and run from the repository root: `npm ci`, `npm run owner -- owner`,
  `npm run dev`.
- Verify API and browser source: `npm run check`.
- Regenerate the interaction documentation (repo root):
  `node prototypes/ui-v01/tools/gen-interaction-map.js`
- Everything else: TBD
