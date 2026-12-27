# Decision history

Why the project is the way it is. The current rules live in the
[PRD](../business/prd.md) and the design documents; this folder keeps
the decisions behind them.

| Path | Holds |
| --- | --- |
| [`adr/`](adr/) | Architecture decision records: technical choices, the options considered and their consequences. |
| [`decisions.md`](decisions.md) | Business decisions: the owner's answers to business questions, by date. |

## Adding a decision

- Technical decision: add the next ADR (`adr/NNNN-title.md`). Change an
  accepted ADR only with an `Updated:` line, or supersede it with a new one.
- Business decision: append a dated entry to `decisions.md` with the
  question, the owner's answer and the affected requirement IDs, then update
  the PRD. When a later decision replaces an entry, change only its **Now**
  line.

## Timeline

| Date | Decision | Kind |
| --- | --- | --- |
| 2026-11-27 | [ADR-0001](adr/0001-hosting-platform.md) Hosting platform (accepted 2026-12-17: self-hosted Node + SQLite behind a Worker and a Cloudflare Tunnel) | Technical |
| 2026-11-28 | [ADR-0002](adr/0002-backend-stack.md) Backend stack | Technical |
| 2026-11-28 | [ADR-0003](adr/0003-system-of-record.md) System of record | Technical |
| 2026-12-02 | [ADR-0004](adr/0004-authentication.md) Authentication | Technical |
| 2026-12-03 | [ADR-0005](adr/0005-files-and-backups.md) Files and backups | Technical |
| 2026-12-03 | [ADR-0006](adr/0006-local-monorepo.md) Local monorepo | Technical |
| 2026-12-09 | [ADR-0007](adr/0007-data-grid.md) Data grid for the database viewer | Technical |
| 2026-12-10 | [Outbound order and reimbursement images](decisions.md#2026-12-10--outbound-order-and-reimbursement-images); [outbound flow additions](decisions.md#2026-12-10--outbound-flow-additions) | Business |
| 2026-12-11 | [ADR-0008](adr/0008-shipping-plans.md) Shipping plans stored on the outbound order record | Technical |
| 2026-12-11 | Box handling, inventory page, box permissions, batch completion, acting and the super admin badge, table display, TanStack stack, visual samples, implementation order ([decisions.md](decisions.md)) | Business |
| 2026-12-14 | [ADR-0009](adr/0009-overview-map.md) Mapbox for the Overview map | Technical |
| 2026-12-15 | [ADR-0010](adr/0010-audit-payloads.md) One payload format for audit updates | Technical |
| 2026-12-16 | [ADR-0011](adr/0011-email-sign-in.md) Email binding, code sign-in and sending | Technical |
| 2026-12-15 to 2026-12-21 | Outbound sections, inbound number, task settlement, unit-by-unit stock, warehouse cards, debug control, file storage, migration plan, box size, multiple returns removed, partner-set Settled, multi-product receipts, partner-only stock, batch, catalog and completed-order work, tracking number ([decisions.md](decisions.md#2026-12-15-to-2026-12-21--decisions-recorded-from-the-prd)) | Business |
| 2026-12-21 | Admin and partner permissions confirmed; inbound number only while acting; database page read only ([decisions.md](decisions.md#2026-12-21--admin-and-partner-permissions)) | Business |
| 2026-12-21 | Settlement module removed; flow map, its generator and the `ui-v01` prototype deleted ([decisions.md](decisions.md#2026-12-21--settlement-removed-flow-map-retired)) | Business |
| 2026-12-21 | Migration proposal withdrawn ([decisions.md](decisions.md#2026-12-21--migration-proposal-withdrawn)) | Business |
| 2026-12-22 | New frontend workspace restarted: React + TypeScript + Vite in `online/fe` ([decisions.md](decisions.md#2026-12-22--new-frontend-workspace-restarted)) | Business |
| 2026-12-22 | [ADR-0012](adr/0012-frontend-stack.md) Frontend stack and coexistence | Technical |
| 2026-12-23 | [ADR-0013](adr/0013-backend-workspace.md) Backend workspace migration | Technical |
| 2026-12-22 | Task category, per-piece reward and completed quantity kept but deferred to the TODO ([decisions.md](decisions.md#2026-12-22--unbuilt-task-features-deferred)) | Business |
| 2026-12-22 | Outbound orders take files only as box labels, enforced by the API ([decisions.md](decisions.md#2026-12-22--outbound-orders-take-only-box-labels)) | Business |
| 2026-12-22 | Glossary holds only terms in use: withdrawn and unbuilt terms deleted ([decisions.md](decisions.md#2026-12-22--glossary-holds-only-terms-in-use)) | Business |
| 2026-12-22 | Earlier outbound flow (draft, submit, complete, recall, cancel) removed; partners read custom values only ([decisions.md](decisions.md#2026-12-22--earlier-outbound-flow-removed)) | Business |
| 2026-12-22 | Admins keep uploading box labels in their own name ([decisions.md](decisions.md#2026-12-22--admins-upload-box-labels-in-their-own-name)) | Business |
| 2026-12-22 | Tracking number removed in favour of the inbound number; custom columns are visible to partners or admin only ([decisions.md](decisions.md#2026-12-22--tracking-number-and-partner-editable-columns-removed)) | Business |
| 2026-12-22 | Unbuilt receipt fields dropped: condition, source channel, carrier, tracking number, order/RMA reference ([decisions.md](decisions.md#2026-12-22--unbuilt-receipt-fields-dropped)) | Business |
| 2026-12-22 | Glossary definitions aligned with the code; "recently used products" dropped, product search deferred to the TODO ([decisions.md](decisions.md#2026-12-22--glossary-aligned-product-search-deferred)) | Business |
| 2026-12-22 | Requirements aligned with the code: settled lines stay editable, orders from tasks withdrawn, custom fields narrowed to text on outbound orders ([decisions.md](decisions.md#2026-12-22--requirements-aligned-with-the-code)) | Business |
| 2026-12-22 | Partner backup downloads leave out the audit log; admin snapshots keep it; the super admin badge is dropped ([decisions.md](decisions.md#2026-12-22--partner-backups-without-the-audit-log-badge-dropped)) | Business |
| 2026-12-22 | Partner backup downloads include the products and quantities of each receipt ([decisions.md](decisions.md#2026-12-22--receipt-products-in-partner-backups)) | Business |
| 2026-12-23 | [ADR-0014](adr/0014-single-database.md) One persistent SQLite database, data switching and JSON seeds retired | Technical |
| 2026-12-23 | [One outbound order lifecycle](decisions.md#2026-12-23--one-outbound-order-lifecycle) and list columns | Business |
| 2026-12-23 | [ADR-0015](adr/0015-online-entry-points.md) Online workspaces, local entry points and removal of the legacy application | Technical |
| 2026-12-23 | [Single ship date and History editing](decisions.md#2026-12-23--single-ship-date-and-history-editing) | Business |
| 2026-12-23 | [Outbound list visibility and layout](decisions.md#2026-12-23--outbound-list-visibility-and-layout) | Business |
| 2026-12-23 | [History grouped by ship date](decisions.md#2026-12-23--history-grouped-by-ship-date) | Business |
| 2026-12-23 | [Disposed and shipped stock tables](decisions.md#2026-12-23--disposed-and-shipped-stock-tables) | Business |
| 2026-12-23 | [Finance heading and manual stock settlement](decisions.md#2026-12-23--finance-heading-and-manual-stock-settlement) | Business |
| 2026-12-23 | [Super admin control of backups and logs](decisions.md#2026-12-23--super-admin-control-of-backups-and-logs) | Business |
| 2026-12-25 | [Backup selection](decisions.md#2026-12-25--backup-selection) | Business |
| 2026-12-25 | [Document selection](decisions.md#2026-12-25--document-selection) | Business |
| 2026-12-25 | [Settlement reconciliation](decisions.md#2026-12-25--settlement-reconciliation) | Business |
| 2026-12-25 | [Settlement marks and replacement balances](decisions.md#2026-12-25--settlement-marks-and-replacement-balances) | Business |
| 2026-12-25 | [Stock settlement provenance](adr/0016-stock-settlement-provenance.md) | ADR-0016 |
| 2026-12-25 | [Settlement product selection](decisions.md#2026-12-25--settlement-product-selection) | Business |
| 2026-12-25 | [Shared partner balances and payment confirmation](decisions.md#2026-12-25--shared-partner-balances-and-payment-confirmation) | Business |
| 2026-12-25 | [Partner cash ledger](adr/0017-partner-cash-ledger.md) | ADR-0017 |
| 2026-12-26 | [Local preview data](decisions.md#2026-12-26--local-preview-data) | Development |
| 2026-12-26 | [Overview map overlays](decisions.md#2026-12-26--overview-map-overlays) | UI |

## Not yet recorded here

The resolved questions R1–R49 moved to
[`decisions.md`](decisions.md#until-2026-12-08--early-questions-r1r49) on
2026-12-21.
