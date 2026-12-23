# Receiving

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| RCV-01 | Partners create receipts themselves; this is the main path because daily returns are not announced. | Must | Stated | Implemented |
| RCV-02 | Receipt fields: type (`Purchase` for new stock, `Return`, `Transfer` or `Other`, explained in the notes), one or more product items with a quantity for each, and notes. A single receipt shares its warehouse, type, notes and import date across all items. Duplicate products are not allowed in one receipt. Anything else worth keeping goes in the notes. | Must | Stated; multi-product receipt agreed | Implemented |
| RCV-03 | v1: all receipt data is entered manually, helped by product search. The search is not built: the product is picked from a plain list (`TODO.md`). Barcode scanning is deferred (`TODO.md`). | Must | Stated | Partial |
| RCV-04 | AI recognition on the spot: the partner gives the AI a photo; the AI proposes the receipt via MCP; the partner confirms before it is saved. Optional; no drafts are kept. | Should | Stated | Planned |
| RCV-05 | Admins may create an inbound notice for an expected shipment (typically a transfer). The partner confirms on arrival and reports discrepancies. Not built (`../TODO.md`). | Should | Agreed | Planned |
| RCV-06 | All received items, including transfers, start as `Pending` and must be processed before becoming `Available`. | Must | Stated | Implemented |
