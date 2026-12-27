# ADR-0016 · Stock settlement provenance

- Status: **Accepted**
- Date: 2026-12-25

## Context

A quantity total cannot distinguish a marked unit, a disposed fragment
and its replacement. A manual flag alone cannot explain a partial return
or release the right marks after a sheet is reopened.

## Decision

Keep the stock line flag as the source of truth. Carry a nullable sheet
reference across splits and transfers, and link disposed fragments to
their supplement. Legacy marks have no sheet reference. Keep supplement
movements separately from the audit log so log deletion does not erase
business history. Use the existing write queue and one SQLite batch for
related rows, audit events and changes to box membership.

## Consequences

No serial numbers or extra physical statuses are required. Restoring a
partially covered quantity can create two stock lines. Comparison queries
must filter by physical status and use the stock lines only. Existing
quantity sheets cannot identify historical stock allocations, so migration
must never infer marks or double count them.
