# ADR-0005: Files and Backups

- Status: **Accepted**
- Date: 2026-12-03

## Decision

Feishu's document and mirror integrations are deferred. Products, processing steps
and tasks use external link cards for references. AI-recognition photos are transient.

### Storage and Access

`FileStore` exposes `put`, `get` and `delete`. Google Drive (`gdrive`) is the
only v1 adapter candidate and requires a successful spike. Use a private folder
and serve files through the Worker after checking ERP permissions.

Outbound orders, tasks and requests can have attachments. Only users with record
edit access can upload. Super admins and admins can see all files. Partners
see outbound files for their own warehouse, task files when assigned to the task
and request files when they submitted the request. Partners can delete their own
uploads while the record is open. Admins can delete any file and edit expiry.

Store metadata in D1 `files`: `id`, `entity`, `rec`, `category`, `name`,
`content_type`, `size`, `storage_key`, `uploaded_by`, `uploaded_at`,
`expires_at` (null for permanent), `state` (`stored`, `expired`, `deleted`),
`deleted_by` and `deleted_at`. The active file limit is 10 per record.
Accept images and PDFs up to 10 MB. Resize phone images to JPEG with a longest
edge of at most 2000 px. Uploads are online-only and independent of record save.

- `POST /api/files` accepts multipart. Authorize and validate, put the object,
  then insert the metadata and audit entry in one `db.batch()`. Recheck the
  active file limit atomically. If D1 fails, attempt to remove the uploaded object.
- `GET /api/files/:id` checks permission and streams stored files with
  `Cache-Control: private`.
- `PATCH /api/files/:id` lets an admin change the expiry or make a file permanent.
- `DELETE /api/files/:id` checks the actor and record state, removes the object
  and records deletion metadata and an audit entry.

### Cleanup

Default retention from upload is 30 days for labels and 365 days for evidence.
Administrators can change the defaults for new uploads and edit individual expiry.

An hourly Cron run selects up to 10 due files to stay within the free plan's
50-subrequest budget. Delete the object first, then update the row to `expired`
and write a `system` audit entry in one batch. Treat a missing object as already
removed so a retry can complete. Display **File expired** in record details.

**Settings · Files** shows live usage, filters by category, state, expiry within
seven days and record, bulk deletion, and per-file expiry and permanence controls.

### Backups

Keep seven days of D1 Time Travel history on the Workers Free plan. A daily Windows
Task Scheduler job calls `wsl … npm run backup` on the owner's computer and runs
`wrangler d1 export` for the remote database. Store timestamped SQL files in
`~/home-ERP-backups/`, outside the repo, readable only by the owner. After a
successful export, keep the latest 30 copies. There is no backup on days when
the computer is off. Validate export and rotation before go-live.

SQL exports contain password hashes and attachment metadata. Uploaded objects,
restore tooling and restore drills are deferred. [Cloudflare backup documentation](https://developers.cloudflare.com/d1/reference/time-travel/)

### Google Drive Spike

1. Create a Google Cloud project, enable Drive API and create a web OAuth client.
2. Set consent to External and In production, requesting only `drive.file`.
3. Run a one-off local OAuth authorization with offline access to obtain the
   owner's refresh token. Ensure the app can access the configured private folder
   with this scope, for example by creating the folder through the app.
4. Set `GDRIVE_CLIENT_ID`, `GDRIVE_CLIENT_SECRET`, `GDRIVE_REFRESH_TOKEN` and
   `GDRIVE_FOLDER_ID` as Wrangler secrets.
5. Upload, download and delete a 5 MB PDF and a phone photo through the Worker
   from Canada and China over VPN. Check for CPU-limit error 1102 and repeat an
   upload after eight days to validate token longevity. A failed criterion blocks
   adoption pending review.

[Drive scope documentation](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) · [OAuth refresh token documentation](https://developers.google.com/identity/protocols/oauth2#expiration)
