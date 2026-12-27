# Processing

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| PRC-01 | A processing record covers one stock line (or part of one) and lists the steps done: inspect device condition, replace accessories, replace labels, package. | Must | Stated | Implemented |
| PRC-02 | The partner marks processing done; no admin approval. Items become `Available`. | Must | Stated | Implemented |
| PRC-03 | Each processing step can link to its SOP (DOC-01). Not built (`../TODO.md`). | Should | Stated | Planned |
| PRC-05 | Processing takes a **disposed** quantity besides the processed quantity. Disposed units are damaged: they leave `Pending` as `Disposed` and never become `Available`. Processing can dispose of all units. Confirm any legacy settled disposal with a note and a supplementary sheet. Newly available unsettled units automatically cover outstanding supplements (FIN-06). | Must | Stated | Implemented |

Recording accessories consumed during processing: deferred (`TODO.md`).
