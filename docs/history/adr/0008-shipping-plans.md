# ADR-0008: Shipping Plans Stored on the Outbound Order Record

- Status: **Accepted**
- Date: 2026-12-11
- Updated: 2026-12-25. A partial settlement of shipped stock retains both
  fragments in the box (FIN-03, ADR-0016).
- Updated: 2026-12-23. OUT-10 now converts each completed standalone order
  to a plan with a single completed batch. This replaces the standalone
  edit route and its separate stock reconciliation rules.
- Updated: 2026-12-23. OUT-08 uses the shared plan title and identifies
  batches by ID. The UI shows their ship dates and inbound numbers.
- Updated: 2026-12-22 (the draft, submit and complete routes of the earlier
  order flow were removed; completed orders without batches keep
  `PATCH /api/records/:id`, OUT-10; the tracking number was removed, CF-10)
  and 2026-12-21 (the multiple-returns flag was removed on 2026-12-19;
  boxes keep their receipt and settled values. Batch box actions use the
  selection route `POST /api/shipping-plans/:id/batches/:batchId/actions`
  and are partner operations since 2026-12-20, OUT-07, OUT-08.)

## Context

Outbound orders change from one draft that is submitted as a whole to a
shipping plan whose boxes ship in several batches (OUT-04, OUT-08, OUT-09).
Each box can be completed, returned or released on its own, and stock must
follow each box exactly. Two boxes with the same product code may hold stock
from different receipts with different settled and multiple-returns values.

## Decision

- A plan is an `outboundOrder` row in `records` with state `planned`. Its
  `details` JSON holds the destination, boxes, batches and
  the item totals derived from the boxes. No new tables are added.
- Each box stores an `id` and the `stockLineIds` it reserved. Reserving
  splits `stock_lines` as before (oldest first) and records the resulting
  line ids on the box. Completing, returning a completed box and releasing
  change exactly those lines, after checking that they still match the box
  contents.
- A batch stores its ID, creation time, optional ship date and inbound
  number, and a snapshot of each box with a status (`processing`, `completed`,
  `returned`). Batch state, counts and plan progress are derived when the record is read.
- Every change writes the record, the stock line changes and the audit
  entry in one batch inside the serialized write, so a failed or concurrent
  request cannot reserve or ship stock twice.
- The routes live under `/api/shipping-plans`. Reading uses the existing
  `/api/records` endpoints. All outbound writes use the plan and batch
  lifecycle, including shipments made before plans existed (OUT-10).
- On opening the database, upgrade standalone orders in one transaction.
  Retain each record ID and its timestamps, move the inbound number to the
  batch, and use only explicit shipping dates. Allocate the order's own
  shipped units in box order by product, oldest stock first. Split only at
  box boundaries. Preserve receipt, settlement, dates and notes.
  Abort on a mismatch. A converted order no longer matches the upgrade.

## Consequences

- Box and batch data cannot be queried with SQL columns; reports must read
  the JSON. This is acceptable at the current volume.
- The `stock_lines.record_id` column links reserved and shipped lines to the
  plan, so the inventory totals need no change.
- A later move to separate box tables would need a data migration of
  `records.details`.
