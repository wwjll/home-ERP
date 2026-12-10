# ADR-0002: Backend stack

- Status: **Accepted**
- Date: 2026-11-28
- Updated: 2026-11-29 (client-side rendering; Next.js added to options
  considered)

## Context

- ADR-0001 requires code that runs on both Cloudflare Workers + D1 (option A)
  and Node + SQLite on a VPS (option B) without rewriting business logic.
- Workers free plan: 10 ms CPU per request, so the runtime stack must be light.
- D1 has no interactive transactions. `batch()` runs a list of prepared
  statements as one SQL transaction: if one statement fails, the whole batch
  is rolled back.
- Several operations change many rows and must be atomic: completing an
  outbound order (R34), settling a task with its linked items (R33), and
  writing audit entries with every change (AUD-01).
- The web UI and MCP tools share the same business logic (AI-02).

## Decision

- **Language**: TypeScript.
- **HTTP framework**: Hono. It runs natively on Workers and on Node through
  `@hono/node-server`. One app serves the REST API for the PWA (`/api/*`) and
  the MCP endpoint (`/mcp`).
- **Rendering**: the PWA is rendered on the client and served as static
  assets. The Worker serves the API (`/api/*`) and MCP (`/mcp`). File downloads are streamed (ADR-0005). Server-side rendering is out of scope.
- **Database access**: Drizzle ORM with the SQLite dialect.
  - Option A: `drizzle-orm/d1` on the D1 binding.
  - Option B: `drizzle-orm/libsql` on a local SQLite file.
  - Both drivers run `db.batch()` as one atomic transaction, so write code is
    the same on both.
- **Migrations**: the schema is defined in TypeScript. `drizzle-kit` generates
  plain SQL migration files, which are committed and applied with
  `wrangler d1 migrations apply` (A) or Drizzle's migrator (B). The database
  schema is never changed by hand.

### Code rules

1. Business logic depends only on a Drizzle SQLite database and an explicit
   context (user, roles, channel `web` / `mcp` / `system`, current time). It
   does not use Workers bindings (`env`), the execution context or Node APIs.
2. Platform code is limited to thin entry points: the Worker entry (`fetch` to
   the Hono app, `scheduled` to Cron jobs, the D1 binding) and, if option B is
   chosen, a Node entry (HTTP server, SQLite file, scheduler).
3. REST handlers and MCP tools call the same business functions; the channel
   is recorded in the audit log (AI-04).
4. Every write that touches more than one row, including its audit entries,
   is built as a list of statements and executed as one `db.batch()`. No
   interactive transactions.
5. A batch is prepared before it runs, so rules that a concurrent change could
   break (e.g. a stock line quantity never below zero) are also enforced by
   schema constraints or triggers: a violation fails its statement and rolls
   back the whole batch. Outbox item IDs (OFF-06) are inserted in the same
   batch under a unique constraint, so a retried save cannot apply twice.
6. Request handlers stay light (10 ms CPU). Bulk file cleanup runs in a Cron job (ADR-0005).

## Options considered

- **Kysely** (query builder): good for dynamic queries, but D1 support comes
  from a third-party dialect without a built-in batch API, which rule 4
  depends on.
- **Raw SQL on each platform's client**: the D1 and Node SQLite client APIs
  differ, so the code would not be portable; no typed schema or generated
  migrations.
- **Express / Fastify**: Node only; they do not run on Workers.
- **Next.js** (full-stack React framework):
  - On Workers it runs through an adapter (vinext, in beta, or OpenNext), not
    natively.
  - Server-side rendering runs the Worker on every page view, so page views
    count toward the free-plan request quota. Cloudflare notes that SSR
    requests typically use 10–20 ms CPU, above the 10 ms free-plan limit.
  - Offline use (OFF-01 to OFF-07) is harder: navigation fetches
    server-rendered data, and Server Action IDs change between builds, so
    outbox items replayed after a deployment can fail. The outbox needs a
    stable API.
  - The MCP endpoint (AI-02) and the Cron jobs still need explicit handlers,
    and Next.js has no scheduled handler.
  - Its strengths (SEO, server-rendered first load) do not matter for an app
    that requires login.
  - A static export avoids the server cost but drops Server Actions and route
    handlers, so a separate backend would still be needed.
  - It would suit option B (Node on a VPS), but the stack must fit option A
    first. Hono also leaves the front-end framework open.

## Not decided here

Production front-end framework, request validation library, MCP server and
OAuth libraries (AUTH-03), email sending service (AUTH-01), test tooling and
repository layout. Each gets a later ADR or spec.

## Consequences

- Writes follow one pattern: read, decide, then one atomic batch whose
  constraints re-check the decision. Some business rules live in the schema as
  well as in code.
- Switching to option B means adding the Node entry point and swapping the
  Drizzle driver; business logic and migrations stay unchanged.
- Drizzle-kit migrations are the single source of the database schema.
