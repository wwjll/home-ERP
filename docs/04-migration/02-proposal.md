# Home-ERP migration proposal

**Draft 3 · 2026-12-17 · Owner decisions of 2026-12-17 applied**

Scope: rewrite the web frontend in React, then add CLI and MCP access, then
split the PRD. The [current PRD](../01-requirements/prd.md) and accepted ADRs
remain authoritative. This proposal changes no product rules or data.

## 1. Decisions

| Topic | Decision (2026-12-17) |
| --- | --- |
| Order | Frontend rewrite first. CLI and MCP after it is done. PRD split after both. |
| Web | React, TypeScript, Vite, TanStack Router, Query, Form and Table ([frontend review](../decision-review.md), 2026-12-11) in `online/fe`, served under `/online`. Keep Tabulator for the database viewer ([ADR-0007](../02-design/adr/0007-data-grid.md)). |
| API | Keep `apps/api` (Hono, Drizzle, Zod, Node, SQLite). No refactor during the rewrite. From the freeze day the API contract only grows. |
| Concurrency | One Node process with the serialized write queue ([ADR-0006](../02-design/adr/0006-local-monorepo.md)) is enough. Database constraints stay as the second line of defence. No D1 experiment. |
| Hosting | Self-hosted Node + SQLite behind a forwarding Worker and a Cloudflare Tunnel ([ADR-0001](../02-design/adr/0001-hosting-platform.md)). Deployment timing is open and does not depend on the rewrite. |
| CLI and MCP | Deferred until the rewrite is done. The constraints in section 5 are kept for then. |
| Deferred | Two-way mirrors, unattended external writes, arbitrary reporting queries and a new administration menu ([TODO](../TODO.md)). |

## 2. Frontend migration

**Layout.** `online/fe` is a new npm workspace (root `workspaces` add
`online/*`). Vite builds it with base `/online/`, and `apps/api` serves the
build under `/online`, falling back to its `index.html` for client routes.
During development the Vite dev server proxies `/api` to the running API.
Both frontends use the same origin, API and session cookie, so switching
needs no new sign-in.

**Coexistence.** The two frontends are separate apps on separate paths and
share no DOM, events or global state. This replaces the sibling React mount
inside the legacy page proposed in draft 2. The legacy app stays at `/`.

**Switch entry.** The debug panel (`DEBUG_PANEL=1`) gets a button in both
frontends to open the same page in the other one, keeping the record when it
exists there. A page that the new frontend does not have yet opens its home
page with a "not migrated yet" note. The comparison happens locally; the
deployed server runs with the debug panel off.

**Freeze.** On the day work on `online/fe` starts:

- `apps/web` takes bug fixes only.
- New requirements go into the PRD and are built only in `online/fe`.
- API changes are additive: new routes and fields, no removals or changed
  meanings, so the legacy app keeps working.

Before that day, remove the shipping-plan routes the legacy app no longer
calls (`POST /api/shipping-plans/:id/batches/:batchId/complete` and
`.../boxes/:boxId/actions`) and move their tests to the selection route.

**Page order.**

1. Inventory, read only. It proves the stack, routing, sign-in, both
   languages and both themes without writes.
2. Receiving, the first write.
3. Then in small releases: catalog and warehouses; outbound (Plan, Process,
   History, boxes and batches); tasks and requests; settlements; files and
   backups; people and settings; log and database; the Overview map.

**Parity per page.** Before a page counts as migrated, check against the
legacy page: Chinese and English, dark and light themes, phone layout,
keyboard use, help tips, each role including acting as a partner, empty and
error states, deep links, and identical audit entries for its writes. Record
differences found while comparing in `docs/04-migration/parity.md` and
resolve each one.

**State.** Query cache keys include the data set, the signed-in user and the
effective partner. Clear the cache on sign-out, acting changes and data-set
switches. Keep one submission ID through retries of the same form.

**Cut-over.**

