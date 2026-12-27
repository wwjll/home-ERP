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
Use `npm run start:preview` for manual checks on port 3100 with SMTP disabled.
The process runs inside `.date-test/` so that snapshots stay with the preview.

Stock line responses expose `shipDate` (Unix milliseconds or null).
Migration `0024` renames `stock_lines.due_date` to `ship_date` without
changing any value. Plan summaries use dates from unassigned boxes.
A shipment batch uses its own optional `date` (YYYY-MM-DD). A missing
date stays empty. Editing a completed batch can also update the plan's
shared title and notes in the same transaction.

Migration `0025` populates `stock_disposed` and `stock_shipped` from
`stock_lines`. SQLite triggers maintain both tables in the transaction
that changes the stock line. Write to `stock_lines` only. A migration that
rebuilds `stock_lines` must recreate the triggers and refresh both tables.
The database viewer exposes both tables to the super admin. Partner
exports already include each of these lines once under `stock_lines`.

## Settlement reconciliation (FIN-01 to FIN-07)

Migrations `0026` to `0028` store drafts, completion, stock provenance,
supplements and their movements. Read the comparison and history at
`GET /api/settlements?warehouseId=…`. Submit the displayed quantities with
`POST /api/settlements` or `PATCH /api/settlements/:id`. Use the current
revision for edits and `POST /api/settlements/:id/:action` (complete,
request-edit, decline, reopen or reverse). Only admin completion allocates
marks. Check quantities again under the write queue.

Migration `0030` adds nullable status counts to settlement items. Each new
item sends `availableQuantity`, `shippedQuantity`, their sum as `quantity`,
and the displayed `availableRemaining` and `shippedRemaining` alongside
the original stock snapshot. Never reallocate between statuses. Legacy
totals remain readable and use the prior allocation order. Reject a
totals-only edit of a split sheet.

Inventory writes reject direct settlement edits. Confirm marked disposals
and supplementary restorations with the expected quantity and allocation.
Commit stock changes, box references, supplement movements and audit entries
in one batch. See [settlements](../../docs/business/settlements.md).

## Partner accounts

Migration 0029 adds partner accounts, payments and posting history. Use
`GET /api/transactions?partnerId=…`, `POST /api/transactions/open`,
`POST /api/transactions/payments` (multipart) and the corresponding
`/payments/:id/confirm` and `/payments/:id/proof` actions. Input amounts
are integer hundredths. See [FIN-08 to FIN-11](../../docs/business/transactions.md).
Proofs share private file storage and are retained outside the label cap.

## Outbound records and files

`GET /api/records?kind=outboundOrder` and `GET /api/records/:id` expose
outbound orders only. Write through shipping plans and order fields. Each
box label upload identifies an outbound box and uses `category=label`. Preserve
historical rows and full snapshots. Only the super admin in their own
account can download or delete snapshots and audit entries.

## Product categories (CAT-01)

Product writes use the existing `category` and `categoryZh` fields. The
shared presets in `online/shared/product-categories.ts` pair Machine with
呼吸机 and Mask with 氧气面罩. Accept the old label 面罩 for Mask. Reject
conflicting preset labels. Custom categories store both names, and two
empty strings mean uncategorized. Product codes do not determine the
category on future edits.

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
