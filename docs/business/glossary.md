# Glossary

> Use these terms consistently in docs, code, API and MCP tool names.

## People

| Term | Definition |
|------|------------|
| Admin | Business operator: manages partner accounts and custom fields. Does partner work only while acting as a partner. There are 2–3 admins with equal rights (v1). |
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
| Stock line | A quantity of one product in one home warehouse sharing the same physical status and settled value. Can be a single unit or a batch; partial operations split the line. Has notes and an optional ship date (送仓日期). |
| Physical status | Where an item is in the handling flow: `Pending`, `Available`, `Boxed`, `Shipped`, `Disposed`. |
| Settled | A yes/no stock line flag controlled by Finance. Disposed units never carry a mark (INV-04). |
| Pending | Received but not yet processed. |
| Available | Processed stock that can be packed into a shipping plan. |
| Boxed | Reserved in a box of a saved shipping plan: still on hand, but no longer available stock. |
| Shipped | Left the home warehouse when its box was completed in a shipment batch. |
| Settlement sheet | One warehouse's recorded quantities by product and stock status (available and shipped), including historical entries. Earlier sheets may have only product totals. Admin completion applies the marks to available and shipped stock (FIN-03). |
| Supplementary sheet | Quantity of settled stock disposed of, tracked through replacement and restoration (FIN-06). |
| Opening balance | The partner's signed opening amount minus the amount already settled before setup (FIN-08). |
| Cash balance | Opening balance plus confirmed payments minus net posted settlements from the partner’s perspective. The company sees the opposite sign. |
| Payment | A company payment to a partner. Both parties must confirm before posting. |
| Product balance | Outstanding replacement units by warehouse and product. Positive for partners and negative for admins (FIN-07). |
| Disposed | Written off (damaged, unsellable). |
| On hand | Quantity physically in the home warehouse: `Pending` + `Available` + `Boxed`. |
| Available quantity | Quantity in status `Available`: what can still be packed or used. |

## Flows

| Term | Definition |
|------|------------|
| Receipt | A record of goods arriving at a home warehouse. Types: `Return`, `Transfer`, `Purchase`, `Other`. All types are processed before becoming available. |
| Processing | Work done on received items: inspect device condition, replace accessories, replace labels, package. The partner marks it done. |
| Outbound order | The record for shipping stock to another place, with its boxes and what each box contains. It is created as a shipping plan, and its boxes ship in shipment batches. Plan shows orders with unassigned boxes. Process and History show their batches independently (OUT-10). |
| Shipping plan | An outbound order while boxes are packed and assigned to shipment batches: title, destination, notes and boxes. Saving it reserves the box contents (OUT-04). |
| Box | One package in an outbound order, with its products and quantities and an optional size, weight and label. |
| Shipment batch | Boxes of one shipping plan that ship together. Batches share the plan title and notes and have their own optional ship date and inbound number. `Processing` until every box is completed or returned, then `Completed` (OUT-08). |
| Inbound number | The number a shipment is received under at its destination; it is also the tracking number. Optional; belongs to a shipment batch (CF-10). |

## System

| Term | Definition |
|------|------------|
| Audit log | Record of who changed what, when and through which channel. Entries cannot be edited. Selected entries can be deleted under AUD-02. |
| Import entry | A receipt, processing record or outbound order of the past, entered by the super admin while acting as the partner, with its original date and tagged "Imported" (SUP-06). |
| Custom field | An extra field on outbound orders, shown as a column in the outbound list. Global fields apply to all warehouses; warehouse fields apply only to the orders of one warehouse. |
| Reference document | An external URL for a product specification, SOP or other reference, opened from a link. |
| File | An image or PDF attached to an outbound box as its label (`label`) or to a payment as its optional proof (FILE-10). |
| Storage cap | The limit on stored box labels (1 GB by default, FILE-02, excluding payment proofs) or on database backups (500 MB by default, BKP-02). Above it, the oldest are removed first; the newest is always kept. |