1. When every page has passed, the new frontend moves to `/` and the legacy
   one to `/legacy`. The switch entry moves from the debug panel to the super
   admin's user menu, because the deployed server has no debug panel.
   Update the PWA manifest scope and start URL. Keep links that already went
   out working, such as `APP_URL/#confirm-email/<token>` (ADR-0011).
2. When the owner no longer needs to compare, remove `/legacy` and its entry.
3. Move `apps/api` to `online/be`, delete `apps/web`, and set `workspaces` to
   `online/*`. Only one backend ever writes to a data set's SQLite file.

**Rollback.** Before cut-over the legacy app is still the default at `/`.
After cut-over, swap the two paths back. A page with a defect can be used in
the legacy app through the switch.

## 3. Backend during the rewrite

Handlers stay as they are. Add only what the new frontend needs, without
changing existing responses. If the frontend needs typed contracts, export
the existing Zod schemas; a shared contracts workspace waits for a second
consumer.

Writes keep the existing pattern: the serialized write queue, one
`db.batch()` with the audit entry, database constraints as a second check,
and guarded writes that reject stale input in full. The shipping-plan
selections are an example: they carry the plan's `updatedAt` and the boxes'
status, and a changed plan or box rejects the whole selection.

## 4. Deployment

Follow [ADR-0001](../02-design/adr/0001-hosting-platform.md) and the
deployment checklist in the [TODO](../TODO.md). It is a separate track with
no fixed date. The deployed machine runs only the real data set with the
debug panel off. Cut-over copies `.data/` and `.file/attachments/real/`;
after that the machine holds the only real data. Before copying, take a
consistent snapshot and a copy of the attachments, and rehearse restoring
both on a spare copy (BKP-03).

## 5. CLI and MCP (after the frontend migration)

**Services.** Start by splitting the receipt handler in
`operations/stock.ts` into an HTTP adapter and a service. The service takes
a validated input, the server-established actor, effective partner,
warehouse scope, origin, operation ID and clock. It checks permissions,
state and quantities and prepares one batch with the audit entry. HTTP, CLI
and MCP adapters translate results and errors. Node paths, cookies, mail and
scheduling stay outside the services.

**Identity and tokens.** The CLI and a local stdio MCP adapter each
authenticate with their own scoped, revocable token, kept in protected local
configuration and never in chat, arguments or seed files. Every token,
preview and operation key is bound to one data set; a mismatch is rejected
before any read or write, a debug switch never retargets a retry, and a reset
or restore revokes old grants. An admin must explicitly act as a partner for
partner work, validated on the server for every write; an admin acting
directly is denied receipts. Remote MCP uses OAuth (AUTH-03) once the
deployed HTTPS address exists.

**One intention, one key.** The client creates the key before submitting and
reuses it on retries, including an OFF-06 outbox replay. Keys are unique per
data set, operator, effective user and operation, and store a hash of the
normalized input including the warehouse. The same key with different input
conflicts; a new key may repeat identical contents. The operation receipt,
the business changes and the audit entries commit in the same batch. The
replay window covers the longest offline retry. Receipts are kept in full
backups and left out of the seed JSON (a DEV-03 exception to propose then).

**Audit.** Add the channels `cli` and `mcp`. Derive the channel from the
authenticated client and keep the operator, effective partner and operation
ID ([ADR-0010](../02-design/adr/0010-audit-payloads.md)).

**Safety.** Never expose shell execution, SQL, credentials, debug switching
or database restoration. Financial and destructive actions need explicit
confirmation (AI-03), bound to the exact proposal, actor, scope, expiry and
input digest, and rechecked at execution. Payment, deletion, stock
corrections and bulk apply stay off the first MCP list.

**Operation catalog.**

