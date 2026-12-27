# Business decisions

Answers the owner gave to business questions, by date. Entries of 2026-12-10
and 2026-12-11 are translated from `decision-review.md` (Chinese); the
original is kept in [`../archive/decision-review.md`](../archive/decision-review.md).

Entries are never rewritten. Each one ends with a **Now** line that says
whether it still holds and what replaced it. The current rules are in the
[PRD](../business/prd.md).

## Until 2026-12-08 · Early questions R1–R49

Moved verbatim on 2026-12-21 from the resolved list of
`01-requirements/open-questions.md`.

| # | Question | Answer |
|---|---|---|
| R1 | Admin location and count | China and Canada; 2–3 admins. |
| R2 | Partner location | Both US and Canada. |
| R3 | Currencies | CNY (most common), USD, CAD, possibly crypto. Recording only. |
| R4 | AI tools | Codex only for now. |
| R5 | Serial numbers | Optional; usually not recorded. |
| R6 | Unit vs quantity tracking | Both, flexible. |
| R7 | Processing steps | Inspect device condition, replace accessories, replace labels, package. "Transfer" is handled by outbound orders. |
| R8 | Task assignment | Always by an admin to one specific partner. |
| R9 | Task rewards | Optional on every task. |
| R10 | Return channels | Multi-channel; optional field; daily returns are not announced. |
| R11 | Accounts per household | One for now. |
| R12 | UI languages | English and Simplified Chinese. |
| R13 | Product cost visibility | Not a v1 field; custom field visibility covers it. |
| R14 | Status model | Physical and settlement status are separate. |
| R15 | Phone login | Deferred. |
| R17 | Partner custom fields | Own-warehouse scope; admins can globalize and lock fields; locked fields can be empty but not deleted. |
| R18 | Reports and statistics | Deferred. |
| R19 | Data copy | Superseded by R45 and R48. |
| R20 | Mobile | Installable PWA. |
| R21 | Photos | AI recognition photos are transient. Evidence photos follow R46. |
| R22 | Backup v1 | Superseded by R48. |
| R23 | Hosting fallback | Cheap personal VPS. |
| R24 | Who marks processing done | The partner; no approval. |
| R25 | "Transfer" | Sending goods elsewhere (not within the house), via an outbound order with boxes and contents; stock deducts on completion. |
| R26 | Accessories used in processing | Deferred; later optional recording of consumed stock (single or batch). |
| R27 | Per-piece fee | Whatever the admin sets on the task. |
| R28 | Who initiates outbound | Usually the partner, after an admin task or verbal agreement; can be generated from a task. |
| R29 | Transfer receipts | Processed like other receipts, then become available stock. |
| R30 | Settlement period | Superseded 2026-12-21: the settlement module is removed (STL). |
| R31 | Domain | None yet; can be bought any time. |
| R32 | External accounts | Superseded by R45. |
| R33 | Link processed items to tasks | Yes. Linked items become `Settled` with the task; allocated stock is on hand but not available (INV-06). |
| R34 | Outbound completion | An admin confirms; stock is deducted then. |
| R35 | Dual role | Superseded 2026-12-08: admins never own a home warehouse; they act as a partner instead (PTN-03). |
| R36 | Codex on mobile | Not important; partners without Codex use the PWA. |
| R37 | Offline | Online first; if saving fails, keep it on the device, remind repeatedly, offer a "Sync now" button. |
| R38 | Barcode scanning | Deferred to the next version; v1 is manual entry. |
| R39 | Box contents and sizes | Vary from box to box; box sizes are not standardized. |
| R40 | Visual style | Rounded, clean, consumer-app feel; not the typical Chinese enterprise look. |
| R41 | Dark mode | Yes: follow system or choose manually. |
| R42 | Access from mainland China | Users in China use a VPN; direct access without one is not required. |
| R43 | Sign-in method (v1) | Username + password verified against a salted backend hash. Admins create accounts and reset passwords. Email binding follows later (ADR-0004). |
| R44 | Web address (v1) | Cloudflare's `workers.dev` address; a domain can be added later. Updated 2026-12-17: a forwarding Worker on `workers.dev` in front of a Cloudflare Tunnel to the self-hosted server (ADR-0001). |
| R45 | External services | Reference documents use external links. Attachments use local disk (ADR-0005); updated 2026-12-17: also on the self-hosted server, no R2. |
| R46 | File scope | Outbound orders, tasks and requests. Super admins, admins and the task assignee or request submitter can see task or request files. |
| R47 | Cleanup | Choose 90, 180 or 360 days. Labels default to 90 days and evidence to 360. The hourly job handles up to 10 files. Admins manage individual expiry and deletion. |
| R48 | Backup | Local SQLite snapshots in `.file/db_cp/` (updated 2026-12-17: D1 Time Travel dropped with self-hosting, ADR-0001). Restore tooling, a restore drill and off-site copies are deferred. |
| R49 | Prototype navigation | Device (desktop / mobile) is the first level and role (admin / partner) the second. No side-by-side view. The System Flow Overview entry was withdrawn 2026-12-21 (UI-08). |

**Now:** R19, R22, R30, R32 and R35 were replaced as stated. Warehouse
permissions, email and retention now follow OUT-07, AUTH-11 and FILE-02
(R34, R43, R47). Receipts have no return channel field (R10, RCV-02).
Generating orders from tasks was withdrawn on 2026-12-22 (OUT-02).
The owner retired tasks, requests and their attachments on 2026-12-23
(R8, R9, R27, R28, R33 and R46). Finance manages the Settled flag (INV-04).

## 2026-12-10 · Outbound order and reimbursement images

| Question | Owner's answer |
| --- | --- |
| 1.1 How are images uploaded and viewed? | Users upload images through the ERP. The backend stores them in private local storage or a private Cloudflare R2 bucket. Clicking a thumbnail enlarges it. |
| 1.2 Upload entry, storage ownership and viewing rights? | Updated 2026-12-17 (FILE-09). The app manages storage for all users. The ERP controls access, including viewing by admins and the super admin. |
| 1.3 Restrict the domains of pasted links? | Not applicable: per 1.1 and 1.2 the entry is an image upload in the ERP, and there is no entry for pasted share links. |
| 1.4 How do box labels enter the table? | Keep the existing per-box `label` on the outbound order and view each box's label image in the box details. Keep the `records.details.boxes` structure; no separate box table. |
| 1.5 How many evidence images per reimbursement? | At most one. For more evidence, create another reimbursement. |

Pending check: upload an image as a partner. Verify that admins and the super
admin can view the thumbnail and the full image, and that a partner without
access to the record cannot retrieve it.

**Now:** Reimbursements were retired on 2026-12-23. Box labels and payment proofs use private local disk storage on both development and deployed servers (ADR-0005, ADR-0001, FILE-10).

## 2026-12-10 · Outbound flow additions

| Question | Owner's answer |
| --- | --- |
| How do a new plan and the actual shipment relate? | An outbound order has two modules: the shipping plan and the actual shipment. First create a shipping plan, then select boxes to turn them into an actual shipment. The owner's example: batch A and batch B. |
| Which states does shipping use? | Confirmed 2026-12-11: a shipment batch has only `Processing` and `Completed`. The plan shows how many boxes have moved, for example "2/5 boxes moved". |
| Does the order detail still need a change-history section? | Remove the whole change-history section. This replaces the earlier default of a one-line summary with details on click. Confirmed later on 2026-12-11: the audit log is visible to the super admin only. |

