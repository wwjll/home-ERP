# Backup

> Part of the PRD ([`../business/prd.md`](../business/prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| BKP-02 | Local database backups are SQLite snapshots under `.file/db_cp/`, per data set, under a storage cap: 100 MB, 500 MB (default), 1 GB or no limit. After each backup the oldest are deleted until the rest fit; the newest is always kept. Lowering the cap asks for confirmation like FILE-07. | Must | Agreed | Implemented |
| BKP-03 | The deployed server keeps the same local snapshots (BKP-02, BKP-04). Rehearse restoring a snapshot and the attachment folder on a spare copy before go-live. Off-site copies are deferred (`docs/TODO.md`). | Must | Agreed | Partial |
| BKP-04 | Admins choose how often the database is backed up, per data set: **on change** (once 10 minutes pass with no further change), **daily** (03:00 server time) or **weekly** (Sunday 03:00). Daily and weekly skip a run when nothing changed since the last backup. A change is any audited change except acting as a partner and backup actions. Admins can also back up at once. | Must | Agreed | Implemented |
| BKP-05 | Every signed-in user sees the backup list on Files · Backup (partners see only that tab). Super admins and admins download the full snapshot as `.sqlite`, password hashes and the audit log included, because a restore needs all of it. A partner downloads a JSON file with their own part of that snapshot: their account without password or sign-in fields, their warehouses with the receipts (each with its products and quantities, RCV-02), processing and stock lines there, their outbound orders, tasks and requests with the custom field values and file metadata they may see, the catalog and the custom fields they may see. It has no audit entries (AUD-03). An admin acting as a partner gets the partner's file. Manual backups, downloads and cap deletions are audited. | Must | Agreed | Implemented |

Database exports include file metadata. Uploaded objects are outside backup scope. See ADR-0005.
