# Outbound: shipping plans

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| OUT-01 | Partners create outbound orders as shipping plans, usually after an admin task or a verbal agreement. Admins and the super admin create and edit plans only while acting as the partner (OUT-07). | Must | Stated | Implemented |
| OUT-03 | An order has a destination (the commercial warehouse or other address it ships to; optional, because imported shipments may not know it) and a list of one or more boxes; each box lists products and quantities taken from `Available` stock. Box contents differ from box to box; each box is filled independently. The order's item totals are the sum of its boxes. | Must | Stated | Implemented |
| OUT-04 | **Shipping plan.** A plan has a title, destination, notes and its boxes; the inbound number is set on each shipment batch (CF-10). Saving a plan, adding a box or editing a box reserves the box contents at once: available stock lines of the code are taken oldest first and become `Boxed`, splitting a line when only part of it is needed. Each box keeps the exact stock lines it took, so receipt and settled information stays with the box. Editing a box changes only the difference. A partly filled plan also reserves what it contains. There are no drafts. The plan shows how many boxes are in shipment batches, for example "2/5 boxes assigned". | Must | Stated | Implemented |
| OUT-05 | Optional ship date, recorded by the partner as the date of a shipment batch (OUT-08). | Should | Proposed | Implemented |
| OUT-07 | Creating and editing plans, arranging shipment batches, completing boxes and batches, returning and restoring boxes, releasing boxes and editing completed orders without batches (OUT-10) are partner operations. Admins and the super admin do them only while acting as the partner (PTN-03); the audit log records both users. In their own name admins only edit custom values (CF-12) and upload or delete box labels on plans and batches (OUT-06, FILE-04). | Must | Stated | Implemented |
