# Audit log

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| AUD-01 | Business record creation, updates and deletions are written to an append-only audit log: time (UTC), user, channel (`web` / `mcp` / `system`), entity and record, action, changed fields with old and new values (one format for every update, ADR-0010), and reason when required. | Must | Agreed | Implemented |
| AUD-02 | Nobody can edit or delete audit entries through the UI or MCP. | Must | Agreed | Implemented |
| AUD-03 | Only the super admin reads the audit log: the **Log** page under Administration and the change history on task and request details. Admins and partners have no audit access, and the API refuses their reads. The one exception is the full database backup an admin downloads, which contains the log (BKP-05); a partner's download does not. Outbound order details show no change history. | Should | Stated | Implemented |
| AUD-05 | Audit entries are kept indefinitely. | Should | Agreed | Implemented |
