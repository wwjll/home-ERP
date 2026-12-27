# ADR-0017 · Partner cash ledger

- Status: **Accepted**
- Date: 2026-12-25

## Context

Historical product marks have no reliable cash value. Payment approval
and settlement completion happen independently. A writable balance could
drift when a completed sheet is reopened or corrected.

## Decision

Store one fixed currency per partner and append signed integer amounts
in posting order. Derive the balance from entries, with the company view
mirrored. Preserve priced sheet snapshots and append compensating entries.
Use the existing serialized writer and atomic SQLite batches. A payment
stores both confirmations and references its private proof through FileStore.
Keep proofs independent of the foreign key from box labels to outbound orders.

## Consequences

Only final approval posts a credit. Retrying a confirmation cannot post
twice. Historical quantities, old stock marks and replacement obligations
cannot generate cash entries. Uploaded proofs require the same private
disk backup as labels and are excluded from automatic label eviction.
