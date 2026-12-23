# TODO — Deferred work and pending checks

> Items here are intentionally out of v1 scope or not yet decided.
> When an item is picked up, move it into the requirement file that owns it
> (index in `business/prd.md`).

## Deferred Data Work

- [ ] Restore tooling and a restore drill.
- [ ] **Off-site backups** (to discuss): the deployed machine holds the only
  real database, its snapshots and the attachments (ADR-0001, ADR-0005). Choose
  where copies of snapshots and `.file/attachments/real/` go and how often.
  Recommended before partners use the deployed system. Candidates: another
  machine or drive the owner has, or Cloudflare R2's free 10 GB (not yet
  approved: no extra services for now).
- [ ] Feishu and Notion mirrors.

## Next

- [ ] **Unused shipping-plan routes**: `POST
  /api/shipping-plans/:id/batches/:batchId/complete` and
  `.../batches/:batchId/boxes/:boxId/actions` in
  `online/be/src/operations/shipping-plans.ts` are no longer called; batch box
  actions use `.../batches/:batchId/actions` (OUT-08, ADR-0008). Remove them
  and keep their test coverage on the selection route.

- [ ] **`receipt_items` in the database page (SUP-07)**: the table of products
  per receipt (added 2026-12-20, migration `0017`, RCV-02) is missing from the
  hard-coded table list in `online/be/src/database-viewer.ts`, so a
  multi-product receipt shows only its summary (first product, total
  quantity). Add it read only, with the label 收货明细 / Receipt items, and
  cover multi-product receipts in a temporary test database.
- [ ] **Partner custom columns (CF-03)**: partners add and delete columns for
  their own warehouse's orders. Built but switched off: set
  `partnerColumns = true` in `online/be/src/order-fields.ts` and
  `online/fe/src/app/navigation.ts` and test with a partner account. Partners
  do not edit custom values now (CF-12), so decide first whether they may fill
  in their own columns. Not built: admins making a partner's column global
  (CF-04) or locking a column (CF-05).
- [ ] **Messages and notifications (MSG-01 to MSG-08), not built** (checked
  2026-12-22): no message table, API or page. The planned page is an inbox
  plus a read-only list of the notification rules. Custom field
  notifications (CF-06) wait for it.
- [ ] **Stock count (INV-05, INV-07), not built** (checked 2026-12-22). Planned
  form: a product list with the expected on-hand counts, a field for each
  actual count, and differences highlighted before submitting.
- [ ] **Inbound notice (RCV-05), not built** (checked 2026-12-22): an admin
  announces an expected shipment, and the partner confirms it on arrival.
- [ ] **SOP links on processing steps (PRC-03, DOC-01), not built** (checked
  2026-12-22): only a task can hold a reference link.
- [ ] **Offline fallback (OFF-02 to OFF-07), not built** (checked 2026-12-21):
  only OFF-01 holds, since every save goes straight to the server. A failed
  request shows "Could not reach Home-ERP" (`online/fe/src/data/api-client.ts`), with
  no device outbox, unsynced banner, reminders, **Sync now**, re-validation on
  sync or "needs attention" list. Requests carry no unique ID (OFF-06), and
  there is no cache of loaded data (OFF-07).
- [ ] **Installable PWA (UI-02), not built** (checked 2026-12-21):
  `online/fe/index.html` has no web app manifest and there is no service
  worker, so the app cannot be added to the home screen as an app or open
  offline (NFR-01, OFF-07).
- [ ] **Product search (RCV-03), not built** (checked 2026-12-22): receipt and
  box forms pick the product from a plain list (`product` in
  `online/fe/src/shared/fields.js`). Add search by code so a long catalog
  stays easy to use.
- [ ] **Task category, per-piece reward and completed quantity (TSK-02,
  TSK-03, TSK-05), not built** (checked 2026-12-22): a task stores one fixed
  reward and its currency (`online/be/src/operations/records.ts`). Missing: the
  category label (`Paid task` / `Small task`); the per-piece reward (unit
  price × confirmed quantity); the completed quantity a partner submits and
  the admin confirms; more than one reference link on a task, and a link field
  on the result (it is free text). Rewards are negotiated as a single agreed
  amount for now (TSK-03).
- [ ] **Remaining structured fields in stock line notes (INV-08, INV-10)**
  (raised 2026-12-23): with the delivery due date defined in INV-01, decide how to
  store the batch label and import source. Examples include `Refurbished
  batch. 3 damaged of 13` and `Notion 出入库 · 计划送仓`. Decide whether to
  drop counts already shown by disposed lines and how to preserve per-unit
  notes if they no longer cause splits. The current split rule still applies
  (`online/be/src/operations/stock.ts`). Keep the existing stock statuses
  and migrate existing rows through Drizzle.

## Features (after v1)

- [ ] **Reports and statistics**: templates (monthly, annual, task rewards and
  requests per partner, inventory snapshot, `Pending` ageing, unsettled stock
  lines), their contents,
  CSV/XLSX export, generation via MCP, ad-hoc AI queries over a reporting view.
- [ ] **Accessory consumption**: when marking processing done, optionally record
  stock used (single or batch). Requires accessory stock to be organized first.
- [ ] **Phone/SMS login** (+86 needs SMS template registration).
- [ ] **Email delivery check**: once the Gmail sending account is set up,
  send a code and a link to Gmail and QQ Mail and confirm they arrive outside
  spam (ADR-0011).
- [ ] **Passkeys** as an optional sign-in, after the final address is fixed.
- [ ] **Email digest** of unread messages.
- [ ] **Multiple accounts per household.**
- [ ] **Barcode scanning** in the PWA (product UPC).
  Next version; v1 is manual entry.
- [ ] **In-app AI recognition** in the PWA (vision model API, small cost) for
  partners who do not use Codex (v1: manual entry).

## Checks before or during design

- [ ] **Localized API errors**: API error messages are English only, so the
  Chinese UI can show English errors. Return error codes and translate them in
  the browser.
- [ ] **Visual direction**: explore 2–3 visual directions for the key screens
  (Overview, Inventory, Outbound) with a design tool such as Superdesign,
  starting from the current app. Needs owner approval first (uploads
  fake-data UI to an external service and uses paid credits).
- [ ] **Floating "Act as a partner" button**: now a plain round icon button
  (`actFloat` in `online/fe/src/components/auth.js`, `.act-float` in
  `app.css`). Polish later: final icon and size, hover label or expand
  animation, how the acting state stands out, position on phones and
  overlap with the toast and table content.
- [ ] Buy a domain name (optional; only if really needed). The forwarding
  Worker gives a fixed `workers.dev` address without one. Moving from
  `workers.dev` later means every user re-adds the app and signs in again
  (ADR-0001); good email delivery also needs a domain.
- [ ] **Self-hosted deployment (timing not fixed, ADR-0001)**:
  - Confirm the Workers VPC status, free-plan limits and pricing.
  - Install `cloudflared` with a tunnel to `localhost:3000` (no public
    hostname) and the forwarding Worker with a VPC service binding.
  - Read the client IP from `CF-Connecting-IP` (AUTH-08 lock, audit) and
    check that `Host`, cookies and `Set-Cookie` pass through.
  - Set `APP_URL` to the `workers.dev` address and test outbound SMTP port
    587 (ADR-0011). Add the address to the Mapbox token (ADR-0009).
  - Use a consistent SQLite snapshot of `.data/home-erp.sqlite` and copy
    `.file/attachments/real/`; from then on that machine holds the only real
    data.
  - Run the file checks in ADR-0005 and a restore rehearsal (BKP-03).
