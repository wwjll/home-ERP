# ADR-0003: System of Record

- Status: **Accepted**
- Date: 2026-11-28
- Updated: 2026-12-03. ADR-0005 supersedes the original Feishu mirror and document decisions.
- Updated: 2026-12-17. The database is a local SQLite file on the
  self-hosted server (ADR-0001); D1 applies only if hosting moves to Workers.

## Decision

SQLite is the only system of record: a local file on the server, one per
data set (ADR-0006). All ERP writes and reads use SQLite. ADR-0005 governs
files, reference documents and backups.

## Options Considered (Historical)

### A. Feishu Bitable as the system of record (rejected)

- No atomic writes across several records and tables: a failure halfway
  through completing an outbound order would leave stock and the audit log
  inconsistent.
- Per-app and per-endpoint rate limits (some Bitable endpoints allow about
  10 requests per second) and write conflicts on concurrent writes to one
  table. Up to ~50 users, MCP and outbox retries would hit them.
- Anyone with edit access to the base can change data directly, bypassing
  permissions, record locks and the append-only audit log.
- Every request would call the Feishu API from Cloudflare's edge: added
  cross-region latency, and the limit of 50 external subrequests per
  invocation constrains pages that read several tables.
- The mirror could no longer serve as the backup, so a separate backup would
  be needed.
- The monthly API quota is not the blocker: the free plan reportedly allows
  1,000,000 calls per month since March 2026 (to confirm in Feishu's
  documentation).

### B. JSON files (rejected)

- Workers have no writable file system, so JSON would live in KV or R2.
- KV is eventually consistent and allows about 1,000 writes per day on the
  free plan.
- Rewriting a whole document on each save loses concurrent updates, and there
  are no queries or indexes.

### C. SQLite (D1) with a Feishu mirror (original decision)

Meets the atomicity, audit and access-control requirements and keeps the v1
backup plan.

## Consequences

Business data and file metadata live in SQLite. External file storage has no authority over ERP records.
