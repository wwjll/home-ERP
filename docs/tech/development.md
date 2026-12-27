# Development data

The application maintains one working SQLite database in
`.data/home-erp.sqlite` (ADR-0014). Schema changes use the migrations in
`online/be/drizzle/`. After the schema upgrades, `openDatabase` runs the
guarded data migration in `online/be/src/migrations/completed-orders.ts`
for standalone shipments (OUT-10). Use `npm start` for this database.
Backups and private attachments are separate (BKP-02,
FILE-09). The in-app database viewer stays read-only (SUP-07).

## Manual preview

Run `npm run start:preview` and `npm run dev:fe:preview` from the root in
separate terminals. Open [the preview](http://127.0.0.1:5175/online/).
Use a separate browser profile if the working client also uses 127.0.0.1.
The preview API binds to 127.0.0.1 on port 3100, with SMTP disabled.
The frontend proxy on port 5175 points only to this API. Vite serves
frontend sources and dependencies and excludes runtime storage.

The API runs inside the ignored `.date-test/` directory with `DATA_DIR=.`.
This keeps all manual preview state local to that directory.

| Path relative to `.date-test/` | Contents |
| --- | --- |
| `home-erp.sqlite` | Preview records and sessions |
| `attachments/` | Box labels and payment proofs |
| `.file/db_cp/` | Preview database snapshots |

Reuse the existing preview across restarts. On a fresh checkout only,
create the directory with `mkdir -m 700 .date-test` and initialize a local
owner with `DATA_DIR=.date-test npm run owner -- preview-owner`. Never
copy the working database or credentials into the preview. Automated tests
continue to create temporary databases with their own fixtures.

The former development controls are listed in
[withdrawn requirements](../business/withdrawn.md).
