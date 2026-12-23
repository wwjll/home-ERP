# ADR-0007: Data Grid for the Database Viewer

- Status: **Accepted**
- Date: 2026-12-09
- Updated: 2026-12-21 (in-place edits withdrawn with SUP-08; the grid is
  read only)
- Updated: 2026-12-23. The online client imports Tabulator and its CSS directly from npm. See [ADR-0015](0015-online-entry-points.md).

## Context

The database viewer (SUP-07) shows any application table. Tables have many
columns, and some columns hold long JSON values. The app's HTML tables cannot
resize columns or rows, and long values make rows very tall. The web app had
no front-end packages before this decision.

## Decision

Use Tabulator 6 (MIT licence) for the database viewer. `tabulator-tables` is
an exact-version dependency of `apps/web`. The API serves the package's
`dist` folder at `/vendor/tabulator/`. `index.html` loads the Tabulator
stylesheet before `app.css`, and the database page imports the ES module when
it opens. The grid uses the app's CSS variables, so it follows the light and
dark themes. Tabulator sets element styles through the CSSOM, which the
current Content Security Policy (`default-src 'self'`) allows.

Alternatives considered:

- AG Grid Community: larger download, and rows cannot be resized by dragging.
- Grid.js: resizable columns only.
- Custom resize handles on the HTML table: more code to maintain for the
  same result.

## Consequences

- Column widths and hidden columns are saved per table in the browser's
  local storage.
- A static hosting build (ADR-0001) must copy
  `dist/js/tabulator_esm.min.mjs` and `dist/css/tabulator.min.css` to
  `/vendor/tabulator/`.
- Other screens use the app's HTML tables.
- The grid is read only. Tabulator's cell editors were used for in-place
  edits (SUP-08) until those were withdrawn on 2026-12-21.
