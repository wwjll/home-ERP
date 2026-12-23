# Home-ERP online frontend

The online client is a React, TypeScript and Vite application rendered entirely in the browser.

## Development

Use `npm run dev:fe` from the repository root for the working client on
port 5174. Start the API with `npm start` in a separate terminal. For
write tests, run a separate API on a temporary database with SMTP disabled.
For example, with port 3100 reserved for that API, run

```sh
VITE_PORT=5196 VITE_API_TARGET=http://127.0.0.1:3100 npm run dev:fe
```

Without an override, the proxy points to port 3000, the working database.

Vite serves the application with `/online/` as its base path and proxies `/api` with `changeOrigin: false`.

## Structure

- `src/app` handles hash links, permissions, session changes and page lifecycles.
- `src/components` contains the React shell, sign-in and account controls.
- `src/modules` contains the page templates. Outbound, tasks and requests share
  record lists, forms and details. Shipment and carton views live in
  `src/modules/outbound`.
- `src/shared` holds icons, fields and the React renderer for application-owned
  markup. It preserves the original DOM structure, native form constraints and
  CSS selectors, with TanStack Form for submissions and Table for list rows.
- `src/actions` contains the handlers for domain writes, inline edits,
  selection, keyboard interaction, dialogs and file previews.
- `src/data` contains API calls, file preparation and types. TanStack Query
  scopes reads by the signed-in user and the partner they represent.
- `src/i18n` owns language and theme preferences.

The shell and runtime are TypeScript. The client reuses the reference
JavaScript view templates and interaction helpers as local modules. It has
no runtime imports from `apps/web`. Escape values before interpolating them
into view fragments. Use the exact reference classes and structure when
changing a control. Keep the outbound title, deadline and batch exceptions
in OUT-08, OUT-10 and CF-10.

Tabulator and Mapbox GL come from npm. The overview reads its public map
token from the authenticated `/api/map` endpoint. The CSP worker is served
as a same-origin asset.
