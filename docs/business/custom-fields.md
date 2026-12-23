# Custom fields

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

Goal: most of the flexibility of spreadsheets without giving up a structured core.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| CF-01 | Custom fields exist on outbound orders only and hold text of up to 500 characters. | Must | Agreed; narrowed to current use | Implemented |
| CF-02 | Admins create fields for all warehouses or one warehouse, with a visibility: visible to partners (the default) or admin only. A Chinese and an English name are both required; the UI shows only the name for the current language and never mixes languages in column headers. | Must | Agreed | Implemented |
| CF-03 | Partners create fields that apply only to their own warehouse's records. Built behind the `partnerColumns` flag (`online/be/src/order-fields.ts`, `online/fe/src/app/navigation.ts`) and paused until the owner reviews the admin version. | Must | Agreed | Partial |
| CF-04 | Admins can apply a partner's field to all warehouses (making it global). Not built (`../TODO.md`). | Must | Stated | Planned |
| CF-05 | Admins can lock any field: partners can then not delete or rename it, but may leave its value empty. Not built (`../TODO.md`). | Must | Stated | Planned |
| CF-06 | Creating, changing, deleting, globalizing or locking a field definition creates notifications (MSG-02, not built). Creations, deletions and value changes go to the audit log. | Must | Stated | Partial |
| CF-07 | Custom fields can be used in list filters and sorting. | Should | Proposed | Planned |
| CF-08 | Free-form tags on any record. | Could | Proposed | Planned |
| CF-09 | Admins delete a custom field. Deleting removes its values on every record, asks for a second confirmation in which the admin types the column name, and writes an audit entry with the number of values removed. | Must | Stated | Implemented |
| CF-11 | Two fields that can show in the same table may not share a Chinese or English name: a field for all warehouses is unique among all fields; a warehouse field is unique among fields for all warehouses and that warehouse. | Must | Proposed | Implemented |
| CF-12 | Admins and the super admin edit custom values on outbound orders in any state, including orders with completed batches, in their own name. Partners see the values of fields visible to them and do not edit them. | Must | Stated | Implemented |
