# Product Requirements Document (PRD)

> Status: Draft v0.9
>
> **Source**: `Stated` = given by the owner; `Proposed` = suggested, awaiting
> confirmation; `Agreed` = proposed and accepted. Priority: Must / Should / Could.
> **Implementation**: `Implemented` = present in the current code; `Partial` =
> the main path exists but part of the row is missing or disabled; `Planned` =
> no current implementation. Withdrawn rows are kept in `withdrawn.md`.
> Rows state the current rule only; dates and former rules are in
> `../history/decisions.md`.
> Open questions: `open-questions.md`. Deferred work: `../TODO.md`.
> Hosting decision: `../history/adr/0001-hosting-platform.md`.
> Backend stack and system of record: `../history/adr/0002-backend-stack.md`,
> `../history/adr/0003-system-of-record.md`.
> Authentication: `../history/adr/0004-authentication.md`.
> Files and backups: `../history/adr/0005-files-and-backups.md`.

## 1. Roles and permissions

Model: role-based access control plus data scoping.

- **Super admin** (the owner, created by `npm run owner`; exactly one): has
  every admin right, manages admin accounts and warehouse addresses, imports
  past records and reads the database and the audit log; it has no override
  rights (SUP-01). Design: the Design section of
  [`super-admin.md`](super-admin.md#design).
- **Admin** (2–3 people, equal rights in v1): manages partner accounts and
  custom fields. Partner work (receiving, processing,
  stock lines, the catalog, shipping plans, shipment batches and their
  inbound numbers, completed batches) is done only while acting as a partner
  (OUT-07, CF-10).
- **Partner** (one account per household in v1): only their own home warehouses
  and their own orders and messages.
- Admins and the super admin never own a home warehouse. To work in a
  partner's warehouse they **act as that partner** from the floating
  **Act as a partner** control on Workspace and Finance pages, or from the **Act as a
  partner** tab of the **Accounts** page (PTN-03).

| Capability | Admin | Partner |
|---|---|---|
| Manage users (create, edit alias, deactivate) | Partners (super admin: all) | No |
| Manage product catalog (add, edit) | Act as the partner (CAT-01) | Yes |
| Custom fields | Global or per-warehouse fields; delete fields; edit values in any order state (CF-12) | Read values (CF-12); own-warehouse fields (paused until owner review, CF-03) |
| Record receipts | Act as the partner, then select their warehouse | Any owned warehouse |
| Process items (mark done) | Act as the partner, then select their stock line | Any owned warehouse, no approval needed |
| Edit stock lines (notes, dispose, restore) | Act as the partner (INV-08, INV-10) | Any owned warehouse |
| Statistics by product (FIN-01) | Read all warehouses | Read own warehouses |
| Reconcile settlements (FIN-02 to FIN-07) | All warehouses, including completion and reopening | Own warehouses, request edits after completion |
| Opening balance under Settlements (FIN-08) | Select a partner and set the opening balance once | Read the posted opening in own Records |
| Records under Settlements (FIN-09 to FIN-11) | All partners, confirm for the company | Own account, confirm personally |
| Outbound | Act as the partner to create shipping plans, edit boxes, arrange shipment batches, set inbound numbers, complete, return and restore boxes, release boxes and edit batch details (OUT-07, OUT-08, CF-10); in their own name upload box labels on plans and batches (OUT-06) | Own warehouse, including completed batch actions (OUT-07) |
| Act as a partner | Yes (PTN-03) | No |
| View, download and delete log entries | Super admin only (AUD-02, AUD-03) | No |
| Database page | Super admin only, read only (SUP-07) | No |
| Send messages (not built, MSG-05) | To anyone / broadcast | To admins |
| Storage settings, file management and taking backups | Yes, subject to BKP-05 | View backup times only |
| Download or delete database backups | Super admin only (BKP-05) | No |

**Finance** contains Settlements and Statistics for all roles. Statistics shows a read-only product comparison. Under Settlements, **New** and **Records** open separate pages. Records combines warehouse settlement sheets and partner account activity. Finance controls the stock line Settled flag (INV-04).

## 2. Requirement files

Each requirement ID lives in exactly one file. Withdrawn IDs are in `withdrawn.md`.

| File | IDs |
|---|---|
| [Authentication](authentication.md) | AUTH |
| [Super admin](super-admin.md) | SUP-01, SUP-03, SUP-05, SUP-06, SUP-07 |
| [Acting as a partner](acting-as-partner.md) | PTN-03; SUP-04 |
| [Audit log](audit.md) | AUD |
| [Partners and warehouses](warehouses.md) | PTN-01, PTN-02, PTN-05 |
| [Product catalog](products.md) | CAT |
| [Custom fields](custom-fields.md) | CF-01, CF-02, CF-03, CF-04, CF-05, CF-06, CF-07, CF-08, CF-09, CF-11, CF-12 |
| [Receiving](receiving.md) | RCV |
| [Inventory](inventory.md) | INV |
| [Settlements](settlements.md) | FIN-01 to FIN-07 |
| [Partner accounts and transactions](transactions.md) | FIN-08 to FIN-11 |
| [Processing](processing.md) | PRC |
| [Outbound: shipping plans](outbound-plans.md) | OUT-01, OUT-03, OUT-04, OUT-05, OUT-07 |
| [Outbound: boxes](outbound-boxes.md) | OUT-06, OUT-09 |
| [Outbound: shipment batches and inbound numbers](outbound-batches.md) | OUT-08; CF-10 |
| [Outbound: the outbound list and completed batches](outbound-orders.md) | OUT-10; LCK-03 |
| [Messages and notifications](messages.md) | MSG |
| [Files and reference documents](files.md) | FILE; DOC |
| [Online first with offline fallback](offline.md) | OFF |
| [Web UI](../ui/style.md) | UI |
| [Backup](../tech/backup.md) | BKP |
| [Development data](../tech/development.md) | — |
| [Non-functional requirements](../tech/nfr.md) | NFR |
| [AI access (MCP)](../tech/ai/mcp.md) | AI; LCK-04 |
| [Glossary](glossary.md) | — |
| [Open questions](open-questions.md) | — |
| [Withdrawn requirements](withdrawn.md) | Withdrawn IDs |
