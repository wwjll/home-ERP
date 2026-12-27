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
  hosting to ADR-0017 partner cash ledger, all accepted); business decisions in
  `docs/history/decisions.md`
- The PRD is the source of truth for screens and lifecycles. The UI
  prototype `prototypes/ui-v01` was deleted on 2026-12-21.
- Feature specs: `docs/03-specs/NNN-feature-name/` (TBD)
- The only persistent business database is `.data/home-erp.sqlite` (ADR-0014).
  Keep private uploads in `.file/attachments/real/` and snapshots in
  `.file/db_cp/`. There are no JSON seed files or database reset controls.
  Keep reusable manual preview data in the ignored `.date-test/` directory.
  Automated tests use their own temporary databases. Never run write tests on the working database.

## Code layout

- API routes: `online/be/src/operations.ts` mounts one route file per domain
  from `online/be/src/operations/` (`people`, `warehouses`, `products`,
  `stock`, `settlements`, `records`, `audit`). `app.ts` mounts `operations/transactions.ts`
  with the private file store. `operations/cash.ts` shares pricing, posting and
  balance queries with settlements. Helpers used by several domains, such as
  record access, import dates and stock line splitting, live in
  `operations/shared.ts`. The original `apps/` tree is available in Git
  history at `71f36f6`. Use only the online workspaces (ADR-0015).
- Audit: every business write adds an audit entry in the same batch. Updates
  use `auditUpdate` (or `updatePayload`) from `online/be/src/database.ts`,
  which stores only the changed fields as `{ field: { from, to } }`;
  creations and deletions use `auditChange` with a snapshot (ADR-0010).
- Browser workspace: `online/fe/src/` holds the React entry point, TanStack
  providers, API adapters and application shell. Pages live in `modules/`,
  handlers in `actions/`, common controls in `shared/` and the layout in
  `components/Layout.tsx`. Preserve the established interface (UI-01 to UI-07).
- Read only the files for the domain or page being changed. Use `git diff` to
  review changes.

## Rules for agents

- Use English for project documentation, identifiers, code comments, test
  descriptions, commit subjects and bodies, pull requests and release notes.
  Preserve localized UI strings (UI-04), user data and verbatim source material.
  Conversations may use the user's preferred language.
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
- Backend: `online/be` is the only API workspace (ADR-0015).
- Frontend: `online/fe` is the React + TypeScript + Vite client-rendered UI.
  TanStack Router, Query, Form and Table provide the application primitives.
  The database viewer continues to use Tabulator (ADR-0007), and Overview
  continues to use Mapbox (ADR-0009). The client owns both dependencies.
- Hosting: self-hosted Node + SQLite on the owner's machine, reached through
  a forwarding Worker on `workers.dev` and a Cloudflare Tunnel (accepted,
  ADR-0001)
- Authentication: username + password with backend password hashing
  (ADR-0004), plus an optional verified sign-in email for code sign-in and
  password recovery, sent over Gmail SMTP (ADR-0011).
- AI access: CLI and MCP for Codex, not built yet (AI-01 to AI-06)
- Everything else: TBD (see `docs/tech/`)

## Commands

- Install from the repository root with `npm ci`. Use `npm run owner -- owner` on first setup only.
- Start the API with `npm start` or use `npm run dev` for watch mode.
- Start Vite with `npm run dev:fe` in a second terminal. The local API root
  redirects to port 5174 at `/online/`. Vite proxies `/api` to
  `VITE_API_TARGET`, defaulting to `http://127.0.0.1:3000`.
- Use `npm test` for isolated backend tests. Run the local preview with
  `npm run start:preview` and `npm run dev:fe:preview` in separate terminals.
  These use `.date-test/`, API port 3100, Vite port 5175 and disabled SMTP.
- Build rules reserve `dist/be` and `dist/fe` under the repository root. Runtime data stays outside
  `dist` and is never overwritten by deployment.
- Verify API and browser source: `npm run check`.
- Everything else: TBD
