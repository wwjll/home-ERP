# Glossary

> Use these terms consistently in docs, code, API and MCP tool names.

## People

| Term | Definition |
|------|------------|
| Admin | Business operator: manages partner accounts, assigns and approves tasks, reviews requests and manages custom fields. Does partner work only while acting as a partner. There are 2–3 admins with equal rights (v1). |
| Super admin | The owner: exactly one account, with every admin right plus managing admin accounts and warehouse addresses, import entries, the database page and the audit log (SUP-01). |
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
| Code | Unique identifier of a product, usually the model code (e.g. `F5A+`). One code covers many units. |
| Stock line | A quantity of one product in one home warehouse sharing the same physical status and settled value. Can be a single unit or a batch; partial operations split the line. Has notes and an optional delivery due date (应送货时间). |
| Physical status | Where an item is in the handling flow: `Pending`, `Available`, `Boxed`, `Shipped`, `Disposed`. |
| Settled | Whether the partner has been credited for the item: settled yes/no. Set by the partner, and set automatically on linked stock when a task is approved (INV-04). Independent of physical status. |
| Pending | Received but not yet processed. |
| Available | Processed stock that can be packed into a shipping plan. |
| Boxed | Reserved in a box of a saved shipping plan: still on hand, but no longer available stock. |
| Shipped | Left the home warehouse when its box was completed in a shipment batch. |
| Disposed | Written off (damaged, unsellable). |
| On hand | Quantity physically in the home warehouse: `Pending` + `Available` + `Boxed`. |
| Available quantity | Quantity in status `Available`: what can still be packed or used. |

## Flows

| Term | Definition |
|------|------------|
| Receipt | A record of goods arriving at a home warehouse. Types: `Return`, `Transfer`, `Purchase`, `Other`. All types are processed before becoming available. |
| Processing | Work done on received items: inspect device condition, replace accessories, replace labels, package. The partner marks it done. |
| Outbound order | The record for shipping stock to another place, with its boxes and what each box contains. It is created as a shipping plan, and its boxes ship in shipment batches. The list shows it under Plan, Process and History (OUT-10). |
| Shipping plan | An outbound order while boxes are packed and assigned to shipment batches: title, destination, notes and boxes. Saving it reserves the box contents (OUT-04). |
| Box | One package in an outbound order, with its products and quantities and an optional size, weight and label. |
| Shipment batch | Boxes of one shipping plan that ship together. Batches share the plan title and have their own optional ship date and inbound number. `Processing` until every box is completed or returned, then `Completed` (OUT-08). |
| Inbound number | The number a shipment is received under at its destination; it is also the tracking number. Optional; belongs to a shipment batch (CF-10). |

## Work and money

| Term | Definition |
|------|------------|
| Task | Work an admin assigns to one specific partner. Its reward is the source of truth for pay. |
| Task reward | A fixed amount with a currency. |
| Request | Something a partner submits for admin approval: a reimbursement or a work claim. |
| Reimbursement | Request to be repaid for money the partner spent, e.g. buying consumables. |
| Work claim | Request to be paid for work done without a published task, e.g. when an admin forgot to create one. |

## System

| Term | Definition |
|------|------------|
| Audit log | Append-only record of every data change: who, when, via which channel, what changed. |
| Import entry | A receipt, processing record or outbound order of the past, entered by the super admin while acting as the partner, with its original date and tagged "Imported" (SUP-06). |
| Custom field | An extra field on outbound orders, shown as a column in the outbound list. Global fields apply to all warehouses; warehouse fields apply only to the orders of one warehouse. |
| Reference document | An external URL for a product specification, SOP or other reference, opened from a link. |
| File | An image or PDF: the label of a box, or an attachment of a task or request. |
| File category | Shipping label or packing list (`label`), or supporting evidence (`evidence`). |
| Storage cap | The limit on stored attachments (1 GB by default, FILE-02) or on database backups (500 MB by default, BKP-02). Above it, the oldest are removed first; the newest is always kept. |
