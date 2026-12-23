# Development data

The application maintains one working SQLite database in
`.data/home-erp.sqlite` (ADR-0014). Schema changes use the migrations in
`online/be/drizzle/`. After the schema upgrades, `openDatabase` runs the
guarded data migration in `online/be/src/migrations/completed-orders.ts`
for standalone shipments (OUT-10). Use `npm start` for this database.
Backups and private attachments are separate (BKP-02,
FILE-09). The in-app database viewer stays read-only (SUP-07).

Automated tests create temporary databases with their own fixtures. For
manual testing, point the API at a temporary directory with `DATA_DIR`,
disable outbound mail and direct Vite to the isolated port. Never run
write tests against the working database.

For example, export `VITE_PORT=5196` in both test terminals. In the API
terminal set a fresh temporary `DATA_DIR`, `PORT=3186` and empty
`SMTP_HOST`, `SMTP_USER` and `SMTP_PASS` before running `npm start`.
In the frontend terminal use
`VITE_API_TARGET=http://127.0.0.1:3186 npm run dev:fe`. Open
`http://localhost:5196/online/`. The API does not redirect non-default
ports to the working frontend by default (ADR-0015).

The former development controls are listed in
[withdrawn requirements](../business/withdrawn.md).
