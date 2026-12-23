# Home-ERP documentation

This file explains what each folder holds and maps the old layout to the new
one. The reorganization is in progress (started 2026-12-21).

## Status

- Done: seed data moved from `03-data/` to `data/`, together with the code
  (`apps/api/src/seed.ts`, `apps/api/src/debug.ts`) and `.gitignore`.
- Done: ADRs moved from `02-design/adr/` to `history/adr/` unchanged, and
  `decision-review.md` translated into `history/decisions.md`; the Chinese
  original is in `archive/`. Links in the PRD and `AGENTS.md` are updated.
- Withdrawn 2026-12-21: the frontend migration proposal
  (`04-migration/`) is deleted, and no `migration/` folder is created.
- Done 2026-12-21: `01-requirements/` moved and deleted. The PRD is split into
  one file per module (index in `business/prd.md`); rows moved verbatim and
  were checked by script (135 rows, none lost or changed). LCK-03, dropped by
  mistake earlier that day, is restored in `business/outbound-orders.md`. The
  resolved questions R1–R49 moved to `history/decisions.md`.
- Done 2026-12-21: `02-design/` moved and deleted. Each design document is
  now the Design section at the end of its requirement file, moved verbatim
  with headings one level lower (checked by script: no line lost).
- Done 2026-12-22: the glossary and every requirement were checked against the
  code and the conflicts resolved with the owner. Dates and former rules moved
  from the requirement rows to `history/decisions.md`. Questions still open
  are in `business/open-questions.md`.
- `TODO.md` stays where it is.

## Folders

| Folder | Holds | Question it answers |
| --- | --- | --- |
| `business/` | Business design: the PRD entry point, one file per business module (offline behaviour included), glossary, open questions and withdrawn requirements | What are the rules? |
| `ui/` | UI design: screens, navigation, visual style, design references | How does it look and work for the user? |
| `tech/` | Technical design: backup, development tools, AI integrations and non-functional requirements | How is it built and run? |
| `tech/ai/` | MCP and CLI access for AI tools and scripts | How do AI clients use it? |
| `history/` | Decision history: ADRs (`adr/`) and the owner's business decisions (`decisions.md`), with a timeline in `history/README.md` | Why is it this way? |
| `data/` | Seed data, one JSON file per database table: `test/` (tracked) and `real/` (ignored by git, never commit it) | — |
| `archive/` | Superseded documents, kept for reference only | — |
| `TODO.md` | Deferred work and pending checks | — |

Folder names carry no number prefixes.

## Old to new

| Old path | New path |
| --- | --- |
| `01-requirements/prd.md`: legend, roles, permission matrix | `business/prd.md` (done; also the index of requirement files) |
| `01-requirements/prd.md`: AUTH | `business/authentication.md` (done) |
| `01-requirements/prd.md`: SUP except SUP-04 | `business/super-admin.md` (done) |
| `01-requirements/prd.md`: PTN-03, SUP-04 | `business/acting-as-partner.md` (done) |
| `01-requirements/prd.md`: AUD | `business/audit.md` (done) |
| `01-requirements/prd.md`: PTN-01, PTN-02, PTN-05 | `business/warehouses.md` (done) |
| `01-requirements/prd.md`: CAT | `business/products.md` (done) |
| `01-requirements/prd.md`: CF except CF-10 | `business/custom-fields.md` (done) |
| `01-requirements/prd.md`: RCV; INV; PRC | `business/receiving.md`, `business/inventory.md`, `business/processing.md` (done) |
| `01-requirements/prd.md`: OUT-01 to OUT-05, OUT-07 | `business/outbound-plans.md` (done) |
| `01-requirements/prd.md`: OUT-06, OUT-09 | `business/outbound-boxes.md` (done) |
| `01-requirements/prd.md`: OUT-08, CF-10 | `business/outbound-batches.md` (done) |
| `01-requirements/prd.md`: OUT-10, LCK-03 | `business/outbound-orders.md` (done) |
| `01-requirements/prd.md`: TSK; REQ | `business/tasks.md`, `business/requests.md` (done) |
| `01-requirements/prd.md`: MSG | `business/messages.md` (done) |
| `01-requirements/prd.md`: FILE, DOC | `business/files.md` (done) |
| `01-requirements/prd.md`: OFF | `business/offline.md` (done; OFF-02 to OFF-07 not built, see `TODO.md`) |
| `01-requirements/prd.md`: UI | `ui/style.md` (done) |
| `01-requirements/prd.md`: BKP; DEV; NFR | `tech/backup.md`, `tech/development.md`, `tech/nfr.md` (done) |
| `01-requirements/prd.md`: AI, LCK-04 | `tech/ai/mcp.md` (done; `tech/ai/cli.md` once there are CLI rules) |
| `01-requirements/prd.md`: withdrawn rows, STL | `business/withdrawn.md` (done) |
| `01-requirements/glossary.md` | `business/glossary.md` (done; only terms in use are kept since 2026-12-22) |
| `01-requirements/open-questions.md`: open questions | `business/open-questions.md` (done) |
| `01-requirements/open-questions.md`: resolved R1–R49 | `history/decisions.md` (done) |
| `decision-review.md` (Chinese, until 2026-12-11) | `history/decisions.md` (done, with the decisions of 2026-12-15 to 2026-12-21 added and checked against the code); original in `archive/decision-review.md` |
| `02-design/super-admin.md` except §4.3 | `business/super-admin.md`, Design section (done) |
| `02-design/super-admin.md` §4.3 acting as a partner | `business/acting-as-partner.md`, Design section (done) |
| `02-design/ui.md`: online first, offline fallback (section 4) | `business/offline.md`, Design section (done) |
| `02-design/ui.md`: current app screens and style | `ui/style.md`, Design section (done; section numbers dropped) |
| `02-design/ui.md`: prototype section 7 | Not moved: the prototype was deleted 2026-12-21 |
| `02-design/references/` | `ui/references/` (done, unchanged) |
| `02-design/adr/` | `history/adr/` (done, unchanged) |
| `02-design/interaction-map.md` | Deleted 2026-12-21 with its generator and the prototype (UI-08 withdrawn) |
| `03-data/` | `data/` (done) |

## Rules for the move

- Requirement IDs never change; code and tests cite them. Withdrawn rows stay in
  `business/withdrawn.md`, marked `Withdrawn`.
- Business rows state the current rule only. Dates and reasons for changes go
  to `history/decisions.md`; technical decisions go to `history/adr/`.
- Before switching, compare the old and new sets of IDs and the text,
  priority and source of every row; fail on duplicates, missing rows or silent
  edits.
- Switch in one step: move the documents, then update links, `AGENTS.md` and
  the root `README.md` together.
