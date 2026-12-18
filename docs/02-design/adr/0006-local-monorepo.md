# ADR-0006: Local Monorepo

- Status: **Accepted**
- Date: 2026-12-03
- Updated: 2026-12-17 (deployment and the new frontend workspace)

## Decision

The first runnable application uses npm workspaces. `apps/api` owns the
TypeScript Hono API, authentication, SQLite migrations and private file storage.
`apps/web` is a client-rendered app served by the same Node process. The browser
uses relative `/api` URLs and an HTTP-only session cookie. The existing static
prototype remains an interaction reference.

Run one Node 24 process per data directory. SQLite is the system of record.
Drizzle batches contain the business changes and their audit entries. Serialize
write operations in the server so dependent reads and writes see a consistent
state. Inventory writes additionally have database constraints.

The first local baseline includes user and warehouse setup, catalog, receiving,
processing pending stock, outbound orders, outbound custom fields, fixed-reward
tasks, request review, settlement lines, attachments and an audit view.
Stock quantities are grouped by warehouse and product. It runs on loopback by
default. Attachments use `FileStore` with a
private disk adapter under `.file/`, locally and on the deployed server. The
owner can export an SQLite snapshot without exporting attachment objects.

## Deployment (2026-12-17)

The deployed server is this same process on the owner's machine (ADR-0001).
It stays on loopback; `cloudflared` is the only way in, and no reverse proxy
such as Caddy is used.

## New frontend workspace (2026-12-17)

The React frontend is built in `online/fe` and served by `apps/api` under
`/online` next to the legacy `apps/web` (`docs/04-migration/02-proposal.md`).
Root `workspaces` add `online/*`. Once the new frontend has replaced the
legacy one, `apps/api` moves to `online/be` and `apps/web` is removed. Only
one backend ever writes to a data set's SQLite file.
