# ADR-0006: Local Monorepo

- Status: **Accepted**
- Date: 2026-12-03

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
private disk adapter for local use and an opt-in Google Drive adapter.
The application uses the same API and permissions with either adapter. The
owner can export an SQLite snapshot without exporting attachment objects.
