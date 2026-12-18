# ADR-0005: Files and Backups

- Status: **Accepted**
- Date: 2026-12-03
- Updated: 2026-12-17 (local file storage, R2, D1 recovery; storage caps replace retention, scheduled backups)
- Updated: 2026-12-17 (self-hosted, ADR-0001: attachments and snapshots stay
  on the server's disk; R2, D1 Time Travel and Cron exports dropped; off-site
  copies deferred to `docs/TODO.md`)

## Decision

Feishu's document and mirror integrations are deferred. Products, processing steps
and tasks use external link cards for references. AI-recognition photos are transient.

### Storage and Access

The local server uses `FileStore` to put, get and delete private attachments.
Use `.file/attachments/test/` and `.file/attachments/real/` for the two data
sets. Files are named by UUID. Keep `.file/` outside version control and the
web root. The database stores metadata and a storage key. The deployed
server keeps the same disk layout. Only the backend reads or writes objects
after authorization.

Outbound orders, tasks and requests can have attachments. Only users with record
edit access can upload. Super admins and admins can see all files. Partners
see outbound files for their own warehouse, task files when assigned to the task
and request files when they submitted the request. Partners can delete their own
uploads while the record is open. Admins can delete any file.

Store metadata in the `files` table: `id`, `entity`, `rec`, `category`, `name`,
`content_type`, `size`, `storage_key`, `uploaded_by`, `uploaded_at`,
`state` (`stored`, `cleared`, `deleted`), `deleted_by` and `deleted_at`.
The active file limit is 10 per record.
Accept images and PDFs up to 10 MB. Resize phone images to JPEG with a longest
edge of at most 2000 px. Uploads are online-only and independent of record save.

- `POST /api/files` accepts multipart. Authorize and validate, put the object,
  then insert the metadata and audit entry in one `db.batch()`. Recheck the
  active file limit atomically. If the database write fails, attempt to remove
  the uploaded object.
- `GET /api/files/:id` checks permission and streams stored files with
  `Cache-Control: private`.
- `DELETE /api/files/:id` checks the actor and record state, removes the object
  and records deletion metadata and an audit entry.

### Cleanup

Changed 2026-12-17: files have no expiry. One storage cap covers all stored
attachments of a data set (500 MB, 1 GB, 2 GB, 5 GB or none; default 1 GB),
kept in `settings` as `fileCapMb` (0 means no limit). After an upload, while
the stored total is over the cap, the oldest stored upload other than the new
one is cleared: delete the object first, then set the row to `cleared` and
write a `system` `clear` audit entry with `reason: 'cap'` in one batch. Treat a
missing object as already removed. Box labels keep pointing at a cleared file,
so record details show **File cleared**. Lowering the cap previews the files
that would go and clears them after confirmation. Migration 0015 turns
`expired` rows into `cleared`, drops `expires_at` and the retention settings.

### Backups

`VACUUM INTO` writes an owner-only SQLite snapshot of the data set in
use to `.file/db_cp/home-erp-<data set>-<UTC time>.sqlite`. Snapshots contain
account hashes and attachment metadata, not attachment bytes. The server
checks every minute; `settings` holds `backupEvery` (0 on change, 1 daily,
7 weekly; default daily) and `backupCapMb` (100, 500, 1024 or 0 for none;
default 500). The last change is the newest audit entry other than `actAs`,
`stopActing` and entity `backup`. On change backs up once that change is ten
minutes old and newer than the last backup. Daily and weekly back up when the
last backup predates the latest 03:00 (Sunday 03:00 for weekly) and something
changed since. After each backup, backups beyond the cap are deleted oldest
first, always keeping the newest. `npm run backup` takes one at once under
the same cap.

`GET /api/backups` lists the snapshots. `GET /api/backups/:name` gives admins
the `.sqlite` file and a partner a JSON export of their own rows read from
that snapshot (BKP-05). `POST /api/backups` backs up now (admins).
`GET /api/storage-settings` and `PATCH /api/storage-settings` read and save the
three settings; a PATCH that would clear files or delete backups returns the
counts and sizes without saving unless it carries `confirm: true`.

The deployed server runs the same scheduler, so these rules apply there
unchanged. Snapshots and attachments then sit on one machine. Off-site
copies of both are deferred (`docs/TODO.md`). Rehearse restoring a snapshot
and the attachment folder on a spare copy before go-live.

### Deployment checks

Through the public address (Worker and tunnel, ADR-0001), verify upload,
preview, download, replacement, cap clearing and deletion with a phone photo
and a 5 MB PDF. Check both admin roles and confirm that an unrelated partner
cannot access the files. After copying `.file/attachments/real/`, open a few
existing labels to confirm the storage keys still resolve.
