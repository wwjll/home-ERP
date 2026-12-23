# ADR-0015: Online application entry points

- Status: **Accepted**
- Date: 2026-12-23
- Updated: 2026-12-23. The owner superseded the retention decision below.
  Remove `apps/` from the working tree and use `71f36f6:apps` in Git for historical comparisons.

## Decision

Use only `online/be` and `online/fe` in the npm workspace, root commands
and running application. Keep `apps/` on disk for reference. This ends the
coexistence period in ADRs 0006, 0012 and 0013. The API stops serving the
old UI and both vendor directories. The frontend imports Tabulator and
Mapbox directly from its own npm dependencies (ADRs 0007 and 0009).

For local development, run `npm start` for the API on port 3000 and
`npm run dev:fe` for Vite on port 5174. The loopback API redirects browser
entry URLs to Vite at `/online/`. This keeps existing bookmarks and email
confirmation fragments working. Vite proxies `/api` with the original Host
header. Use a separate Vite port and API target for isolated tests.

## Consequences

Both processes must be running to use the local UI. A non-default API
port requires an explicit `VITE_PORT` to enable the redirect, so isolated
servers do not send users to the working frontend. Public hosting remains
a separate deployment step. Local startup neither builds nor reads
`dist/`. Runtime storage and migrations are unchanged (ADR-0014).
