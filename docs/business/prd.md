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
- **Admin** (2–3 people, equal rights in v1): manages partner accounts,
  creates, assigns and approves tasks, reviews requests, and manages custom
  fields. Partner work (receiving, processing,
  stock lines, the catalog, shipping plans, shipment batches and their
  inbound numbers, completed orders) is done only while acting as a partner
  (OUT-07, CF-10).
- **Partner** (one account per household in v1): only their own home warehouses
  and their own tasks, orders, requests and messages.
- Admins and the super admin never own a home warehouse. To work in a
  partner's warehouse they **act as that partner** from the floating
  **Act as a partner** control on workspace pages, or from the **Act as a
  partner** tab of the **Accounts** page (PTN-03).

| Capability | Admin | Partner |
|---|---|---|
| Manage users (create, edit alias, deactivate) | Partners (super admin: all) | No |
| Manage product catalog (add, edit) | Act as the partner (CAT-01) | Yes |
| Custom fields | Global or per-warehouse fields; delete fields; edit values in any order state (CF-12) | Read values (CF-12); own-warehouse fields (paused until owner review, CF-03) |
| Record receipts | Act as the partner, then select their warehouse | Any owned warehouse |
| Process items (mark done) | Act as the partner, then select their stock line | Any owned warehouse, no approval needed |
| Edit stock lines (notes, settled, dispose, restore) | Act as the partner (INV-08, INV-10) | Any owned warehouse |
| Outbound | Act as the partner to create shipping plans, edit boxes, arrange shipment batches, set inbound numbers, complete, return and restore boxes, release boxes and edit completed orders (OUT-07, OUT-08, CF-10); in their own name upload box labels on plans and batches (OUT-06) | Own warehouse, including editing completed orders (OUT-07) |
| Act as a partner | Yes (PTN-03) | No |
| Create and assign tasks | Yes | No |
| Link stock to open tasks | Yes, in their own name or while acting (TSK-07) | Own tasks |
| Work on and submit tasks | Act as the partner | Own tasks |
| Submit reimbursements and work claims | Act as the partner | Yes |
| Approve tasks and requests | Yes | No |
| Log | Super admin only (AUD-03); admins have no access | No |
| Database page | Super admin only, read only (SUP-07) | No |
| Send messages (not built, MSG-05) | To anyone / broadcast | To admins |
| Storage settings, file management and backups | Yes | Download a copy of their own data only (BKP-05) |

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
| [Processing](processing.md) | PRC |
| [Outbound: shipping plans](outbound-plans.md) | OUT-01, OUT-03, OUT-04, OUT-05, OUT-07 |
| [Outbound: boxes](outbound-boxes.md) | OUT-06, OUT-09 |
| [Outbound: shipment batches and inbound numbers](outbound-batches.md) | OUT-08; CF-10 |
| [Outbound: the outbound list and completed orders](outbound-orders.md) | OUT-10; LCK-03 |
| [Tasks](tasks.md) | TSK |
| [Requests](requests.md) | REQ |
| [Messages and notifications](messages.md) | MSG |
| [Files and reference documents](files.md) | FILE; DOC |
| [Online first with offline fallback](offline.md) | OFF |
| [Web UI](../ui/style.md) | UI |
| [Backup](../tech/backup.md) | BKP |
| [Development tools](../tech/development.md) | DEV |
| [Non-functional requirements](../tech/nfr.md) | NFR |
| [AI access (MCP)](../tech/ai/mcp.md) | AI; LCK-04 |
| [Glossary](glossary.md) | — |
| [Open questions](open-questions.md) | — |
| [Withdrawn requirements](withdrawn.md) | Withdrawn IDs |