| Stage | CLI | MCP tool | Effect |
| --- | --- | --- | --- |
| Pilot | `erp whoami`, `erp warehouses list` | `whoami`, `list_warehouses` | Effective identity and authorized warehouses. |
| Pilot | `erp inventory list`, `erp orders get` | `list_inventory`, `get_order` | Paginated, filtered, redacted to the user's rights. |
| Pilot | `erp receipts create --dry-run`, then apply | `preview_receipt`, `create_receipt` | Manual receipt under partner rights. Photo input (RCV-04) and backdating deferred. |
| Next | `erp tasks assign` | `assign_task` | Admin assigns a task after a preview and confirmation. |
| Next | `erp plans create`, `erp batches assign` | `create_shipping_plan`, `assign_batch` | Partner reserves stock and groups boxes; quantities rechecked at commit. |
| Next | `erp audit list` | `list_audit_entries` | Super admin only, read only. |
| Next | `erp partners create` | `create_partner` | Only after a secure credential handoff exists. |
| Dependent | `erp messages unread`, `erp messages read` | `list_unread`, `mark_read` | After the inbox exists (MSG-07). |
| Local | `erp doctor`, existing backup tooling | None | Owner-operated diagnostics. |

The CLI starts with scoped login and logout, an explicit target data set,
`--json`, predictable exit codes and a way to resend the same key after a
timeout. Scripts fail closed when confirmation is missing.

**Pilot exit tests.** A duplicate concurrent request and a retry after a lost
reply return the original receipt and stock line IDs, one increase in pending
stock and one `receive` audit entry. `POST /api/receipts` keeps its response
shape (`id`, `stockLineId`). Changed input with the same key conflicts. A
stale preview, revoked grant, foreign warehouse or failed audit write leaves
no partial change. Switching data sets before a retry is rejected with no
change in either database.

**Later integrations.** Notion or Feishu imports keep a durable mapping from
source row to ERP entity with a revision digest, preview new, changed,
conflicting and missing rows, and never infer deletion from an absent row.
Scheduled jobs record each occurrence, prevent overlapping runs and start
with a manually triggered read-only comparison.

## 6. PRD split (after the migration)

Keep `prd.md` as the entry point with the goal, roles, status legend, NFRs
and an index. Move each detailed rule to one owning file under
`docs/01-requirements/`:

| File | Sections |
| --- | --- |
| `core/authentication.md`, `core/permissions.md`, `core/audit.md` | AUTH; role matrix, SUP, LCK; AUD |
| `business/warehouses.md`, `business/products.md` | PTN; CAT, DOC |
| `business/inventory.md` | RCV, INV, PRC |
| `business/orders.md` | OUT, TSK, REQ, CF |
| `business/settlements.md`, `business/files.md` | STL; FILE |
| `integrations/mcp.md`, `integrations/cli.md` | AI; CLI behaviour |
| `platform/web.md`, `platform/offline.md`, `platform/notifications.md`, `platform/backup.md`, `platform/development.md` | UI; OFF; MSG; BKP; DEV |

Move one module first, then the rest during a short pause in PRD edits.
Compare the set of IDs and the text, priority and source of every row before
and after; fail on duplicates, missing rows or silent edits. Keep withdrawn
rows and gaps in numbering, keep anchor links working, and update the index,
links and [agent guidance](../../AGENTS.md) together.

## 7. Data policy

Use additive migrations. Test on the test data set first. Before any move of
real data, take a consistent snapshot plus a copy of the attachments and
rehearse restoring both. Keep one writer during any handoff. Never reset
real data from a seed as a rollback.

## 8. Open items

| Item | Status |
| --- | --- |
| Off-site backups | To discuss ([TODO](../TODO.md)). |
| Workers VPC status, limits and price | Check before deployment (ADR-0001). |
| Restoring a returned box: partner operation (OUT-07), ADR-0008 and OUT-10 updates, removal of the unused routes | Decided 2026-12-17; done after the current outbound work. |
| Replay retention for CLI and MCP keys | Decide when that work starts, with the longest offline retry age. |
