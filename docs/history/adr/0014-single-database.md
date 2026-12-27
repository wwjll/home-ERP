# ADR-0014: One persistent SQLite database

- Status: **Accepted**
- Date: 2026-12-23
- Updated: 2026-12-26. The local manual preview can reuse `.date-test/`.
- Updated: 2026-12-23. The compatibility code and its reset command were removed with `apps/` (ADR-0015).

## Decision

The one working database is `.data/home-erp.sqlite` in WSL. The online
backend applies schema migrations on opening the database. The manual preview can keep
disposable local data in `.date-test/` across restarts. It runs on a
separate port with its own SQLite database, attachments and snapshots.
Keep preview data out of Git and deployments. SQLite remains authoritative
without a parallel JSON copy. This supersedes the
data switching and seed tooling described in ADRs 0012 and 0013.

Automated tests create their own temporary databases and remove them on exit.
Keep the existing `.file/attachments/real/` layout and `home-erp-real-`
snapshot prefix so that previous uploads and backups remain accessible.
BKP-05 now limits snapshot downloads and deletion to the super admin.

## Consequences

There is no seed command or application control for switching, saving or
resetting data. The retained compatibility code must run with its debug
panel disabled. Its reset command deletes the database before loading files
which are no longer available.

The owner may maintain data directly in SQLite. Direct edits bypass application
validation, audit events and audit-based backup scheduling. Take a snapshot
before a manual correction and another afterwards. Back up attachment bytes
separately. The application database viewer remains read-only (SUP-07).
