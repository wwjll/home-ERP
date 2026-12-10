# Glossary

> Use these terms consistently in docs, code, API and MCP tool names.

## People

| Term | Definition |
|------|------------|
| Admin | Business operator with full access. There are 2–3 admins with equal rights (v1). |
| Partner | A user who operates one or more home warehouses. One account per household (v1). Sees only their own warehouse data. Admins never own a home warehouse. |
| Act as a partner | An admin or the super admin temporarily uses the app as one partner, with that partner's view and rights only. Changes are audited with the admin as actor and the partner as "on behalf of". |
| Username | The name a user signs in with. Unique and fixed; set by an admin when creating the account. |
| Alias | A user's display name shown to others, e.g. `Lin family`. Unique; can be changed. |

## Places

| Term | Definition |
|------|------------|
| Home warehouse | Part of a partner's residence used to store products, receive returns and forward goods. A partner may operate several. Each has a North American street address. Its display name is generated as `<partner alias> · <city>`. |
| Commercial warehouse | A professional third-party warehouse that receives outbound shipments for resale. It is not stored on accounts or warehouses; an outbound order's destination names it. |

## Goods

| Term | Definition |
|------|------------|
| Product | A catalog entry identified by its code, with an optional category. |
| Code | Unique identifier of a product, usually the model code (e.g. `F5A+`). One code covers many units. Replaces the former SKU. |
| Stock line | A quantity of one product in one home warehouse sharing the same physical status, settled and multiple-returns values. Can be a single unit or a batch; partial operations split the line. Has notes. |
| Serial number | Per-unit identifier. Not tracked. |
| Physical status | Where an item is in the handling flow: `Pending`, `Available`, `Boxed`, `Shipped`, `On hold`, `Disposed`. |
| Settlement status | Whether the partner has been credited for the item: settled yes/no. Independent of physical status. |
| Multiple returns | Marks goods that have been returned more than once. Set by the partner when receiving. |
| Pending | Received but not yet processed. |
| Available | Processed; usable stock that can be packed into an outbound order. (Previously called "Ready to ship".) |
| Boxed | Packed into a submitted outbound order: still on hand, but frozen and no longer available stock. (Previously called "Allocated".) |
| Shipped | Left the home warehouse with a completed outbound order. |
| On hold | Has a problem that blocks normal handling. |
| Disposed | Written off (damaged, unsellable). |
| On hand | Quantity physically in the home warehouse: `Pending` + `Available` + `Boxed` + `On hold`. |
| Available quantity | Quantity in status `Available`: what can still be packed or used. |

## Flows

| Term | Definition |
|------|------------|
| Receipt | A record of goods arriving at a home warehouse. Types: `Return`, `Transfer`, `New stock`. All types are processed before becoming available. |
| AI recognition | Partner gives a photo of a package or label to the AI; the AI fills in a receipt for the partner to confirm. The photo is not stored in the ERP. |
| Inbound notice | Optional advance notice from an admin that a shipment (usually a transfer) is coming. |
| Processing | Work done on received items: inspect device condition, replace accessories, replace labels, package. The partner marks it done. |
| Outbound order | A partner-created (or admin-created) order to ship available stock to another place. Lists the boxes and what each box contains. An admin confirms completion, which deducts the stock. |
| Box | One package in an outbound order, with its products and quantities. |

## Work and money

| Term | Definition |
|------|------------|
| Task | Work an admin assigns to one specific partner. Its reward is the source of truth for pay. |
| Task reward | None, a fixed amount, or per piece (unit price × confirmed quantity), with a currency. |
| Task category | A label such as `Paid task` or `Small task`. Does not change behavior. |
| Request | Something a partner submits for admin approval: a reimbursement or a work claim. |
| Reimbursement | Request to be repaid for money the partner spent, e.g. buying consumables. |
| Work claim | Request to be paid for work done without a published task, e.g. when an admin forgot to create one. |
| Settlement statement | On-demand summary for one partner of selected unsettled lines (task rewards, approved requests, adjustments). Record only; no real payment. |
| Reporting currency | Currency used for totals (default CNY). Other amounts are converted with admin-maintained exchange rates. |

## System

| Term | Definition |
|------|------------|
| Record lock | Protection on records in a final state (e.g. settled), which only an admin can unlock, with a reason. |
| Audit log | Append-only record of every data change: who, when, via which channel, what changed. |
| Custom field | An extra field on a core entity, like adding a column in a spreadsheet. Global fields apply to all warehouses; warehouse fields apply to one partner's records. |
| Field lock | Admin protection on a custom field: partners cannot delete or rename it, but may leave it empty. |
| Reference document | An external URL for a product specification, SOP or other reference, displayed as a link card. |
| Notification event | A business event (e.g. task assigned) that creates messages for specific recipients according to notification rules. |
| Message | An item in a user's in-app inbox: a notification or a message written by a person. Level `Info` or `Action required`. |
| File | An image or PDF attached to an outbound order, task or request. |
| File category | Shipping label or packing list (`label`), or supporting evidence (`evidence`). |
| Expiry | When an uploaded file becomes eligible for cleanup. Permanent files have no expiry. |
| Outbox | On-device queue of saves that could not reach the server; retried automatically and by "Sync now". |
