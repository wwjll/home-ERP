# ADR-0012: Frontend stack and coexistence

- Status: **Accepted**
- Updated: 2026-12-23. [ADR-0014](0014-single-database.md) retires separate development data sets, JSON seeds and the debug panel.
- Date: 2026-12-22
- Updated: 2026-12-23. The online client replaces the original frontend. See [ADR-0015](0015-online-entry-points.md).

## Decision

Build the new client-rendered browser application in `online/fe` with React,
TypeScript and Vite. TanStack Router handles hash-compatible navigation,
TanStack Query owns server state and cache invalidation, TanStack Form owns
form state and validation, and TanStack Table provides business list tables.
The database viewer continues to use Tabulator under ADR-0007. The Overview
map continues to use Mapbox under ADR-0009.

Vite proxies `/api` with `changeOrigin: false` and defaults to
`http://127.0.0.1:3000`; frontend development uses port 3100 and `.data-fe`.
The build base is `/online/`. The API contract and `apps/api` behavior are
unchanged. `apps/web` remains the production reference until all pages,
roles, permissions and interactions have been compared.

## Consequences

- The two frontends can run side by side against the same backend.
- The new application packages its dependencies, including Tabulator and
  Mapbox, instead of relying on backend vendor paths.
- The old frontend may receive fixes while the migration is in progress, so
  the final comparison must include uncommitted changes in `apps/web`.
- No server cutover, deletion of `apps/web`, CLI work or MCP work is part of
  this decision.