Batch completion, draft boxes and the single entry were confirmed on
2026-12-11; see below.

**Now:** holds (OUT-08).

## 2026-12-11 · Box-by-box handling and releasing boxes

| Question | Owner's answer |
| --- | --- |
| How are the boxes in a shipment batch handled? | Each box can be completed on its own, or returned to the original plan to wait for a new shipment. |
| Does a plan reserve stock? | The owner chose to reserve stock at the plan stage. Boxes in a plan are usually packed and labelled, ready to ship; the goods stay `Boxed`. |
| How is boxed stock released? | Planned boxes get a **Release** action with a second confirmation. Releasing unpacks the box: its goods leave `Boxed` and become available stock. |
| Is returning to the plan the same as releasing? | Recorded by the business meaning of each action: a box returned to the plan stays boxed and waits for a new arrangement; only **Release** in the plan makes stock available. This is the implementation reading of the owner's description. |

Implementation handles completing, returning to the plan and releasing
separately. Completing a box keeps the stock meaning of completing a shipment
and deducts only that box's stock; the earlier whole-order completion was
adapted to single boxes. Permissions per box action and returns after
completion: see the next entries.

**Now:** holds (OUT-08, OUT-09).

## 2026-12-11 · Inventory page layout

| Question | Owner's answer |
| --- | --- |
| How is data viewed on the inventory page? | Choose a warehouse from the menu first; its stock lines table appears only after a warehouse is chosen. |
| Which section stays? | The **Stock lines** table from the owner's screenshot, with product code, quantity, available, boxed, settled, multiple returns, notes, import date and the edit entry. |
| Which two duplicate sections go? | From the inventory page code, the other two tables were the per-product stock summary (on hand, pending, boxed, available) and **Recent receipts**. Both are removed, per the owner's request to delete the two duplicates. |

**Now:** changed. The inventory page totals stock lines per product, and a
product's lines open from its row (INV-01, INV-09). Multiple returns was
removed on 2026-12-19 (INV-01, INV-08).

## 2026-12-11 · Box permissions and returning completed boxes

Follow-up: admins and the super admin handle daily outbound work only while
acting as the partner. To complete a shipment or return a completed box to
the plan, they stop acting and act in their own name, also for orders they
handled while acting.

| Question | Owner's answer |
| --- | --- |
| Who may complete, return to the plan and release? | Option A. Partners may return processing boxes in their own warehouse to the plan and release planned boxes; admins and the super admin may do so in every warehouse. Completing a shipment is confirmed by an admin or the super admin. |
| May a completed box return to the plan? | Option B. Admins and the super admin may return a completed box to the plan after a second warning and confirmation; its stock becomes boxed again. |
| What does the second warning say? | Under option B: the completed box goes back to the plan and its stock becomes boxed again; confirm that the goods are really still in the warehouse. |

Stock handling: returning a completed box restores the on-hand quantity it
deducted, as boxed and still reserved. Returning a processing box keeps it
boxed. **Release** in the plan, after a second confirmation, makes the box's
goods available.

**Now:** the stock handling holds. The roles were superseded on 2026-12-20:
completing boxes and batches and returning completed boxes are partner
operations, which admins do only while acting as the partner (OUT-07, OUT-08).

## 2026-12-11 · Automatic batch completion and a single outbound entry

| Question | Owner's answer |
| --- | --- |
| How does a batch finish when all its boxes are completed or returned? | Option A. It becomes `Completed` automatically and shows the completed and returned counts. If every box is returned the batch also ends, showing "0 completed, N returned", and the arrangement stays on record. |
| Keep draft boxes in the new flow? | Option B. Edit the shipping plan directly; saving the plan reserves its stock, with no separate draft box. Saving a partly filled plan also reserves its goods. |
| Where are plans and batches opened and edited? | The owner added that everything is edited from the outbound order entry. Shipping plans and shipment batches are two modules inside the outbound order, with no separate navigation entry. |

Difference from the implementation default: the earlier Workspace → Drafts
flow (recall to draft, then resubmit) is replaced. Work starts from the
outbound entry: plan, assign boxes to batches, return boxes to the plan; a
batch ends by itself from its box results.

**Now:** holds. The menu is called **Outbound** since 2026-12-15 (OUT-10).

## 2026-12-11 · Acting as a partner, audit rights and the super admin badge

| Question | Owner's answer |
| --- | --- |
| Do admins create and edit plans and arrange batches directly for any warehouse? | The owner corrected this: "admins may do these only by acting as the partner". Admins enter these outbound operations through **Act as a partner**. |
| Who can see the audit log? | The super admin only. Admins and partners cannot view it; the page entry and the server-side reading rights must match. |
| How are super-admin-only rights marked? | Marked, with the style left to the implementer: a small "Super admin" badge next to the entry or action name, in low-saturation purple with clear contrast. Applies to menus and actions only the super admin can use. |
| Which entries in the screenshot get the badge? | The audit log, by this decision; database tables, by their existing exclusive right. On a shared page where only one action is exclusive, mark that action. Other exclusive actions get the same badge once their rights are final. |

The style was chosen under the owner's authorization and accepted on
2026-12-11 ("keep it like this for now"). The badge shows only where the user
has the right, as entries and actions already show by permission. Both
permission boundaries were confirmed the same day; see the next entry.

Difference from the implementation default: admins no longer choose a
warehouse to create, edit and arrange orders directly; the audit log narrows
from both admin roles to the super admin only; the badge is added.

