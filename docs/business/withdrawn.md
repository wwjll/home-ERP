# Withdrawn requirements

These requirement IDs are retained here for traceability. They no longer
apply to the current product. The reason and date remain in
`docs/history/decisions.md`.

| ID | Former requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| SUP-02 | Withdrawn with the override rights of SUP-01: was invariants and audit entries for super admin edits outside the lifecycle. Every edit is audited under AUD-01. | — | Withdrawn 2026-12-21 | Withdrawn |
| SUP-08 | Withdrawn: the database page is read only (SUP-07). Data is changed only on the business screens, under their permissions. | — | Withdrawn 2026-12-21 | Withdrawn |
| PTN-04 | Withdrawn (2026-12-08): admins no longer own warehouses, so there is no self-approval. | — | Stated | Withdrawn |
| PRC-04 | Replaced on 2026-12-16 by TSK-07: stock is linked to a task directly, and processing records are not linked to tasks. | — | Replaced | Withdrawn |
| OUT-02 | Withdrawn (2026-12-22): was generating an outbound order from a task, prefilled and linked. It was never built; a task links stock directly instead (TSK-07). | — | Withdrawn 2026-12-22 | Withdrawn |
| TSK-06 | Withdrawn (2026-12-21): was approved task rewards becoming settlement lines. Settlement is removed; the reward stays on the task as a record (TSK-03). | — | Withdrawn 2026-12-21 | Withdrawn |
| REQ-04 | Withdrawn (2026-12-21): was approved requests becoming settlement lines. Settlement is removed; the approved amount stays on the request (REQ-03). | — | Withdrawn 2026-12-21 | Withdrawn |
| STL-01 | Withdrawn (2026-12-21): was settlement lines from task rewards, requests and adjustments. | — | Withdrawn 2026-12-21 | Withdrawn |
| STL-02 | Withdrawn (2026-12-21): was the settlement currencies (CNY, USD, CAD, crypto). Task rewards and requests still store an amount with its currency (TSK-03, REQ-01). | — | Withdrawn 2026-12-21 | Withdrawn |
| STL-03 | Withdrawn (2026-12-21): was on-demand statements, issued and marked paid. | — | Withdrawn 2026-12-21 | Withdrawn |
| STL-04 | Withdrawn (2026-12-21): was statement totals in a reporting currency with exchange rates. | — | Withdrawn 2026-12-21 | Withdrawn |
| UI-08 | Withdrawn (2026-12-21): was an admin-only System Flow Overview generated from the prototype's flow map. The flows are simple enough for the PRD; the map and its generator are deleted. | — | Withdrawn 2026-12-21 | Withdrawn |
| BKP-01 | Withdrawn (2026-12-17): was seven days of D1 Time Travel history. Hosting is self-hosted Node + SQLite (ADR-0001), so database history comes from the snapshots in BKP-02. | Must | Agreed; withdrawn 2026-12-17 | Withdrawn |
| BKP-06 | Withdrawn (2026-12-17): was Cron-triggered exports to R2 on Cloudflare. The deployed server runs the same scheduler, so BKP-04 applies unchanged (ADR-0005). | Should | Proposed 2026-12-17; withdrawn 2026-12-17 | Withdrawn |
| DEV-01 | Withdrawn. The floating control switched between two data sets. | Should | Stated | Withdrawn |
| DEV-02 | Withdrawn. Reset deleted a database and reloaded its seed files. | Should | Stated | Withdrawn |
| DEV-03 | Withdrawn. Save exported one JSON file per table for later seeding. | Should | Stated | Withdrawn |
