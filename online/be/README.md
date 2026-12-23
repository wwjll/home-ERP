# Home-ERP online backend

The Hono API runs from this workspace. It has no dependency on the old
application or its assets. The local root redirects to the Vite client
at `/online/` on port 5174 (ADR-0015).

## Run

From the repository root:

```sh
npm start
```

Use one API process at a time on `.data/home-erp.sqlite`. The server runs
pending migrations on startup. Tests use temporary databases (ADR-0014).

Stock line responses include
`dueDate`, the delivery due date (Unix milliseconds or null). The database
viewer shows the stored column as `due_date`. Stock creation and modification
times are independent of the delivery due date.

Migrations `0021` and `0022` add the nullable column and rename it
from `record_time` to `due_date`. No deadline is inferred from notes or
creation timestamps. A database already at `0021` retains any stored
values on upgrade. No reset is needed.

## Build rules

The build step is reserved for a later change. When it is introduced, the
repository root `dist/` directory will contain `dist/be/` for the
backend runtime and `dist/fe/` for frontend assets.

Runtime data is kept outside the artifact. A VPS release must configure
`DATA_DIR` to a persistent directory and must not replace the SQLite
database, attachment directory or backup directory.

## Verification

```sh
npm run check
npm test
```
