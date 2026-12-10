# ADR-0001: Hosting platform

- Status: **Proposed** (pending the hosting spike)
- Updated: 2026-12-03 (files and backups)
- Date: 2026-11-27
- Updated: 2026-11-28 (one Worker with static assets instead of Pages; see
  ADR-0002 and ADR-0003)
- Updated: 2026-12-02 (users in China use a VPN; start on `workers.dev`
  without a domain; no email sending in v1, see ADR-0004)

## Context

- Very cost-sensitive; target $0/month.
- Users in mainland China and North America; at most ~50 users. Users in
  China use a VPN; direct access from China without one is not required.
- SQLite persistence, file attachments and a remote MCP server for Codex.
- Scheduled jobs include hourly file cleanup.

## Options

### A. Cloudflare free plan (one Worker + D1 + Cron Triggers)

- One Worker serves the web app (PWA) as static assets, the REST API
  (`/api/*`) and the MCP endpoint (`/mcp`). Cloudflare Pages is not used:
  Cloudflare recommends Workers static assets for new projects, and one Worker
  gives one deployment and one origin (no CORS).
- Static asset requests are free and unlimited and do not run Worker code.
  Only `/api/*` and `/mcp` run the Worker (`run_worker_first`), so only they
  count toward the request quota.
- D1 (SQLite-compatible) is the system of record (ADR-0003).
- Cron Triggers in the same Worker run hourly file cleanup.
- Cost: $0 at this scale. The app starts on the free `*.workers.dev` address
  with HTTPS managed by Cloudflare; a custom domain is optional.

### B. Low-cost VPS outside mainland China

- Node server + SQLite file + Litestream replication to R2.
- Choose a location/route that works well from China (e.g. US West with
  China-optimized routing, Hong Kong, Tokyo).
- Cost: about $3–10/month.

## Decision (proposed)

Choose **A**, with **B** as the accepted fallback (owner: "if Cloudflare is not
convenient, just buy a cheap personal VPS"), guarded by:

1. A go/no-go spike before feature work: deploy a minimal Worker on
   `workers.dev` (a static page, username and password sign-in, one API route
   writing one D1 table through a Drizzle batch) and use it for about a week
   from North America and from China through a VPN. The validation project
   also includes the Google Drive spike in ADR-0005.
2. Go criteria (draft): pages and API usable from both places, typical page
   load under ~3 s, MCP works from Codex, requests stay within the free-plan
   CPU limit. If any fails, switch to B.
3. Portable code: a web framework and database layer that run on both Workers
   + D1 and Node + SQLite, so switching to B does not require rewriting
   business logic. Stack and code rules: ADR-0002.

File storage runs through `FileStore`. Google Drive is the v1 candidate (ADR-0005).

No domain is needed to start (see `docs/TODO.md` for when to buy one).

## Consequences and risks

- `workers.dev` is blocked in mainland China, and the free plan has no China
  acceleration: users there need a VPN.
- The installed PWA, saved passwords and sessions are tied to the address.
  Moving from `workers.dev` to a custom domain later means every user re-adds
  the app to the home screen and signs in again, after syncing pending outbox
  items on the old address.
- Serve attachments through the Worker using record-level permissions.
- Workers free plan: 100k Worker requests/day, 10 ms CPU and 50 external
  subrequests per invocation. Resize images on the client and limit cleanup
  to ten files per run (ADR-0005).
- Since 2026-09-01, D1 queries on the free plan fail once daily row read/write
  limits are exceeded. Keep queries indexed and monitor usage; Workers Paid is
  the fallback.
- D1 backups use Time Travel and daily owner-local SQL exports (ADR-0005).
- No email is sent in v1 (ADR-0004). Email binding will need a sending
  service and, for good delivery, a domain.
- Exact D1 free-tier limits are to be confirmed against official
  pricing pages during the spike.
