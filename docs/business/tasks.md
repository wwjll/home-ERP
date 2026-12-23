# Tasks

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| TSK-01 | Admins create tasks and assign each to exactly one partner. | Must | Stated | Implemented |
| TSK-02 | Fields: title, description, category label (`Paid task` / `Small task`), due date, reference document links. | Must | Stated | Partial |
| TSK-03 | Reward: none, fixed amount, or per piece (unit price × confirmed quantity), with a currency. The task's reward is the source of truth for pay; there are no separate rate tables. | Must | Stated | Partial |
| TSK-04 | Lifecycle: `Assigned` -> `In progress` -> `Submitted` -> `Approved` / `Rejected` (back to `In progress`); `Cancelled` at any point before approval. | Must | Proposed | Implemented |
| TSK-05 | Partners submit notes and completed quantity for per-piece tasks. Results support optional evidence files and external reference links. | Must | Proposed | Partial |
| TSK-07 | **Linked stock.** A task lists the stock lines it covers. The admin can link stock when creating the task, and the admin or the assigned partner can link or unlink stock until the task is approved or cancelled. Any unsettled stock line of the task's warehouse can be linked, whatever its status, unless another open task already links it. Linking part of a line splits the line and links that part; a line that belongs to an outbound order can only be linked whole. Linking changes nothing else about the stock: status and quantities stay as they are. Approving the task marks the linked lines settled; cancelling or rejecting it leaves them unchanged. Every link and unlink is written to the audit log with the product and quantity. A link stays on its line: when a later operation (processing, boxing) splits a linked line, the part split off is not linked. | Must | Stated | Implemented |
