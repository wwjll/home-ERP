# Files and reference documents

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| FILE-01 | Attach files to tasks and requests, and box labels to outbound orders (OUT-06). An outbound order takes no other files: an upload that names no box is refused. Categories are label (shipping labels and packing lists) and evidence (receipts and result photos). | Must | Agreed | Implemented |
| FILE-02 | Files have no expiry date. Admins set one storage cap for stored attachments on Files · Backup: 500 MB, 1 GB (default), 2 GB, 5 GB or no limit. When an upload brings the total over the cap, the oldest uploads are cleared first, never the new upload, until the total fits. | Must | Agreed | Implemented |
| FILE-03 | A user who can edit the record can upload. Super admins and admins can see and download any attachment. Partners can see and download outbound files for their own warehouse, task files for tasks assigned to them, and request files for requests they submitted. | Must | Agreed | Implemented |
| FILE-04 | Partners can delete their own uploads on records that are not finalized. Admins can delete any file. | Must | Agreed | Implemented |
| FILE-05 | Images and PDFs only. Compress images on the phone to JPEG with a maximum dimension of 2000 px. Cap uploads at 10 MB per file and 10 stored files per record; box labels are limited to one per box instead. | Must | Agreed | Partial |
| FILE-06 | Uploads require a connection and stay out of the offline outbox. Save the record independently so a failed attachment can be added later. | Must | Agreed | Implemented |
| FILE-07 | A cleared file keeps its metadata in state `cleared` and shows **File cleared**. Audit uploads, deletions and clearing (a system entry with the reason). Lowering the cap first shows how many files and megabytes would be cleared and needs confirmation; it then clears at once. | Must | Agreed | Implemented |
| FILE-08 | The Files page has two tabs. **Documents** shows usage and filters by category, state and linked record; a filter applies as soon as it changes. Admins can select files for bulk deletion. **Backup** holds the two storage caps, the backup frequency and the backup list (BKP-04, BKP-05). Record details show permitted delete controls. | Must | Agreed | Implemented |
| FILE-09 | Keep attachments under `.file/attachments/` by data set on the server's own disk, locally and on the deployed machine (self-hosted, ADR-0001). The ERP enforces FILE-03 and FILE-04 for every request. | Must | Agreed | Implemented |
| DOC-01 | Processing steps and tasks can link to specifications, SOPs and other reference documents at external URLs. A task holds one link; links on processing steps are not built (PRC-03, `../TODO.md`). | Must | Stated | Partial |
| DOC-02 | Reference documents show as a link that opens in a new tab. | Should | Stated | Implemented |
| DOC-03 | Supporting images and PDFs are uploaded to eligible records under FILE-01 to FILE-08. | Must | Proposed | Implemented |
| DOC-04 | Photos used for AI recognition go to the AI only and are not stored by the ERP. | Must | Stated | Planned |
