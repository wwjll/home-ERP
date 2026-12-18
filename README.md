# Home-ERP

A local npm-workspace application for a network of home warehouses.

## Run locally

Use Node 24 and run these commands from the repository root in WSL.

```sh
npm ci
npm run owner -- owner
npm run dev
```

The owner command prompts for a password with input hidden. Open
[http://localhost:3000](http://localhost:3000) and sign in. Use **People** to
create a partner and their warehouse. Add a product under **Catalog**, then
receive and process stock under **Inventory**. Partner and admin workflows use the same
application and enforce their roles on the API.

- `apps/api`: Hono, TypeScript, Drizzle and SQLite.
- `apps/web`: browser app served alongside the API.
- `prototypes/ui-v01`: interaction and design reference.

Copy `.env.example` to `.env` to customize the port and data directory.
The default data directory is `.data`. Run one server per data directory.

## Files and backups

Local attachments use `.file/attachments/test/` for `.data-test` and
`.file/attachments/real/` for `.data`. Keep `.file/` private. Files have no
expiry; Files · Backup sets a storage cap, and the oldest uploads are cleared
when an upload goes over it.

The running server backs up the database on change, daily or weekly, as chosen
on Files · Backup, and deletes the oldest backups beyond the backup cap.
Run `npm run backup` for a snapshot at once in `.file/db_cp/`. To choose
explicitly, use `DATA_DIR=.data-test npm run backup` or `DATA_DIR=.data npm run backup`.
This command follows the environment even if the debug panel switched databases.
Snapshots contain password hashes and file metadata. They do not include
attachment bytes.

The deployed server will be this same process on the owner's machine, with
attachments and snapshots on its disk (ADR-0001, ADR-0005).

## Baseline Scope

Orders use item totals per product, and tasks support fixed rewards. The
prototype remains the reference for box details, per-piece rewards, stock
counts, fuller custom-field coverage, messaging, offline sync and MCP.

## Development

- `npm run check` checks the TypeScript API and browser scripts.
- `npm run db:generate` generates migrations from the Drizzle schema.
- `npm start` runs the server without watch mode.
- `npm run seed` loads the test data in `docs/03-data/test`, one JSON file
  per database table, into a freshly migrated database. It
  refuses to run when the data directory already has accounts; add
  `-- --reset` to delete that directory's database first. Use a separate
  directory to keep real data, for example
  `DATA_DIR=.data-test PORT=3100 npm run dev` after
  `DATA_DIR=.data-test npm run seed`. Test sign-ins are listed in
  `docs/03-data/test/README.md`; they are short, so the test environment needs
  `RELAXED_PASSWORDS=1` (see `.env.example`).
  `SEED_SOURCE=real` loads `docs/03-data/real` instead (same file format),
  meant for `DATA_DIR=.data`.
- `DEBUG_PANEL=1` adds a floating debug button to every page (DEV-01): it
  switches the running server between `.data-test` and `.data`, saves the
  database in use back to its table files and resets it (the same
  as `npm run seed -- --reset`). Never set it on a
  deployed server: the panel works without signing in.
