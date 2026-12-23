# ADR-0013: Backend workspace migration

- Status: **Accepted**
- Updated: 2026-12-23. [ADR-0014](0014-single-database.md) retires separate development data sets, JSON seeds and the debug panel.
- Date: 2026-12-23
- Updated: 2026-12-23. The root commands and checks use the online workspaces exclusively. See [ADR-0015](0015-online-entry-points.md).

## Decision

The backend source of truth moves to `online/be`. It contains the Hono API,
database schema and migrations, seed and debug tools, file storage, backups,
and backend tests. `apps/api` remains in the repository as a compatibility
copy during the migration and is not deleted or used by the new workspace.

The root npm workspace keeps both backend packages while their source is
verified. Root checks run against both copies. The local service on port 3000 runs
`online/be` as of 2026-12-23. Only this workspace upgrades historical orders
to batches (ADR-0008). The retained backend predates that migration.

The backend build rules are defined before a build is introduced. Future
artifacts go under the repository root `dist/`, with `dist/be` for the
backend runtime and `dist/fe` for the frontend. Runtime data is external to
the artifact. `DATA_DIR` identifies the SQLite directory, attachments and
backup directories are configured separately for VPS deployment, and a release
must never overwrite them.

## Consequences

- The new frontend and backend live under `online/` while the old `apps/`
  workspaces stay available for comparison.
- API behavior can be checked against the existing backend before a VPS
  service switch.
- Schema and data migrations live in the online workspace. The backend can
  be packaged independently after the build step is implemented.
- The repository temporarily carries two API copies. Changes to the backend
  belong in `online/be`. Keep the retired API away from the working database.
- No live data, attachments or backups are part of a build artifact.
