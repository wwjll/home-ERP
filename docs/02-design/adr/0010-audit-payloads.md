# ADR-0010: One Payload Format for Audit Updates

- Status: **Accepted**
- Date: 2026-12-15

## Context

Every business write adds a row to the `audit` table (AUD-01). The table's
columns are fixed, and `entity`, `action` and the JSON `payload` are free, so
new features need no migration. Each route built its own payload, though:
some stored the whole row before and after, some one field's old and new
value, some only the new values. The record history dialog had to guess, and
old values were sometimes missing.

## Decision

- Updates use `auditUpdate(db, actor, entity, recordId, action, before,
  after, context?, keys?)` from `apps/api/src/database.ts`. It compares the
  two sides and stores only the fields that changed:
  `{ ...context, changes: { field: { from, to } } }`. Missing values are
  stored as `null`.
- By default only the fields in `after` are compared, so a partial update
  ignores fields it did not send and secrets in `before` are never copied.
  A full replacement passes `allKeys(before, after)` so removed fields are
  recorded too.
- State transitions are a change of `state`; the reason, batch, box or file
  goes in `context`.
- Routes that build their own batch use `updatePayload(...)`, the same
  format without the insert.
- Creations and deletions keep `auditChange` with a snapshot of the object.
- Entries written before this date are not rewritten (AUD-02). The history
  dialog still reads their `from`/`to` pairs.

## Consequences

- Each new write route still adds one audit line, but no longer designs a
  payload.
- Not yet done: a test that calls every write route and checks that an audit
  entry was added, so a missing line fails the build.
