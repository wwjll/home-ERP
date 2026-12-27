# Home-ERP

A local npm-workspace application for a network of home warehouses.

## Run locally

Use Node 24 and run these commands from the repository root in WSL.

```sh
npm ci
npm run owner -- owner  # first setup only
npm start
```

The owner command prompts for a password with input hidden. The online API
listens on port 3000. Run `npm run dev:fe` in a second terminal.
Open [the online client](http://localhost:5174/online/) and sign in.
[The local API root](http://localhost:3000/) redirects to that client.
Both processes are required. No build is needed. Use **People** to
create a partner and their warehouse. Add a product under **Catalog**, then
receive and process stock under **Inventory**. Partner and admin workflows use the same
application and enforce their roles on the API.

- `online/be`: Hono, TypeScript, Drizzle and SQLite.
- `online/fe`: React, TypeScript, Vite and TanStack client.

Copy `.env.example` to `.env` to customize the port and data directory.
The default data directory is `.data`. Run one server per data directory.

## Local preview

Use `npm run start:preview` and `npm run dev:fe:preview` in separate
terminals. Open [Records in the preview](http://127.0.0.1:5175/online/#settlements/section=history).
The API on port 3100 uses the local `.date-test/` directory with mail disabled.
See [development data](docs/tech/development.md) for storage and setup.

## Files and backups

Local attachments use `.file/attachments/real/` for `.data`. Keep `.file/` private.
Files · Backup sets a cap for box labels and clears the oldest labels
first. Payment proofs stay with the payment outside this cap.

The running server backs up the database on change, daily or weekly, as chosen
on Files · Backup, and deletes the oldest backups beyond the backup cap.
Run `npm run backup` for a snapshot at once in `.file/db_cp/`.
Snapshots contain password hashes and file metadata. They do not include
attachment bytes.

The deployed server will be this same process on the owner's machine, with
attachments and snapshots on its disk (ADR-0001, ADR-0005).

For a first transfer from WSL to a Mac, follow the
[private data transfer instructions](docs/tech/backup.md#first-transfer-to-a-mac).

## Baseline Scope

Outbound orders use item totals per product. Finance compares settlement
quantities against available and shipped stock per product. Admin completion
marks stock lines and posts priced settlements to the partner account.
[Records](docs/business/transactions.md) under Settlements
shows warehouse sheets and partner account activity. Payments post after
separate confirmation by both parties. Replacement units after disposal stay separate
from the cash balance. See
`docs/business/prd.md` for the current scope and `docs/TODO.md` for
deferred work such as stock counts, messaging, offline sync and MCP.

## Development

- `npm run check` checks the online API and browser source.
- `npm start` runs the online API. `npm run dev` watches the API source.
- `npm run dev:fe` runs Vite on port 5174 with the API proxy targeting
  `http://127.0.0.1:3000`. Export `VITE_PORT` in both terminals to change the
  frontend port. Set `VITE_API_TARGET` for a different backend.
- Build rules reserve the root `dist/be` and `dist/fe` directories. Runtime data, attachments and backups stay outside the build artifact.
- `npm run db:generate` generates migrations for the online Drizzle schema.
- `npm test` runs isolated tests with temporary SQLite files.
- The existing `:be` commands remain available as aliases.

## Business data

The working database is `.data/home-erp.sqlite` in WSL. Keep one API process
on it. The online backend applies pending Drizzle migrations on startup.
The legacy application, its debug panel and the JSON seed files have been
removed. The original source is available in Git at `71f36f6:apps`.

For direct maintenance in DBeaver, open the database from within the same
WSL environment. Use a maintenance window with the API stopped for writes.
Take a snapshot before and after the edit. Direct SQL bypasses the ERP's
validation and audit log, which also drives scheduled backups.
