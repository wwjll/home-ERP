# Online first with offline fallback

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| OFF-01 | The app is online first: every save goes to the server immediately. | Must | Stated | Implemented |
| OFF-02 | If a save fails because there is no connection, it is kept on the device in an outbox and the form is not lost. | Must | Stated | Planned |
| OFF-03 | Unsynced items are shown in a persistent banner with a count, and the user is reminded repeatedly (on reconnect, on app open, and periodically) until they are synced. | Must | Stated | Planned |
| OFF-04 | A "Sync now" button retries all unsynced items on demand; the app also retries automatically when the connection returns. | Must | Stated | Planned |
| OFF-05 | When an item syncs, the server re-validates it against current data. If it is no longer valid (e.g. stock already boxed elsewhere), it is not applied and is shown to the user as "needs attention" with the reason. | Must | Proposed | Planned |
| OFF-06 | Each queued item carries a unique ID so a retry never creates duplicates. | Must | Proposed | Planned |
| OFF-07 | Reading data offline shows the last loaded data, clearly marked with its time. | Should | Proposed | Planned |

## Design

What the user sees in each sync state. Only OFF-01 is built; the states below follow OFF-02 to OFF-07 (planned, see `docs/TODO.md`).

| State | What the user sees |
|---|---|
| Online, all synced | Nothing extra. |
| Save failed (no connection) | Toast "Saved on this device — will sync when online"; banner "2 not synced · Sync now". |
| Still unsynced | Banner stays; reminder toast on reconnect, on app open, and every few minutes while items wait. |
| Synced | Toast "All synced"; banner disappears. |
| Rejected on sync | Item moves to "Needs attention" with the reason; user can edit and retry or discard. |