**Now:** holds (OUT-07, AUD, SUP), except the badge: it was never built and
was dropped on 2026-12-22, see
[Partner backups without the audit log, badge dropped](#2026-12-22--partner-backups-without-the-audit-log-badge-dropped).

## 2026-12-11 · Admin identity switch and badge confirmation

| Question | Owner's answer |
| --- | --- |
| Use the light purple "Super admin" badge? | Yes, keep it like this for now. Next to exclusive menus or action names; exclusive buttons on shared pages use the same badge. |
| Which admins must act as the partner? | Option A. Both admins and the super admin. Creating plans, editing them and arranging shipment batches all require acting. |
| How are completing a shipment and returning a completed box done? | Option A. Both admin roles stop acting and do it in their own name, also for orders they handled while acting. |

**Now:** the second answer holds. The badge was dropped on 2026-12-22, see
[Partner backups without the audit log, badge dropped](#2026-12-22--partner-backups-without-the-audit-log-badge-dropped).
The third was superseded on 2026-12-20: these are partner operations, done by
admins only while acting (OUT-07).

## 2026-12-11 · Table display, product backfill and the Overview

| Question | Owner's answer |
| --- | --- |
| How are database table names shown? | Option A. Keep the existing Chinese names: the Chinese UI shows "库存明细（stock_lines）", the English UI shows `stock_lines`. |
| How are IDs and columns shown? | Option A. Linked IDs show readable text such as the product code, warehouse name or account display name, with the raw ID on hover. Each column can be hidden or shown, saved per table in the browser. |
| Remove product backfill? | Option A. Remove the product backfill date input and the backfilled mark; existing products lose the backfilled tag too. |
| Keep only seven KPIs on the Overview? | Not decided: "leave it as it is for now". The owner wants a map on the Overview. The current Overview stays; its design is open. |

Overview changes are paused. The earlier default of keeping only the KPI
strip was not confirmed, and the map's content and interaction were not
decided. The current page is the baseline.

**Now:** the first and third answers hold. Of the second, column visibility
holds; since 2026-12-15 cells show the stored values, without names or links
(SUP-07). The Overview was decided later: a Mapbox map (ADR-0009, 2026-12-14) with warehouse cards that replace
the KPI strip (UI-07, 2026-12-17).

## 2026-12-11 · TanStack stack and migration

| Question | Owner's answer |
| --- | --- |
| Which frontend stack? | Option A. React + TypeScript + Vite with TanStack Router, Query, Form and Table, for navigation, data fetching and caching, forms and tables. Client-side rendering on the existing backend. |
| How is the plain JavaScript frontend migrated? | Option A. Page by page, checking permissions, stock operations and interaction after each page. Old and new pages are both maintained during the transition. |
| What is the scope of the table migration? | Option A, with an exception. Business lists such as inventory and outbound use TanStack Table. Replacing the database table page is a TODO, decided after the other pages are done and the owner has seen them. |

TODO · replacing the database table page (to evaluate):

- After the other pages use TanStack and the owner has seen them, decide
  whether the database table page moves from Tabulator to TanStack Table.
- The replacement is on hold. The confirmed table names, readable linked IDs
  and column visibility stay valid on their own.
- The evaluation covers column resizing, row resizing, column visibility and
  editing; row resizing needs extra work in TanStack Table.

Official sources were checked: Router supports React and Solid; Table provides
state and logic, and the app builds the UI and interaction.
[Router docs](https://tanstack.com/router/latest/docs/quick-start),
[Table docs](https://tanstack.com/table/latest/docs/overview)

**Now:** React + TypeScript + Vite with TanStack Router, Query, Form and Table
is the new client-rendered frontend in `online/fe`. The database viewer keeps
Tabulator (ADR-0007), and Overview keeps Mapbox (ADR-0009). See ADR-0012.

## 2026-12-11 · Inventory and outbound visual samples

The owner asked for two sample pages in the prototypes folder. Inventory and
outbound were chosen, in a new `prototypes/ui-v02/` with the entry
`prototypes/ui-v02/index.html`.

| Question | Owner's answer |
| --- | --- |
| Keep the first version's light background and dark green buttons? | No; redo it. |

The new version, for review: dark by default, light purple for primary
actions, a light theme switch kept. Both pages share the top navigation.
Inventory shows one stock lines table after a warehouse is chosen. Outbound
shows boxes with box number, diagram, products, size, weight and box label,
which can be opened. This is a preview only, not the official visual
standard.

Both pages use local sample data to show warehouse selection, inventory
filters, packing a plan, creating a batch from selected boxes, completing and
returning boxes one by one, unpacking to release stock, and switching between
acting as a partner and the reviewer identity. Image uploads are in-memory
previews.

Tools checked: no Stitch connection was available and the Superdesign CLI was
not signed in, so the samples are standalone HTML, CSS and JavaScript.
Stitch generation and adopting a `DESIGN.md` were left to confirm.

**Now:** `ui-v02` still awaits review; the visual direction is open
([TODO](../TODO.md), Visual direction).

## 2026-12-11 · Implementation order and backend handoff

| Question | Owner's answer |
| --- | --- |
| Change the frontend first, or do the confirmed backend work first? | Leave the frontend for now and do what the backend can. The visual direction and the frontend migration are paused. |

Backend handoff for the implementation chat (route names chosen by
development):

- New shipping plans use `POST /api/shipping-plans`, stored as outbound
  orders in `records` with state `planned`; saving reserves stock box by box.
  The existing `GET /api/records?kind=outboundOrder` and
  `GET /api/records/:id` read plans, boxes, progress and batches. Older drafts
  and submitted or completed orders are not converted, and their stock is not
  deducted retroactively.
- Under `/api/shipping-plans/:id`: `PATCH` edits the plan, `POST /boxes` adds
  a box, `PUT /boxes/:boxId` edits an unassigned box and
  `POST /boxes/:boxId/release` confirms unpacking. `POST /batches` takes a
  name, an optional date and box IDs.
  `POST /batches/:batchId/boxes/:boxId/actions` takes `complete` or `return`.
  Releasing and returning a completed box need `confirmed: true`. Repeated or
  stale batch actions must not change stock again.
- Acting as a partner uses that partner's warehouse scope and records both
  the actual operator and the represented partner. An admin cannot create
  orders, edit drafts or submit directly. Only the super admin reads the
  audit log; order details no longer return change history. Legacy page
  entries are adjusted when frontend work resumes.
- Stock lines can be queried by warehouse. A reimbursement allows only one
  active evidence image.

**Now:** Reimbursements were retired on 2026-12-23. Completed orders now migrate to shipment batches (2026-12-23). Batch box
actions moved to `POST /api/shipping-plans/:id/batches/:batchId/actions` with
box selections (OUT-08); the per-box route is unused and due for removal
(`../TODO.md`).

## 2026-12-15 to 2026-12-21 · Decisions recorded from the PRD

The owner's wording for these decisions was not recorded. Each row was taken
from the PRD and checked against the code on 2026-12-21; where they differed,
the PRD was corrected to match the code.

### 2026-12-15

| Decision | Before | IDs | In the code |
| --- | --- | --- | --- |
| The outbound list has three sections: **Plan** (shipping plans, older drafts), **Process** (batches still processing, older submitted orders) and **History** (completed batches, older completed or cancelled orders). A batch moves to History by itself when it completes. The menu is called **Outbound**. | One list; menu "Outbound orders" | OUT-10 | `apps/web/public/views/records.js` (sections), `views/shared.js` (menu) |
| **Inbound number** is a fixed field of a shipment batch or an older order, not a custom column. Admins edit it in the table at any time; partners while the batch or order is in progress, and at any time in its Edit form. | — | CF-10 | `PATCH /api/shipping-plans/:id/batches/:batchId`, `apps/api/src/order-fields.ts` |

### 2026-12-16

| Decision | Before | IDs | In the code |
| --- | --- | --- | --- |
| Approving a task marks its linked stock lines settled, with one audit entry per line; their status does not change. | Settled through processing records | INV-04, TSK-07 | Task approval in `apps/api/src/operations/records.ts` |

### 2026-12-17

| Decision | Before | IDs | In the code |
| --- | --- | --- | --- |
| A pending or available stock line is edited as a batch or unit by unit. Unit by unit, each unit can be disposed and get its own notes; units that differ split into new lines. Disposed lines show under the disposed filter and can be restored to available, as a batch or unit by unit. Boxed lines cannot. | Whole-line edits only | INV-10 | `PATCH /api/stock-lines/:id`, `POST /api/stock-lines/:id/units` |
| Warehouse cards replace the Overview KPI strip; each figure links to the filtered page. | KPI strip | UI-07 | `apps/web/public/views/overview.js` |
| A floating debug control on every page switches between test and real data without a restart, and saves or resets the data set in use. Only with `DEBUG_PANEL=1`. | Control on the sign-in page | DEV-01 | `apps/api/src/debug.ts`, `apps/api/src/index.ts` |
| Attachments stay on the server's own disk by data set (`.file/attachments/test`, `.file/attachments/real`), also on the deployed machine. | Private local storage or R2 | FILE-09 | `apps/api/src/file-store.ts` |
| Frontend migration plan: React frontend first, then CLI and MCP, then the PRD split. Withdrawn 2026-12-21. | — | — | No code; the proposal is deleted |

### 2026-12-18

| Decision | Before | IDs | In the code |
| --- | --- | --- | --- |
| A box size is entered as length, width and height and stored as `45×40×31`: empty, or three positive numbers up to 500. | One text field, for example `45×40×31` | OUT-06 | `apps/api/src/operations/packing.ts`, three inputs in `views/records.js` |

### 2026-12-19

| Decision | Before | IDs | In the code |
| --- | --- | --- | --- |
| The **multiple returns** flag is removed from stock lines. | Set by the partner when receiving | INV-01, INV-08 | Migration `0016_drop_multiple_returns.sql`; no other references |
| The partner sets **Settled**, in the stock line dialog or by clicking the value in the expanded stock lines. | Admins only | INV-08 | `PATCH /api/stock-lines/:id`, `views/inventory.js` |

### 2026-12-20

| Decision | Before | IDs | In the code |
| --- | --- | --- | --- |
| One receipt holds one or more products with a quantity each; warehouse, type, notes and import date are shared, and a product appears once. Types are `Purchase`, `Return`, `Transfer` and `Other`. | One product per receipt | RCV-02 | `POST /api/receipts`, table `receipt_items` (migration `0017`). The response keeps `id` and adds `stockLineIds`; `stockLineId` appears only for one item. |
| Admins edit stock lines (notes, settled, dispose, restore, unit by unit) only while acting as the partner. | Admins edited notes and set settled directly | INV-04, INV-08, INV-10 | `requirePartner` on the stock line routes |
| Completing boxes and batches, returning completed boxes and restoring returned boxes are partner operations; admins do them only while acting. Admins keep approval of tasks and requests and focus on scheduling and assigning tasks. | Admins completed and returned completed boxes in their own name | OUT-07, OUT-08 | `requirePartner` in the batch actions of `apps/api/src/operations/shipping-plans.ts`; tests expect 403 for an admin not acting |

### 2026-12-21

| Decision | Before | IDs | In the code |
| --- | --- | --- | --- |
| Partners add and edit products; admins only while acting as a partner. Products are shared, so any partner can edit any product. | Admins managed the catalog; partners read it | CAT-01 | `requirePartner` on `POST` and `PATCH /api/products` |
| The warehouse partner edits completed outbound orders under History; admins only while acting. Older submitted orders are still reviewed by admins in their own name (complete, recall, cancel). | Admins edited completed orders directly | LCK-03, OUT-07 | `PATCH /api/records/:id` (`requirePartner`), `recordActions` in `records.ts` |
| The tracking number is the inbound number of each shipment batch; forms show no separate tracking field. | A tracking number on the plan | OUT-04, CF-10 | The forms in `views/records.js`; the API still accepts and stores a plan's `tracking` value for existing data |

**Now:** Task approval ended on 2026-12-23. Finance replaced partner-set stock marks on 2026-12-25 (FIN-03). Standalone order editing ended with the move to batches on 2026-12-23. The debug control was retired on 2026-12-23 (ADR-0014). Older draft, submitted and cancelled orders are
gone since 2026-12-22, see
[Earlier outbound flow removed](#2026-12-22--earlier-outbound-flow-removed).
The plan's `tracking` value is gone too, see
[Tracking number and partner-editable columns removed](#2026-12-22--tracking-number-and-partner-editable-columns-removed).
The 2026-12-15 inbound number rule changed as well: since
2026-12-21 admins set it only while acting as the partner. The database page
conflict noted here was resolved on 2026-12-21: the page is read only. See
[2026-12-21 · Admin and partner permissions](#2026-12-21--admin-and-partner-permissions).

## 2026-12-21 · Admin and partner permissions

The permissions in the code were listed for the owner, who confirmed them as
the current rules. The PRD permission matrix now matches them.

| Question | Owner's answer |
| --- | --- |
| Do the admin and partner permissions in the code hold? Partner work (products, receiving, processing, stock lines, shipping plans and batches, editing completed orders) only while acting; accounts, tasks, request review, older submitted orders, custom columns, files and backups only in the admin's own name; linking stock to open tasks in both. | Yes, no problems. Record them in the docs. |
| The inbound number has two routes: the batch edit requires acting, the list cell lets admins edit in their own name. Which rule holds? | Acting as the partner is required. |
| The database page offers editing products and stock lines, but those routes require a partner, so the super admin's edits fail. | That is by design. The database page becomes view only and edits nothing. |

Changes: `PUT /api/records/:id/inbound-number` requires a partner
(`requirePartner` in `apps/api/src/order-fields.ts`), and the list shows the
inbound number read only to admins not acting (CF-10). The database grid has
no editors (`apps/web/public/views/database.js`), and SUP-08 is withdrawn.

**Now:** Task and request permissions were withdrawn on 2026-12-23. The review of older submitted orders ended on 2026-12-22. Completed shipments use the same batch permissions since 2026-12-23.

## 2026-12-21 · Default warehouse removed

The inventory page no longer has a default warehouse preference. Its selector
uses the address when one is present, otherwise selecting the only warehouse
or all visible warehouses. The unused `users.default_warehouse_id` column,
preference endpoint field, seed values and backup export field were removed in
migration `0019_robust_nick_fury.sql`.

**Now:** holds.

## 2026-12-21 · Super admin overrides, record locks and the flow map

Checked against the code (`apps/api/src/permissions.ts`): the super admin
holds `accounts.admins`, `accounts.edit`, `warehouses.edit`, `actAs`,
`records.import`, `database.read` and `audit.read`, and nothing else.

| Question | Owner's answer |
| --- | --- |
| The 2026-12-04 design planned super admin overrides: edit any record in any state, stock corrections, settlement line edits (phases 2–4). The code went the other way. Which holds? | The code. The old requirement changes. |
| Hard delete of records created by mistake (open since 2026-12-04)? | Dropped as well. |
| The PRD and glossary describe record locks with an admin unlock and a reason. The code has none: final records and settled stock lines simply cannot be edited. | The code holds. |
| Keep the System Flow Overview and `prototypes/ui-v01/js/machines.js` as the source of the interaction documentation? | No longer needed. |

Changes: SUP-01 rewritten to the current rights, SUP-02 withdrawn,
`docs/02-design/super-admin.md` narrowed (phases 2–4 and §7 closed). LCK-03,
AUD-01, CF-12 and the glossary no longer mention record locks. The super
admin phases and System Flow Overview items left `docs/TODO.md`.

**Now:** holds, except that settled stock lines can be edited, see
[Requirements aligned with the code](#2026-12-22--requirements-aligned-with-the-code).
The `machines.js` references were updated in
[2026-12-21 · Settlement removed, flow map retired](#2026-12-21--settlement-removed-flow-map-retired).

## 2026-12-21 · Settlement removed, flow map retired

| Question | Owner's answer |
| --- | --- |
| Settlement lines and statements (STL): keep the module? | Remove the whole module. |
| `machines.js`, the generator and `interaction-map.md`: still useful? | No; there is no complex flow control. Delete them. |
| The prototype runs on `machines.js`. Delete the whole `prototypes/ui-v01`? | Yes, delete it. |

Changes: the `settlements` table is dropped (migration
`apps/api/drizzle/0018_drop_settlements.sql`; both data sets had no rows),
with its API route, the Settlement page, the menu entry, the database page
entry and the partner backup export. Approving a task no longer creates a
settlement line; it still marks the linked stock lines settled (TSK-07).
Withdrawn: TSK-06, REQ-04, STL-01 to STL-04, UI-08 and the statement
notification; R30 superseded. The task reward (TSK-03) and the approved
request amount (REQ-03) stay as recorded fields. The stock-line **Settled**
marker (INV-04) stays. `prototypes/ui-v01/tools/gen-interaction-map.js` and
`docs/02-design/interaction-map.md` are deleted, and with them the whole
`prototypes/ui-v01` (it stays in git history). `prototypes/ui-v02` stays.

**Now:** Tasks and requests were withdrawn on 2026-12-23. Finance now manages stock marks (FIN-03).

## 2026-12-21 · Migration proposal withdrawn

| Question | Owner's answer |
| --- | --- |
| Keep the migration proposal of 2026-12-17 (React rewrite in `online/fe`, then CLI and MCP, then the PRD split)? | Withdraw it as a whole. Delete `docs/04-migration/` and every reference to it. |

Changes: `docs/04-migration/02-proposal.md` is deleted (it stays in git
history). `apps/web` stays the frontend, with no freeze and no `online/`
workspace (ADR-0006); CLI and MCP are no longer tied to a rewrite (AI-01 to
AI-06, ADR-0004). The TanStack decision of 2026-12-11 is withdrawn with it,
and the frontend stack ADR is not written. The documentation reorganization
in `docs/README.md` goes on without the proposal. The unused shipping-plan
routes from the proposal moved to `../TODO.md`.

**Now:** the frontend decision was superseded on 2026-12-22. The online client is active as of 2026-12-23 (ADR-0015).

## 2026-12-22 · Unbuilt task features deferred

| Question | Owner's answer |
| --- | --- |
| The task category, per-piece reward and completed quantity are not in the code, though TSK-02, TSK-03 and TSK-05 were marked `Implemented`. Keep or withdraw them? | Keep them and put them in the TODO. |

Changes: TSK-02, TSK-03 and TSK-05 are marked `Partial`, and `../TODO.md`
lists what is missing. No code changed; a task keeps one fixed reward.

**Now:** superseded on 2026-12-23. All task requirements were withdrawn.

## 2026-12-22 · Outbound orders take only box labels

| Question | Owner's answer |
| --- | --- |
| FILE-01 allows only box labels on an outbound order, but the API also accepted a file that named no box. Refuse it? | Yes. Add the check and a test. |

Changes: `POST /api/files` refuses an upload to an outbound order that names no
box (`apps/api/src/files.ts`); FILE-01 and the glossary term File say so. The
web pages already sent only box labels, and no stored file was affected.

**Now:** holds.

## 2026-12-22 · Glossary holds only terms in use

| Question | Owner's answer |
| --- | --- |
| Keep `On hold`? | No. Delete the term and take it out of Physical status and On hand (INV-03, INV-06). |
| Keep terms that are withdrawn or not built yet? | Delete the ones not in use. |

Changes in `../business/glossary.md`:

- Withdrawn, deleted: On hold, Multiple returns, Settlement statement,
  Reporting currency, Expiry (FILE-02).
- Not built, deleted: AI recognition (RCV-04), Inbound notice (RCV-05), Task
  category (TSK-02), Field lock (CF-05), Notification event and Message (MSG),
  Outbox (OFF-02). Their requirements stay; a term returns when it is built.
- Former names removed: Available was "Ready to ship", Boxed was "Allocated",
  Code replaced the SKU.
- Settlement status is now called Settled, and the receipt types follow RCV-02.

**Now:** holds.

## 2026-12-22 · Earlier outbound flow removed

| Question | Owner's answer |
| --- | --- |
| Is a term needed for orders from before shipping plans? | No. There is only Plan, Process and History, as in the code. |
| The API still held the earlier flow (draft, submit, complete, recall, cancel), which no screen could start. Remove it? | Yes. |
| Partners could edit custom values only on draft orders, which no longer exist. Allow it on plans? | No. The current behaviour is the rule: partners do not edit custom values. |

Changes: `POST /api/records` no longer creates outbound orders, and the
`complete` and `recall` actions are gone (`apps/api/src/operations/records.ts`).
`PUT /api/records/:id/inbound-number` needs a batch, and
`PUT /api/records/:id/fields` is for admins (`apps/api/src/order-fields.ts`).
The pages lost the draft form, the order action buttons and the draft and
cancelled rows. Completed orders without batches (two in the real data) stay
under History and are still edited by the partner (LCK-03). No stored record
was in a removed state. OUT-07, OUT-10, CF-02, CF-10, CF-12, SUP-06, the
permission matrix, the message events, the glossary and `../ui/style.md` follow.

**Now:** standalone orders migrate to the same batch model and permissions as all other shipments (OUT-10, 2026-12-23).

## 2026-12-22 · Admins upload box labels in their own name

| Question | Owner's answer |
| --- | --- |
| Outbound work requires acting as the partner (OUT-07), but admins can upload box labels directly. Require acting there too? | No. It stays as it is. |

Changes: documentation only. OUT-06, OUT-07, the permission matrix and
`../ui/style.md` name the exception: plans and shipment batches only. A
completed order without batches still needs acting as the partner
(`apps/api/src/files.ts`).

**Now:** standalone orders migrate to the same batch model and permissions as all other shipments (OUT-10, 2026-12-23).

## 2026-12-22 · Tracking number and partner-editable columns removed

| Question | Owner's answer |
| --- | --- |
| No screen shows the tracking number (`tracking`) any more, but the API still stores it. The inbound number is the number in use. Remove it? | Yes. |
| A custom column can be "editable by partners", which works the same as "read only". Remove the choice? | Yes. Keep "visible to partners" and "admin only". |
| OUT-05 still asks for a carrier, which was never built. Keep it? | No. Delete it. |

Changes: `tracking` is gone from the outbound order details, the API and the
forms; `POST` and `PATCH /api/shipping-plans` refuse it. OUT-05 keeps only
the ship date, which is the batch date. A column's visibility is `view` (the default) or
`admin`. Migration `0020_drop_tracking.sql` removes stored `tracking` values
and turns `edit` columns into `view`; both seed folders are updated. Real data
had no tracking numbers and no custom columns. Audit entries keep what they
recorded. The carrier and tracking number of a receipt (RCV-02) were dropped
separately, see
[Unbuilt receipt fields dropped](#2026-12-22--unbuilt-receipt-fields-dropped).

**Now:** holds.

## 2026-12-22 · Unbuilt receipt fields dropped

| Question | Owner's answer |
| --- | --- |
| RCV-02 lists a condition, source channel, carrier, tracking number and order/RMA reference that the system never stored. Keep them? | No. Delete them. |

Changes: documentation only; the code never had these fields. A receipt keeps
its type, products with quantities, notes and import date (RCV-02), and other
details go in the notes. Checking the condition of a device stays a processing
step (PRC-01).

**Now:** holds.

## 2026-12-22 · Glossary aligned, product search deferred

| Question | Owner's answer |
| --- | --- |
| Several glossary definitions differ from the code, and terms in use are missing. Change them all as proposed? | Yes, all of them. |
| RCV-03 was marked implemented, but the product is picked from a plain list: there are no "recently used" products and no search. Keep them? | Drop "recently used". Product search goes to the TODO, and RCV-03 becomes partial. |

Changes: documentation only. The glossary corrects Admin, Settled, Box, Task
reward and Custom field, drops Serial number, and adds Super admin, Shipping
plan, Shipment batch, Inbound number, Import entry and Storage cap. Task
reward names only the fixed amount in use; the per-piece reward stays in
TSK-03 and the TODO.

**Now:** Task rewards were withdrawn on 2026-12-23.

## 2026-12-22 · Requirements aligned with the code

Every requirement file was compared with the code. The owner approved all the
proposals below.

| Question | Owner's answer |
| --- | --- |
| LCK-03 says settled stock lines cannot be edited, but the code allows it. Which holds? | The code. **Settled** is a marker and locks nothing (LCK-03, INV-04, INV-08). |
| OUT-02 (generate an outbound order from a task) was marked implemented but was never built. Keep it? | No. Withdrawn; a task links stock directly (TSK-07). |
| REQ-01 has an optional task link on a reimbursement, which was never built. Keep it? | No. Name the task in the description. |
| CF-01 allows custom fields on six kinds of record and in eight types. The code has text fields on outbound orders only. Which holds? | The code. |
| Messages, stock count and inbound notice are described in the UI document but not built. | Keep the requirements as `Planned`, list them in the TODO and take them out of the UI document. |
| Fix the remaining differences, where the code is right and the documents are out of date? | Yes, in the same change. |

Changes, documents:

- CF-01 formerly covered products, receipts, stock lines, outbound orders,
  tasks and requests, with the types text, number, date, single and multi
  select, checkbox, money and link.
- The permission matrix, PTN-02 and AUTH-10 match the code. CF-04 becomes
  `Planned`. DOC-01 becomes `Partial`: only tasks hold a link, and links on
  processing steps are in the TODO. DOC-02 is a plain link, not a card.
- Import entries are made only while acting as a partner (SUP-06).
- `../ui/style.md` describes the running app. Ideas that were never built are
  gone from it: the phone bottom bar and Home screen, number steppers, copying
  the previous box, configurable tables and saved views, and the prototype's
  overview concepts A, B and C.
- `../business/super-admin.md` describes the current rights. The 2026-12-04
  design (context, owner decisions and phases) is in git history as
  `docs/02-design/super-admin.md`.
- Requirement rows state the current rule only. Their dates and former rules
  moved to the table below.

Changes, code: the confirmation for disposing units said they no longer show
on the inventory page. It now says they show under the **Disposed** status and
can be restored there (INV-10, `apps/web/public/app.js`).

Two questions stay open: Q2 and Q3 in
[`../business/open-questions.md`](../business/open-questions.md).

**Now:** Tasks, requests and their reference links were withdrawn on 2026-12-23. Q2 and Q3 were answered the same day, see
[Partner backups without the audit log, badge dropped](#2026-12-22--partner-backups-without-the-audit-log-badge-dropped).

### Dates and former rules moved from the requirement files

Only what the entries above do not already record.

| IDs | Dates and former rules |
| --- | --- |
| AUTH-07 | 2026-12-08: test databases may set `RELAXED_PASSWORDS=1`. |
| AUTH-11 to AUTH-15 | 2026-12-16: sign-in email, code sign-in and password reset by email (ADR-0011). |
| SUP-06 | 2026-12-08: import entries. 2026-12-10: product import removed. |
| SUP-07 | 2026-12-09: database page. 2026-12-10: table names and column visibility. 2026-12-15: cells show stored values, without names or links; menu "Database tables" shortened to "Database". 2026-12-16: full width and page scrollbars. |
| AUD-03 | 2026-12-11: super admin only, replacing the one-line history entries of 2026-12-10. 2026-12-15: menu "Audit log" shortened to "Log". |
| PTN-03 | 2026-12-11: floating control. 2026-12-14: pencil icon, accent border and menu, replacing the top banner. |
| CAT-01, CAT-02 | 2026-12-08: the code replaces the SKU; product name, brand, model/size, barcode and reference links dropped (the former CAT-02). 2026-12-16: category filter. |
| INV-03 | `Boxed` was called `Allocated`. 2026-12-17: `On hold` removed. |
| INV-09 | 2026-12-11: one row per product. 2026-12-15: **All warehouses**. 2026-12-16: rows expand in place (a dialog before) and category filter. 2026-12-17: disposed status. |
| PRC-05 | 2026-12-08: disposed quantity in processing. |
| CF-09 | 2026-12-15: deleting a column requires typing its name. |
| OUT-03 | 2026-12-08: optional destination, one or more boxes. |
| OUT-06 | 2026-12-09: box size, weight and label. 2026-12-11: label upload; no details, status, attachments or custom fields card. 2026-12-14: volume and item bar chart. 2026-12-18: cards by default. 2026-12-21: two-column opened card and the **Edit** fold. |
| OUT-08 | 2026-12-21: batch name, date and inbound number can be edited in any batch state. |
| OUT-10 | 2026-12-11: the Drafts page of 2026-12-10 withdrawn. 2026-12-14: filters and custom time range. 2026-12-15: no **Status** column. |
| TSK-07 | 2026-12-16: linked stock. |
| FILE-02, FILE-07, FILE-08 | 2026-12-17: one storage cap replaces expiry dates; cleared files; **Documents** and **Backup** tabs. |
| BKP-02 to BKP-05 | 2026-12-17: a storage cap replaces the fixed count of 30 backups; local snapshots replace D1 Time Travel on the server; backup frequency; backup downloads. |
| DEV-01 to DEV-03 | 2026-12-17: both data sets can be reset; one JSON file per table replaces `accounts.json`, `products.json`, `inventory.json` and `records.json`. 2026-12-20: the debug button moved to the top right corner. |
| NFR-02 | 2026-12-17: self-hosting (ADR-0001). |
| LCK-04 | 2026-12-21: moved to the AI requirements. |
| UI-07 | 2026-12-10: KPI strip. 2026-12-14: open tasks removed, map added. 2026-12-15: KPI column, user menu and route distance. 2026-12-16: available stock in the panel. 2026-12-17: a heat table was tried and removed the same day. |

## 2026-12-22 · Partner backups without the audit log, badge dropped

| Question | Owner's answer |
| --- | --- |
| Q2: only the super admin reads the audit log (AUD-03), but backup downloads include it: every entry for admins, the entries about their own rows for partners. Keep it? | Leave it out of the partner's file. The admin's full snapshot keeps it, because a restore needs it. |
| Q3: the light purple "Super admin" badge of 2026-12-11 was never built. Build it or drop it? | Drop it. |

Changes: the partner's JSON file has no `audit` table any more
(`apps/api/src/backups.ts`), also for backups taken earlier, because the file
is built at download time. BKP-05 and AUD-03 say so. The badge needed no code
change: menus only the super admin can use show for the super admin only.

**Now:** The badge remains dropped. Snapshot downloads are now restricted to the super admin (BKP-05).

## 2026-12-22 · Receipt products in partner backups

| Question | Owner's answer |
| --- | --- |
| A partner's backup file has the receipts but not the quantity per product (`receipt_items`). The receipt row keeps only the first product and the total, so a receipt of 40 P2 and 25 F5A+ reads as 65 P2. Add them? | Yes. |

Changes: the partner's JSON file has a `receipt_items` table with the rows of
their own receipts (BKP-05, `apps/api/src/backups.ts`). Receipts recorded
before migration `0017` have no rows there; they held one product each, so the
receipt row is complete.

**Now:** Partner downloads were retired (BKP-05).


## 2026-12-22 · New frontend workspace restarted

| Question | Owner's answer |
| --- | --- |
| Should the frontend migration restart after it was withdrawn on 2026-12-21? | Yes. Build `online/fe` with React, TypeScript and Vite, using TanStack Router, Query, Form and Table. Keep `apps/web` as the production reference while every page and interaction is checked against it. |

Changes: the new frontend workspace is added to the npm workspaces. It is a
client-rendered application with a Vite proxy for `/api`; its base path is
`/online/`. The database page continues to use Tabulator (ADR-0007), and
Overview continues to use Mapbox (ADR-0009). This decision supersedes the
2026-12-21 withdrawal for the frontend only. The CLI, MCP, hosting and API
work remain unchanged.

**Now:** the stack holds. The original client is available in Git history (ADR-0015).


## 2026-12-23 - Backend workspace moved to online/be

| Question | Owner's answer |
| --- | --- |
| Where should the backend live while the frontend moves to `online/fe`? | Move the backend source, migrations, seed tools and tests to `online/be`. Keep every `apps` workspace in the repository during verification. |
| Should the build include runtime database files, attachments or backups? | No. Build rules may describe `dist`, but runtime data stays in external VPS storage and deployments must not overwrite it. |

Changes: `online/be` is the new backend workspace and `apps/api` remains a
compatibility copy. The API contract and environment variables stay unchanged.
The root `dist` layout is documented, but no build is run as part of this
decision.

**Now:** ADR-0014 retires the seed tools. ADR-0015 removes the legacy workspaces and the `apps/` directory.

## 2026-12-23 · Stock line record time

| Question | Owner's answer |
| --- | --- |
| Which part of the existing stock line notes should have its own field? | Extract the date into `record_time` (记录时间). Leave it null when there is no date in the notes. |

INV-01 keeps the remaining text in `notes`. The online backend and the two
seed files use the existing import convention for date-only values, noon UTC
in Unix milliseconds. The migration reads only the line's own notes and
preserves its creation time. Splitting a line copies its record time.

**Now:** superseded by the delivery due date decision below.

## 2026-12-23 · Stock line delivery due date

| Question | Owner's answer |
| --- | --- |
| What does the stock line date mean? | Rename `record_time` to `due_date` (应送货时间). It represents when delivery is due, independently of row creation and update times. |

The delivery due date is optional and survives stock line splits (INV-01).
The import date in SUP-06 does not supply a missing delivery due date.
Migration `0022` keeps the existing values, including nulls. Dates from
historical notes alone do not establish an agreed delivery deadline.

**Now:** superseded by the single ship date decision below (INV-01, OUT-10).

## 2026-12-23 · One working database

| Question | Owner's answer |
| --- | --- |
| Which working data should remain? | Keep `.data` and remove `docs/data`, `.data-fe` and `.data-test`. The owner will use DBeaver for direct maintenance. |

DEV-01 through DEV-03 are withdrawn. ADR-0014 keeps SQLite authoritative and
preserves attachment storage, database backups and partner downloads.

**Now:** `.data/` remains the only working database. An isolated manual preview can reuse `.date-test/` (ADR-0014). Only the super admin may download snapshots (BKP-05).

## 2026-12-23 · Delivery due dates on existing stock

| Question | Owner's answer |
| --- | --- |
| Should dates in the 33 existing stock line notes become delivery deadlines? | Add `due_date` with null values on all 33 rows. Keep every note unchanged. |

INV-01 leaves the deadline unknown until a delivery date is supplied. The
pending migration adds the column without parsing the historical notes.

**Now:** keep all existing values and nulls when renaming the column to `ship_date`.

## 2026-12-23 · Shipment batches share the shipping plan title

| Question | Owner's answer |
| --- | --- |
| How should outbound shipments be identified? | Keep multiple batches per plan. Remove `batches[].name`, use the order's `title` and distinguish shipments by ship date and inbound number. |

OUT-08, OUT-10, CF-10 and LCK-03 keep the partner's existing permissions.
A title change on the plan is visible on all its batches. Batch IDs, box
snapshots and status history remain intact. The migration removes only the
name property of each batch in outbound order details. Completed orders
without batches and historical audit entries keep their original data.

**Now:** standalone orders migrate to the same batch model and permissions as all other shipments (OUT-10, 2026-12-23).

## 2026-12-23 · One outbound order lifecycle

| Question | Owner's answer |
| --- | --- |
| What happens to past shipments stored without batches? | Migrate them to the current shipping plan and shipment batch model. |
| When should the new backend take over locally? | Take a SQLite snapshot, migrate the working data and switch port 3000 to `online/be`. |
| Which columns identify an outbound order and its deadlines? | Show Title, Updated and Due date. Hide Created in the list. Read deadlines from the actual stock line values. |

OUT-10 keeps the original order ID and title, with one completed batch for
each former standalone order. Existing shipped quantities are apportioned
by box. The normal return and restore rules apply, including confirmation
that completed goods are physically in the warehouse (OUT-08).

**Now:** the lifecycle holds. Ship date replaces Due date in all three sections (OUT-10).

## 2026-12-23 · Restore the reference interface in the online client

| Question | Owner's answer |
| --- | --- |
| How should the online frontend look and behave? | Match the original interface throughout. Keep only explicitly requested differences. |

Preserve the outbound order and batch changes (OUT-08, OUT-10, CF-10).
The React client uses the reference shell, controls, box cards, list
views, selections and confirmations. The database remains unchanged.

**Now:** Finance includes settlement reconciliation and Transactions (FIN-01 to FIN-11). Tasks and requests remain retired.

## 2026-12-23 · Single ship date and History editing

| Question | Owner's answer |
| --- | --- |
| Are Due date and Ship date separate business dates? | Use one Ship date. Rename `stock_lines.due_date` to `ship_date` and keep nulls null. |
| What else should the History edit form include? | Add Title and Notes. |

INV-01 and OUT-10 preserve the original stock values. Unassigned boxes
use stock line dates and each batch uses its own date. History edits the
plan's shared title and notes in the same save as the batch fields
(OUT-08, CF-10, LCK-03).

**Now:** holds.

## 2026-12-23 · Outbound list visibility and layout

| Question | Owner's answer |
| --- | --- |
| When should a plan appear under Plan? | Show it only while at least one box awaits assignment. Keep processing and completed batches in their own sections. |
| How should the sections line up? | Align the tables and reduce the space taken by empty sections. |

OUT-10 counts plan rows and batch rows independently. A partially shipped
plan can appear in both Plan and History. Returning a box to an otherwise
fully assigned plan brings that plan back into the list.

**Now:** holds. History displays ship dates in collapsible group headings (OUT-10).

## 2026-12-23 · History grouped by ship date

The owner approved grouping History by ship date. A day can be collapsed
or expanded and shows the number of shipments and completed boxes in the
filtered results. Each batch retains its own row, inbound number and link.
Plan and Process keep their existing tables.

**Now:** holds (OUT-10).

## 2026-12-23 · Disposed and shipped stock tables

The owner requested separate tables for disposed and shipped items.
The Database page lists both groups by stock line. The same stock
continues to count only once. Inventory, task links, shipment boxes and
audit records keep their original stock line IDs.

**Now:** Task links were retired later that day. The stock tables remain in use (INV-11, SUP-07).

## 2026-12-23 · Finance heading and manual stock settlement

The owner removed Tasks and Requests, including reimbursements and work
claims. The navigation retains **Finance** (财务) as a heading without
child pages. Remove the review count from Overview, the approval workflows,
linked stock, evidence uploads and the corresponding permissions. Retire
TSK-01 through TSK-05, TSK-07 and REQ-01 through REQ-03. Preserve existing
records, audit entries, attachments and full backups.

Settled remains a manual yes/no stock flag, independent of physical status.
Partners can set or clear it on a line or on eligible individual units.
Settlement and disposal in the editor require separate confirmations and
notes. The whole-line shortcut remains available. No payment workflow,
additional status or inventory filter is introduced.

**Now:** Finance controls settlement. Disposing of settled units creates a supplement (FIN-06). The task and request workflows remain retired.

## 2026-12-23 · Delete a database backup

The owner requested a delete action alongside the download for each
database backup. The existing backup management permissions apply.
Automatic cleanup still preserves the newest snapshot.

**Now:** Only the super admin may download or delete backups (BKP-05). The selection pencil replaces the row delete button. Automatic cleanup still follows BKP-02.

## 2026-12-23 · Super admin control of backups and logs

The owner restricted backup and audit downloads and deletion to the super
admin. In the log, the pencil enables selection. Download the selection as
one file or delete it after confirmation. Keep the other roles' existing
permissions for creating backups and reading backup times.

**Now:** holds (AUD-02, AUD-03, AUD-05, BKP-05).

## 2026-12-25 · Backup selection

The owner requested the same pencil and checkboxes as on Log, with
select-all and deletion of the selected backups. Downloads remain
individual SQLite files. The super admin restriction still applies.

**Now:** holds (BKP-05).

## 2026-12-25 · Document selection

The owner requested the same pencil and selection controls on Documents
as on Backup. Admins can select all deletable documents in the filtered
list and confirm deletion once. Downloads stay individual.

**Now:** holds (FILE-08).

## 2026-12-25 · Settlement reconciliation

The owner chose a product comparison under Finance. Compare quantities
recorded together by model, including historical settlements, with available
and shipped units. Keep the compact paired bars and per-product trial
inputs. Exclude disposed stock and prevent settling disposed units or
disposing of settled units. The manual flag and finance sheets have separate
purposes. Clear the stock flag before disposing of a marked unit. Both
roles may record a sheet. Admin completion locks it for partners, who can
request another edit. Show excess quantities in red and never save them.
Task rewards and reimbursements stay withdrawn.

**Now:** The comparison and access rules remain. Stock marks and supplements supersede independent totals and the disposal block (FIN-03 to FIN-07).

## 2026-12-25 · Settlement marks and replacement balances

The owner chose stock marks as the source of truth. Only administrator
completion applies the settlement (3B). Inventory can no longer toggle
marks. Disposing of settled units creates a supplementary sheet that
uses existing available units immediately (2A), then newly processed
available stock (1A). Match warehouse and product. Show opposite balance
signs for partners and admins. Restoration cancels outstanding units first.
Previously replaced units return unsettled. Preserve physical flows.

**Now:** holds (INV-04, INV-08, INV-10, PRC-05, OUT-04, FIN-01 to FIN-07).

## 2026-12-25 · Settlement product selection

The owner requested the same pencil interaction as on Documents. Open
the comparison with selection closed. The pencil enables multiple product
selection and trial entry.

**Now:** Selection and trial entry stay in Settlement reconciliation.
The read-only comparison moved to Statistics (FIN-01, FIN-02).

## 2026-12-25 · Shared partner balances and payment confirmation

The owner selected two pricing methods, one account per partner across
warehouses, one company side across admins, and one currency per partner.
Use the agreed opening balance for earlier money and record earlier stock
quantities separately. Put payments and optional proof in Transactions.
Require an explicit confirmation from each side. Both Finance pages
show the same account summary.

**Now:** holds (FIN-08 to FIN-11, FILE-10).

## 2026-12-26 · Local preview data

The owner chose `.date-test/` at the repository root for temporary
manual preview data. Keep its SQLite database, uploaded files and
backups together across restarts. Keep the working service on `.data/`.

**Now:** holds (ADR-0014).

## 2026-12-26 · Overview map overlays

The owner requested that the user filter and warehouse cards float over
the right side of the full-width map. Keep map controls accessible and use
the muted visual style of Settlement reconciliation for the cards.

**Now:** holds (UI-07).

## 2026-12-26 · Finance sidebar actions

The owner requested section links under Settlement reconciliation and
a creation action under each Finance page. New settlement starts product
selection. New transaction opens payment registration. Posting and approval
rules stay unchanged.

**Now:** New settlement still applies. The Finance records decision below
moves payment registration into Records (UI-01, FIN-02, FIN-08 to FIN-11).

## 2026-12-26 · Finance submenu presentation

The owner requested equal weight for all child items, a plain New
settlement label, an arrow pointing to the selected content and a
second click to collapse an expanded menu.

**Now:** The owner replaced the arrow with a gentle change in heading
color. Equal weight and click-to-collapse still apply (UI-01).

## 2026-12-26 · Finance records

The owner moved the Transactions module to **Records** under Settlement
reconciliation, replacing Settlement history. Records has no submenu.
Keep the warehouse's settlement sheets and the partner's account activity
in this section. Register payments in the page and keep both approvals.

**Now:** holds (UI-01, FIN-04, FIN-08 to FIN-11, PTN-03).

## 2026-12-26 · Read-only product statistics

The owner moved the product comparison to Finance → Statistics → By
product. Keep this chart read-only. Settlement reconciliation retains
New settlement, draft editing, supplementary sheets and Records.

**Now:** holds (UI-01, FIN-01, FIN-02, PTN-03).

## 2026-12-26 · Default Finance scope

The owner wants admins to start with All partners and choose a partner
explicitly. The overview keeps balances separate by account. A settlement
still belongs to one warehouse. Partner and acting sessions stay restricted
to the partner's own data.

**Now:** holds (UI-01, FIN-01, FIN-02, FIN-11, PTN-03).

## 2026-12-26 · Shorter settlement labels

The owner shortened the Finance page name to **Settlements** and the
creation action to **New**. The existing routes and settlement rules
remain in effect while the product selection workflow is under review.

**Now:** holds (UI-01, FIN-02).

## 2026-12-26 · Select products and specify settlement quantities by status

The owner chose the step-by-step workflow with a selected list across
product categories. Generate a local sheet first, then enter separate
available and shipped quantities. Completion must respect each amount.
This replaces automatic shipped-first allocation for new split sheets.
Existing totals keep their previous meaning.

**Now:** holds (UI-01, FIN-02, FIN-03, FIN-05, FIN-10).

## 2026-12-26 · Partner opening balances

The owner moved Set opening balance into its own destination under
Settlements. Select one partner across all their warehouses. Start at
zero with no linked products. Allow filtering by product category and
checking multiple models. Records retains the posted opening details.

**Now:** The owner shortened the page label to Opening balance (期初).
The account rules and the existing link still apply (UI-01, FIN-08, FIN-11).

## 2026-12-26 · Separate settlement pages

The owner separated New and Records under Settlements. Each has its
own address and content. Preserve the current scope between them.
The former section links now open these pages directly.

**Now:** holds (UI-01, FIN-02, FIN-11).

## 2026-12-26 · Amount already settled at opening

The owner requested a separate amount already settled below the opening
amount. Subtract it once to determine the partner's actual opening
balance. Retain both inputs and keep older opening entries unchanged.

**Now:** holds (FIN-08, FIN-11).
