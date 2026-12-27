# Audit log

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| AUD-01 | Business writes add audit entries with time (UTC), user, channel (`web` / `mcp` / `system`), entity and record, action, changed fields with old and new values (ADR-0010), and reason when required. | Must | Agreed | Implemented |
| AUD-02 | Entries cannot be edited. Only the super admin using their own account can delete selected entries on the Log page after confirmation. Delete all selected IDs together and log the actor, count and deleted IDs in one new entry without copying the original payloads. Never change business records or existing snapshots. | Must | Agreed | Implemented |
| AUD-03 | Only the super admin using their own account can view the log or download selected entries as one JSON file with complete payloads. Other roles cannot access the log through the API or backup downloads (BKP-05). Outbound order details show no change history. | Should | Stated | Implemented |
| AUD-05 | Entries have no automatic expiry. Only explicit deletions under AUD-02 remove them. | Should | Agreed | Implemented |
