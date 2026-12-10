# Vision

> Status: Draft v0.4

## Problem

The business uses partner households overseas ("home warehouses") to store
inventory, receive customer returns and forward goods. This gives more
operational flexibility than relying only on commercial warehouses. The admins
need one reliable place to see what each partner holds, what has been received,
processed, shipped and settled, which tasks were done, and what is owed to whom.

## Product

A lightweight ERP that lets admins and partners:

- record inbound receipts (returns, transfers, new stock), single or in batches,
  optionally recognized by AI from a photo on the spot;
- process items and turn them into available stock;
- ship stock out through outbound orders that describe boxes and contents, so
  inventory stays correct;
- assign tasks (with fixed or per-piece rewards) and let partners submit
  reimbursements and work claims;
- settle with partners on demand, in multiple currencies (record only);
- notify users through in-app messages that AI can also read;
- link to reference documents (product specs, SOPs);
- operate through AI (Codex via MCP) or through a bilingual web app that can be
  installed on a phone home screen; AI is optional for partners.

## Users

| Role    | Who                                        | Location         | Count |
|---------|--------------------------------------------|------------------|-------|
| Admin   | Business operators (may also run a warehouse) | China and Canada | 2–3   |
| Partner | Household operating one home warehouse     | US and Canada    | ≤ ~50 |


## Goals

- **G1** Accurate per-warehouse inventory with a clear status for every item.
- **G2** Fast receipt logging on a phone; AI recognition is available but optional.
- **G3** Transparent, auditable basis for partner settlement.
- **G4** AI-first operation (Codex first).
- **G5** Usable from North America and from mainland China (through a VPN).
- **G6** Data safety: D1 Time Travel and daily local database exports.
- **G7** Flexibility close to spreadsheet tables (custom fields), without
  losing structure.
- **G8** Near-zero running cost.

## Non-goals (v1)

- Reports and statistics (deferred, see `TODO.md`).
- Real payments or payment integrations (amounts are recorded only).
- Full accounting (invoices, tax, general ledger).
- Integrations with marketplaces or commercial warehouse APIs.
- Native mobile apps (an installable web app is used instead).
- Multi-tenant SaaS; this is a single-business instance.
- Medical device regulatory compliance management.

## Constraints

- Persistence: SQLite (or a SQLite-compatible service, see ADR-0001).
- Very cost-sensitive; free tiers preferred, cheap VPS as fallback.
- Documentation in English.
