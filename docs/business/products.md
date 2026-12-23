# Product catalog

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| CAT-01 | A product is identified by a unique **code**, usually the model code (e.g. `F5A+`, `P2`, `NT2`), and has an optional category with Chinese and English labels. Product lists, stock lines and product selectors display the category in the active UI language. One code covers many units; stock is counted per code. The catalog page filters the products by **category** (all categories or one), like the inventory page (INV-09). Partners add and edit products; admins and the super admin do so only while acting as a partner. | Must | Stated | Implemented |
| CAT-02 | Each product records when it was created. Products cannot be imported with a past date (SUP-06). | Must | Stated | Implemented |
