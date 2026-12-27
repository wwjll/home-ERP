# Withdrawn requirements

These requirement IDs are retained here for traceability. They no longer
apply to the current product. The reason and date remain in
`docs/history/decisions.md`.

| ID | Former requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| SUP-02 | Withdrawn with the override rights of SUP-01: was invariants and audit entries for super admin edits outside the lifecycle. Every edit is audited under AUD-01. | — | Withdrawn 2026-12-21 | Withdrawn |
| SUP-08 | Withdrawn: the database page is read only (SUP-07). Data is changed only on the business screens, under their permissions. | — | Withdrawn 2026-12-21 | Withdrawn |
| PTN-04 | Withdrawn (2026-12-08): admins no longer own warehouses, so there is no self-approval. | — | Stated | Withdrawn |
| PRC-04 | Replaced on 2026-12-16 by TSK-07: stock links moved to tasks. Both workflows have since been withdrawn. | — | Replaced | Withdrawn |
| OUT-02 | Withdrawn (2026-12-22): was generating an outbound order from a task, prefilled and linked. It was never built; tasks linked stock directly (TSK-07). | — | Withdrawn 2026-12-22 | Withdrawn |
| TSK-01 | Admins create tasks and assign each to exactly one partner. | Must | Stated (withdrawn 2026-12-23) | Withdrawn |
| TSK-02 | Fields: title, description, category label (`Paid task` / `Small task`), due date, reference document links. | Must | Stated (withdrawn 2026-12-23) | Withdrawn |
| TSK-03 | Reward: none, fixed amount, or per piece (unit price × confirmed quantity), with a currency. The task's reward is the source of truth for pay; there are no separate rate tables. | Must | Stated (withdrawn 2026-12-23) | Withdrawn |
| TSK-04 | Lifecycle: `Assigned` -> `In progress` -> `Submitted` -> `Approved` / `Rejected` (back to `In progress`); `Cancelled` at any point before approval. | Must | Proposed (withdrawn 2026-12-23) | Withdrawn |
| TSK-05 | Partners submit notes and completed quantity for per-piece tasks. Results support optional evidence files and external reference links. | Must | Proposed (withdrawn 2026-12-23) | Withdrawn |
| TSK-06 | Withdrawn (2026-12-21): was approved task rewards becoming settlement lines. The reward then stayed on the task (TSK-03). | — | Withdrawn 2026-12-21 | Withdrawn |
| TSK-07 | **Linked stock.** A task lists the stock lines it covers. The admin can link stock when creating the task, and the admin or the assigned partner can link or unlink stock until the task is approved or cancelled. Any unsettled stock line of the task's warehouse can be linked, whatever its status, unless another open task already links it. Linking part of a line splits the line and links that part; a line that belongs to an outbound order can only be linked whole. Linking changes nothing else about the stock: status and quantities stay as they are. Approving the task marks the linked lines settled; cancelling or rejecting it leaves them unchanged. Every link and unlink is written to the audit log with the product and quantity. A link stays on its line: when a later operation (processing, boxing) splits a linked line, the part split off is not linked. | Must | Stated (withdrawn 2026-12-23) | Withdrawn |
| REQ-01 | Reimbursement: partner submits an expense with description, amount, currency, date and at most one evidence image. Further evidence means a separate reimbursement. A related task is named in the description. | Must | Stated (withdrawn 2026-12-23) | Withdrawn |
| REQ-02 | Work claim: partner requests payment for work done without a task, with description, proposed amount and optional evidence files. | Must | Stated (withdrawn 2026-12-23) | Withdrawn |
| REQ-03 | Lifecycle: `Submitted` -> `Approved` (admin may adjust the amount) / `Rejected` (with reason); partner may withdraw before review. | Must | Proposed (withdrawn 2026-12-23) | Withdrawn |
| REQ-04 | Withdrawn (2026-12-21): was approved requests becoming settlement lines. The approved amount then stayed on the request (REQ-03). | — | Withdrawn 2026-12-21 | Withdrawn |
| STL-01 | Withdrawn (2026-12-21): was settlement lines from task rewards, requests and adjustments. | — | Withdrawn 2026-12-21 | Withdrawn |
| STL-02 | Withdrawn (2026-12-21): was the settlement currencies (CNY, USD, CAD, crypto). Task rewards and requests then stored an amount with its currency (TSK-03, REQ-01). | — | Withdrawn 2026-12-21 | Withdrawn |
| STL-03 | Withdrawn (2026-12-21): was on-demand statements, issued and marked paid. | — | Withdrawn 2026-12-21 | Withdrawn |
| STL-04 | Withdrawn (2026-12-21): was statement totals in a reporting currency with exchange rates. | — | Withdrawn 2026-12-21 | Withdrawn |
| UI-08 | Withdrawn (2026-12-21): was an admin-only System Flow Overview generated from the prototype's flow map. The flows are simple enough for the PRD; the map and its generator are deleted. | — | Withdrawn 2026-12-21 | Withdrawn |
| BKP-01 | Withdrawn (2026-12-17): was seven days of D1 Time Travel history. Hosting is self-hosted Node + SQLite (ADR-0001), so database history comes from the snapshots in BKP-02. | Must | Agreed; withdrawn 2026-12-17 | Withdrawn |
| BKP-06 | Withdrawn (2026-12-17): was Cron-triggered exports to R2 on Cloudflare. The deployed server runs the same scheduler, so BKP-04 applies unchanged (ADR-0005). | Should | Proposed 2026-12-17; withdrawn 2026-12-17 | Withdrawn |
| DEV-01 | Withdrawn. The floating control switched between two data sets. | Should | Stated | Withdrawn |
| DEV-02 | Withdrawn. Reset deleted a database and reloaded its seed files. | Should | Stated | Withdrawn |
| DEV-03 | Withdrawn. Save exported one JSON file per table for later seeding. | Should | Stated | Withdrawn |
