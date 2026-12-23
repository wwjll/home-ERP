# Messages and notifications

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

Not built yet; see `../TODO.md`.

Design: business events -> notification rules (who receives what) -> one message
per recipient in their inbox.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| MSG-01 | Each message has: recipient, level (`Info` / `Action required`), title and body in the recipient's language, link to the related record, read state, time. | Must | Proposed | Planned |
| MSG-02 | Notifications follow the event table below. | Must | Stated / Proposed | Planned |
| MSG-03 | `Action required` messages stay highlighted until the action is done (e.g. the task is submitted, the request is reviewed). | Should | Proposed | Planned |
| MSG-04 | Several events of the same type on the same record within 5 minutes are merged into one message. | Should | Proposed | Planned |
| MSG-05 | Admins can message one partner or broadcast; partners can message admins. | Should | Agreed | Planned |
| MSG-06 | Unread count; mark one or all as read. | Must | Agreed | Planned |
| MSG-07 | MCP tools to list unread messages and mark them read, so a scheduled Codex automation can pull and summarize the inbox. | Must | Stated | Planned |
| MSG-08 | Users can mute `Info` categories; `Action required` cannot be muted. | Could | Proposed | Planned |

| Event | Recipients | Level |
|---|---|---|
| Task assigned | Assigned partner | Action required |
| Task cancelled / approved / rejected | Assigned partner | Info / Info / Action required |
| Task submitted | All admins | Action required |
| Request submitted | All admins | Action required |
| Request approved / rejected | Partner | Info |
| Shipment batch completed | Partner | Info |
| Inbound notice created | Partner | Action required |
| Stock count difference | All admins | Action required |
| Custom field created / changed / deleted by a partner | All admins | Info |
| Partner's field globalized or locked by an admin | That partner | Info |
| Direct message / broadcast | Chosen recipients | Info |
