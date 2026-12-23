# ADR-0006: Local Monorepo

- Status: **Accepted**
- Date: 2026-12-03
- Updated: 2026-12-17 (deployment and the new frontend workspace)
- Updated: 2026-12-21 (settlement lines removed from the baseline; the
  static prototype `prototypes/ui-v01` deleted; the new frontend workspace
  withdrawn)
- Updated: 2026-12-23 (the backend workspace moved to `online/be`; `apps/api`
  remains as a compatibility copy)
- Updated: 2026-12-23. Only the online workspaces are active. Vite serves the local UI. See [ADR-0015](0015-online-entry-points.md).

## Decision

The first runnable application uses npm workspaces. `online/be` owns the
TypeScript Hono API, authentication, SQLite migrations and private file storage.
`apps/api` remains as a compatibility copy during the workspace migration.
`apps/web` is a client-rendered app served by the same Node process. The browser
uses relative `/api` URLs and an HTTP-only session cookie. The static
prototype served as an interaction reference until it was deleted on
2026-12-21.

Run one Node 24 process per data directory. SQLite is the system of record.
Drizzle batches contain the business changes and their audit entries. Serialize
write operations in the server so dependent reads and writes see a consistent
state. Inventory writes additionally have database constraints.

The first local baseline includes user and warehouse setup, catalog, receiving,
processing pending stock, outbound orders, outbound custom fields, fixed-reward
tasks, request review, attachments and an audit view (settlement lines were
removed on 2026-12-21).
Stock quantities are grouped by warehouse and product. It runs on loopback by
default. Attachments use `FileStore` with a
private disk adapter under `.file/`, locally and on the deployed server. The
owner can export an SQLite snapshot without exporting attachment objects.

## Deployment (2026-12-17)

The deployed server is this same process on the owner's machine (ADR-0001).
It stays on loopback; `cloudflared` is the only way in, and no reverse proxy
such as Caddy is used.

## New frontend workspace (restarted 2026-12-22)

`online/fe` is an additional React + TypeScript + Vite workspace, and
`online/be` is the backend workspace described by ADR-0013. The frontend is
client-rendered, uses the relative `/api` contract through Vite during
development, and is built with a `/online/` base path for a future server
switch. `apps/web` remains the production reference until the new pages have
been compared and verified. The API and its behavior are unchanged.
