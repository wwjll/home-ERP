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

Copy `.env.example` to `.env` to customize the port, data directory or file
adapter. The default data directory is `.data`. Run a single server process
per data directory. Keep app data outside the static web root.

## Files and backups

The local adapter stores attachment bytes on disk. For Drive, set
`FILE_STORE=gdrive` and the four `GDRIVE_*` values in `.env`. Use the owner's
OAuth refresh token with `drive.file` and a private folder accessible to the
OAuth application. The live Drive spike in ADR-0005 is pending.

Use `npm run backup` for a timestamped SQLite snapshot. It keeps the latest
30 snapshots in `~/home-ERP-backups/` by default. Point a daily scheduler at
that command if desired. The snapshot includes attachment metadata and password
hashes. Attachment bytes stay in the configured file store.

## Baseline Scope

Orders use item totals per product, and tasks support fixed rewards. The
prototype remains the reference for box details, per-piece rewards, stock
counts, fuller custom-field coverage, messaging, offline sync and MCP.

## Development

- `npm run check` checks the TypeScript API and browser scripts.
- `npm run db:generate` generates migrations from the Drizzle schema.
- `npm start` runs the server without watch mode.
- `npm run seed` loads the test data in `docs/03-data/json` through the API. It
  refuses to run when the data directory already has accounts; add
  `-- --reset` to delete that directory's database first. Use a separate
  directory to keep real data, for example
  `DATA_DIR=.data-test PORT=3100 npm run dev` after
  `DATA_DIR=.data-test npm run seed`. Test sign-ins are listed in
  `docs/03-data/json/README.md`; they are short, so the test environment needs
  `RELAXED_PASSWORDS=1` (see `.env.example`).
