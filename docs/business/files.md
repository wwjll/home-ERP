# Files and reference documents

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| FILE-01 | Accept box labels (OUT-06) and optional payment proofs (FIN-09). Each box label must identify the order and the box and use the `label` category. | Must | Agreed | Implemented |
| FILE-02 | Files have no expiry date. Admins set one storage cap for stored box labels on Files · Backup: 500 MB, 1 GB (default), 2 GB, 5 GB or no limit. When an upload brings the total over the cap, the oldest uploads are cleared first, never the new upload, until the total fits. | Must | Agreed | Implemented |
| FILE-03 | Super admins and admins may upload, see and download labels for all warehouses. Partners may do so only for their own warehouses. | Must | Agreed | Implemented |
| FILE-04 | For box labels, partners can delete their own uploads on records that are not finalized. Admins can delete any box label. | Must | Agreed | Implemented |
| FILE-05 | Images and PDFs only. Compress images on the phone to JPEG with a maximum dimension of 2000 px. Allow up to 10 MB per file and one current label per box. | Must | Agreed | Implemented |
| FILE-06 | Uploads require a connection and stay out of the offline outbox. Save outbound records independently so a failed label can be added later. | Must | Agreed | Implemented |
| FILE-07 | A cleared file keeps its metadata in state `cleared` and shows **File cleared**. Audit uploads, deletions and clearing (a system entry with the reason). Lowering the cap first shows how many files and megabytes would be cleared and needs confirmation; it then clears at once. | Must | Agreed | Implemented |
| FILE-08 | The Files page has two tabs. **Documents** shows usage and filters by state and linked outbound order; a filter applies as soon as it changes. Admins use the pencil to select individual documents or all deletable documents in the filtered list and confirm bulk deletion. Downloads remain individual. **Backup** holds the two storage caps, the backup frequency and the backup list (BKP-04, BKP-05). Record details show permitted delete controls. | Must | Agreed | Implemented |
| FILE-09 | Keep attachments under `.file/attachments/real/` on the server's own disk, locally and on the deployed machine (self-hosted, ADR-0001). The ERP enforces FILE-03 and FILE-04 for every request. | Must | Agreed | Implemented |
| FILE-10 | Keep one optional payment proof with its payment. Accept the same images and PDFs as box labels. Only company admins and that partner can preview and download it. Use the private FileStore. Proofs stay with payments, outside the box label list and its cleanup limit. | Must | Stated | Implemented |
| DOC-01 | Processing steps can link to specifications, SOPs and other reference documents at external URLs (PRC-03, `../TODO.md`). | Must | Stated | Planned |
| DOC-02 | Reference documents show as a link that opens in a new tab. | Should | Stated | Planned |
| DOC-03 | Upload box labels under FILE-01 to FILE-08. | Must | Proposed | Implemented |
| DOC-04 | Photos used for AI recognition go to the AI only and are not stored by the ERP. | Must | Stated | Planned |
