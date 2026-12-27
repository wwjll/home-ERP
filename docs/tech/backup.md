# Backup

> Part of the PRD ([`../business/prd.md`](../business/prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| BKP-02 | Local database backups are SQLite snapshots under `.file/db_cp/` with a storage cap: 100 MB, 500 MB (default), 1 GB or no limit. Automatic cleanup deletes the oldest snapshots until the rest fit and always keeps the newest. Lowering the cap asks for confirmation like FILE-07. | Must | Agreed | Implemented |
| BKP-03 | The deployed server keeps the same local snapshots (BKP-02, BKP-04). Rehearse restoring a snapshot and the attachment folder on a spare copy before go-live. Off-site copies are deferred (`docs/TODO.md`). | Must | Agreed | Partial |
| BKP-04 | Admins choose how often the database is backed up: **on change** (once 10 minutes pass with no further change), **daily** (03:00 server time) or **weekly** (Sunday 03:00). The server checks on startup and every minute. Daily and weekly take the first backup due after the scheduled time when an audited change exists since the last snapshot, even if that change comes later in the day. Removing a snapshot does not reset the schedule. A change is any audited change except acting as a partner and backup actions. Admins can also back up at once. | Must | Agreed | Implemented |
| BKP-05 | Signed-in users can see backup times. Admins also see sizes and can take snapshots. Only the super admin using their own account can download a full SQLite snapshot (including password hashes and the audit log), delete one or more selected snapshots after a single confirmation, or confirm a storage change that would remove snapshots. Partners have no download or delete action, including when an admin acts as a partner. Manual backups, downloads and deletions are audited. Automatic cleanup follows BKP-02. | Must | Agreed | Implemented |

Database exports include file metadata. Back up the bytes of box labels and payment proofs separately. See ADR-0005.
