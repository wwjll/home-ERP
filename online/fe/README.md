# Home-ERP online frontend

The online client is a React, TypeScript and Vite application rendered entirely in the browser.

## Development

Use `npm run dev:fe` from the repository root for the working client on
port 5174. Start the API with `npm start` in a separate terminal. For
manual write tests, use `npm run start:preview` and `npm run dev:fe:preview`.
The preview on port 5175 uses the isolated API on port 3100 and keeps
its data in `.date-test/`. See [development data](../../docs/tech/development.md).

Without an override, the proxy points to port 3000, the working database.

Vite serves the application with `/online/` as its base path and proxies `/api` with `changeOrigin: false`.

## Acting as a partner

Press **Esc** to return to your own account on the current page. Close
any active dialog, menu, date picker or inline cell editor first with
**Esc**. In Finance, **Esc** closes a settlement preview before clearing
selection, or collapses Record payment while keeping its inputs. Press
**Esc** again to return to your account.

## Product categories (CAT-01)

Add product and Edit product share two linked category selectors. Choosing
either language sets both labels. The presets are Machine (呼吸机) and
Mask (氧气面罩). Uncategorized clears both labels. Custom (自定义) reveals
two required text fields for the actual category names. Existing custom
names remain editable. The catalog and inventory filters keep using the
English category as the URL value across language changes.

## Stock line editing (INV-04, INV-08, INV-10)

Inventory displays settlement read-only. Confirm disposal with a note.
A settled disposal previews the supplement and immediate offset. Restoration
shows how many units return settled. Save commits the active tab only.
Finance shows signed balances and the supplement history. Admin completion
marks stock and reopening or reversal releases that sheet's marks.

The Settlements summary links to separate **New** and **Records** pages. Records groups
the selected warehouse's settlement sheets with the partner's account
activity across all warehouses. Enter payments and optional proof there.
Both parties confirm separately using their own accounts. Settlement
previews support unit pricing, a total and historical quantities only.

## Structure

- `src/app` handles hash links, permissions, session changes and page lifecycles.
- `src/components` contains the React shell, sign-in and account controls.
- `src/modules` contains the page templates. Outbound lists, forms and
  details live in `src/modules/records`. Shipment and carton views live in
  `src/modules/outbound`. `src/modules/settlements` renders the Finance
  comparison and sheet history. **Statistics → By product** shows the
  read-only comparison. New and the pencil open category selection. Keep the selected list
  across categories, generate a local sheet, enter available and shipped
  quantities separately and review before saving. Editing a draft starts
  at quantity entry. Both roles can
  enter quantities. Admin completion locks a sheet for partners until an
  admin grants an edit request. Excess quantities block submission. Overview links only to inventory and orders.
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
changing a control. Keep the outbound title, ship date and batch exceptions
in OUT-08, OUT-10 and CF-10.

Tabulator and Mapbox GL come from npm. The overview reads its public map
token from the authenticated `/api/map` endpoint. The CSP worker is served
as a same-origin asset.
