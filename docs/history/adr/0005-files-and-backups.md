# ADR-0005: Files and Backups

- Status: **Accepted**
- Date: 2026-12-03
- Updated: 2026-12-17 (local file storage, R2, D1 recovery; storage caps replace retention, scheduled backups)
- Updated: 2026-12-17 (self-hosted, ADR-0001: attachments and snapshots stay
  on the server's disk; R2, D1 Time Travel and Cron exports dropped; off-site
  copies deferred to `docs/TODO.md`)
- Updated: 2026-12-23 (outbound box labels only, FILE-01 and OUT-06)
- Updated: 2026-12-25. FILE-10 adds payment proofs to private storage (ADR-0017).

## Decision

Feishu document and mirror integrations are deferred. Reference links for
processing steps are planned. AI recognition photos are transient.

### Storage and Access

The local server uses `FileStore` to put, get and delete private attachments.
Keep box labels and payment proofs for the working database under `.file/attachments/real/` (ADR-0014).
Files are named by UUID. Keep `.file/` outside version control and the
web root. The database stores metadata and a storage key. The deployed
server keeps the same disk layout. Only the backend reads or writes objects
after authorization.

### Payment proofs

Keep the optional proof metadata and storage key in `payments`. Authorize
the upload and retrieval against the partner account (FIN-09, FILE-10).
Apply the same file size and type rules as box labels. The payment and
the proof metadata are saved together. A proof stays out of Documents
and the cleanup process. Back up its bytes separately from SQLite.

### Box labels

Only outbound boxes accept labels. Admins can upload, read and delete labels
across warehouses. Partners can upload and read labels for their own
warehouses and delete their own uploads on open orders. Keep historical
rows and full snapshots intact when retiring an upload workflow.

Store box label metadata in the `files` table: `id`, `entity`, `rec`, `category`, `name`,
`content_type`, `size`, `storage_key`, `uploaded_by`, `uploaded_at`,
`state` (`stored`, `cleared`, `deleted`), `deleted_by` and `deleted_at`.
Each box holds one current label.
Accept images and PDFs up to 10 MB. Resize phone images to JPEG with a longest
edge of at most 2000 px. Uploads are online-only and independent of record save.

- `POST /api/files` accepts multipart. Authorize and validate, put the object,
  then insert the metadata and audit entry in one `db.batch()`. Replace an existing label on that box. If the database write fails, attempt to remove
  the uploaded object.
- `GET /api/files/:id` checks permission and streams stored files with
  `Cache-Control: private`.
- `DELETE /api/files/:id` checks the actor and record state, removes the object
  and records deletion metadata and an audit entry.

### Cleanup

Files have no expiry. One storage cap covers stored outbound box labels.
The available limits are 500 MB, 1 GB (default), 2 GB, 5 GB or unlimited.
Store the value in `settings` as `fileCapMb` (0 means unlimited). Historical
attachments from retired modules stay outside the label list and automatic
cleanup. After an upload, clear the oldest stored labels until the total fits,
always keeping the new upload. Delete each object first, set its row to `cleared` and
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

`GET /api/backups` lists snapshots. Admins can use `POST /api/backups`
to back up now. Only the super admin in their own account can use `GET`
and `DELETE` on `/api/backups/:name` (BKP-05). Deletion records the
snapshot time in settings so the scheduler does not repeat a backup even
when the corresponding audit entry is later deleted.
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
