# Product Requirements Document (PRD)

> Status: Draft v0.8
>
> **Source**: `Stated` = given by the owner; `Proposed` = suggested, awaiting
> confirmation; `Agreed` = proposed and accepted. Priority: Must / Should / Could.
> Open questions: `open-questions.md`. Deferred work: `../TODO.md`.
> Hosting decision: `../02-design/adr/0001-hosting-platform.md`.
> Backend stack and system of record: `../02-design/adr/0002-backend-stack.md`,
> `../02-design/adr/0003-system-of-record.md`.
> Authentication: `../02-design/adr/0004-authentication.md`.
> Files and backups: `../02-design/adr/0005-files-and-backups.md`.

## 1. Roles and permissions

Model: role-based access control plus data scoping.

- **Super admin** (the owner, created by `npm run owner`; exactly one): has
  every admin right, manages admin accounts, and can edit all data in every
  record state without unlocking (SUP-01). Design and phases:
  `../02-design/super-admin.md`.
- **Admin** (2–3 people, equal rights in v1): full access to everything.
- **Partner** (one account per household in v1): only their own home warehouses
  and their own tasks, orders, requests, statements and messages.
- Admins and the super admin never own a home warehouse. To work in a
  partner's warehouse they **act as that partner** from the floating
  **Act as a partner** control on workspace pages, or from the **Act as a
  partner** tab of the **Accounts** page (PTN-03).

| Capability | Admin | Partner |
|---|---|---|
| Manage users (invite, edit alias, deactivate) | Partners (super admin: all) | No |
| Manage product catalog (add, edit) | Yes | Read |
| Custom fields | Global or per-warehouse columns; delete columns; edit values in any order state | Own-warehouse fields (paused until owner review, CF-03) |
| Record receipts | Act as the partner, then select their warehouse | Any owned warehouse |
| Process items (mark done) | Act as the partner, then select their stock line | Any owned warehouse, no approval needed |
| Outbound | Act as the partner to create shipping plans, edit boxes, arrange shipment batches, return processing boxes and release boxes (OUT-07); in their own name complete boxes, return completed boxes (OUT-08), review older submitted orders (complete, recall, cancel) and edit completed orders (LCK-03) | Own warehouse |
| Act as a partner | Yes (PTN-03) | No |
| Create and assign tasks | Yes | No |
| Work on and submit tasks | No | Own tasks |
| Submit reimbursements and work claims | No | Yes |
| Approve tasks and requests | Yes | No |
| Settlement statements | Create, mark paid | Own, read only |
| Log | Super admin only (AUD-03); admins have no access | No |
| Send messages | To anyone / broadcast | To admins |
| System settings and file management | Yes | No |

### 1.1 Record locks (LCK)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| LCK-03 | Settled statements and approved requests have record locks. Admins edit completed outbound orders directly. Saving preserves the completed state, reconciles shipped quantities against available stock and records the changes in the audit log. | Should | Agreed |
| LCK-04 | AI connections are granted either read-only or read-write access when authorized. | Should | Agreed |

### 1.2 Audit log (AUD)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| AUD-01 | Business record creation, updates and deletions are written to an append-only audit log: time (UTC), user, channel (`web` / `mcp` / `system`), entity and record, action, changed fields with old and new values (one format for every update, ADR-0010), and reason when required. Unlocking a finalized record requires a reason (LCK-03). | Must | Agreed |
| AUD-02 | Nobody can edit or delete audit entries through the UI or MCP. | Must | Agreed |
| AUD-03 | Only the super admin reads the audit log: the **Log** page under Administration (menu name shortened from Audit log / 审计日志 to Log / 日志 on 2026-12-15) and the change history on task and request details. Admins and partners have no audit access, and the API refuses their reads. Outbound order details show no change history. | Should | Stated 2026-12-11 (replaces the one-line history entries of 2026-12-10) |
| AUD-05 | Audit entries are kept indefinitely. | Should | Agreed |

### 1.3 Super admin (SUP)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| SUP-01 | The super admin can edit every business record in every state: products, accounts (alias), warehouses, receipts, stock lines, outbound orders, tasks, requests, settlement lines and custom fields. Record states and record locks do not block the super admin; there is no reopen step. Admins keep LCK-03. | Must | Stated |
| SUP-02 | Super admin edits keep invariants (no negative stock; stock effects of an edited record are recalculated atomically) and write audit entries with old and new values. A reason is optional. | Must | Agreed |
| SUP-03 | There is exactly one super admin. It cannot be created, deactivated or demoted in the UI. | Must | Stated |
| SUP-04 | The super admin and admins can switch to a partner's view and act on the partner's behalf; the audit log records both users. | Must | Stated |
| SUP-05 | Rights are defined in one capability table, returned to the browser with the signed-in user. | Must | Proposed |
| SUP-06 | **Import entries.** The super admin, signed in directly or acting as a partner, can mark a new receipt, processing record or outbound order as an import of past data and give its original date (or time). The record and the stock lines it creates carry that date and an "Imported" tag; the audit log keeps the real entry time and the `import` mark. Later actions on the record (submit, complete) happen at their real time. Products have no import option: the catalog only lists which products exist (2026-12-10). | Must | Stated (2026-12-08) |
| SUP-07 | A super admin using their own account can browse SQLite application tables under Administration. The read-only page shows column names and paginated rows from the current database in a data grid with resizable columns and rows. The table selector shows the Chinese table name followed by the SQLite name in brackets, for example `库存明细（stock_lines）`, in Chinese, and the SQLite name alone in English. Cells show the values as they are stored, foreign keys included, with no added names or links (decided 2026-12-15). The grid has no scrollbars of its own: the page area scrolls in both directions, with scrollbars at its far right and along its bottom that stay hidden until the pointer is near them. A row's own identifier column is hidden by default. Each column can be hidden or shown; this is a display setting saved per table in the browser and does not change the database. The API restricts access to the same role and excludes authentication secrets. | Must | Stated (2026-12-09); names, readable identifiers and column visibility stated 2026-12-10 |
| SUP-08 | On the database page, the super admin can edit descriptive columns in place: product code and categories, warehouse address, account alias and active flag, stock line notes, settled and multiple-returns flags and custom order field values (storage settings moved to Files · Backup on 2026-12-17). Each edit uses the same API, validation, permission check and audit entry as the business screen. Quantities, states, record details, identifiers, foreign keys, timestamps, the audit log, sessions, roles and file storage stay read-only there. | Must | Agreed (2026-12-09) |

## 2. Functional requirements

### 2.1 Authentication (AUTH)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| AUTH-01 | Log in with username + password. Browser and iCloud Keychain password managers can save and fill them. | Must | Stated |
| AUTH-02 | Accounts are created by admins only. The admin sets the alias, username and an initial password and passes the password to the user privately (e.g. WeChat). | Must | Stated |
| AUTH-03 | Codex connects on behalf of a user via OAuth and inherits that user's permissions. | Must | Agreed |
| AUTH-04 | A user can be logged in on several devices at once (phone, computer). Each device session can be listed and revoked separately. | Must | Stated (multi-device) |
| AUTH-05 | Deactivating a user revokes all web sessions and AI access immediately. | Must | Agreed |
| AUTH-06 | The backend stores salted password hashes and verifies passwords server-side. Passwords and hashes never appear in API or MCP responses, audit logs or user-facing exports. Restricted database backups contain hashes. | Must | Stated |
| AUTH-07 | Users change their own password (current password required, at least 8 characters; a button suggests a random password; a hint warns not to reuse passwords). Admins set a new password for users who forgot theirs. Either change signs the user out on all other devices. Local test databases only may set `RELAXED_PASSWORDS=1`, which accepts passwords of any length and usernames of 2 characters, so the test data can use simple sign-ins; production never sets it. | Must | Proposed (test rule stated 2026-12-08) |
| AUTH-08 | After 5 failed sign-ins for a username, sign-in for it is blocked for 15 minutes. | Should | Proposed |
| AUTH-09 | The username is unique (case-insensitive) and fixed. The alias is the display name shown to others; it is unique and can be changed by the user and by admins. The audit log stores user IDs and shows the current alias. | Must | Stated |
| AUTH-10 | The first admin account is created at deployment by a command the owner runs. The web app has no sign-up or first-run setup page. | Must | Proposed |
| AUTH-11 | **Sign-in email.** In My account a user adds one sign-in email, confirming with the current password. A verification link is sent to that address and the email is bound only after the link is opened and confirmed; the page may open in any browser (Safari is fine) and needs no sign-in. A link is valid for 24 hours, works once, and a newer link replaces the older one. An email belongs to at most one account (case-insensitive). Without a bound email an account signs in with its password only. | Must | Stated 2026-12-16 (ADR-0011) |
| AUTH-12 | **Changing the email** uses the same verification link. The old email stays bound until the new one is confirmed; after the change the old address receives a notice. | Must | Stated 2026-12-16 |
| AUTH-13 | **Email code sign-in.** The sign-in page has two tabs, password and email code; the user picks one each time. The user enters an email or username and receives a 6-digit code: valid 10 minutes, at most 5 tries, a new code after 60 seconds. The page shows the same message whether or not the account exists or has an email. Wrong codes count toward the AUTH-08 lock. | Must | Stated 2026-12-16 |
| AUTH-14 | **Forgot password.** From the sign-in page a user with a bound email gets a code, sets a new password (AUTH-07 rules) and is signed in; all other devices are signed out. | Must | Stated 2026-12-16 |
| AUTH-15 | Admins who may edit an account can remove its email, for a lost mailbox, but cannot add or change it. Binding, changing and removing an email, code sign-in and password reset by email are audited with the email address; codes and link tokens are stored only as hashes and never logged. | Must | Stated 2026-12-16 |

Email binding was added on 2026-12-16 (AUTH-11 to AUTH-15, ADR-0011).
Passkeys and phone/SMS login: deferred (`TODO.md`).

### 2.2 Partners and warehouses (PTN)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| PTN-01 | Admins manage multiple partners. | Must | Stated |
| PTN-02 | Each partner may operate multiple home warehouses. Each warehouse belongs to one partner. Each receipt, order, task and request names one warehouse; its stock and settlement entries retain that warehouse. Partners see their own warehouses. Admins review outbound orders in their admin role. | Must | Stated |
| PTN-03 | Admins and the super admin do not own a home warehouse. They can **act as** any active partner with a warehouse without leaving the current page, from a floating **Act as a partner** control at the bottom right of every workspace page (decided 2026-12-11). On a record of a partner's warehouse one click acts as that partner; on other pages the control opens a list of partners, or acts at once when there is only one. The **Act as a partner** tab of the **Accounts** page also lists them. While acting, the app shows that partner's view with that partner's rights only (admin-only screens are hidden), the floating control names the partner and offers a way back that also stays on the page, and every change is audited with the admin as actor and the partner as "on behalf of". If the current page is not available to the partner, acting opens the overview. Acting ends on return or sign-out. | Must | Stated; floating control stated 2026-12-11 |
| PTN-04 | Withdrawn (2026-12-08): admins no longer own warehouses, so there is no self-approval. | — | Stated |
| PTN-05 | Each home warehouse records its address in North American format: street address, optional unit, city, province or state, and postal or ZIP code. The country (Canada or United States) follows from the province or state; Canadian postal codes are stored as `A1A 1A1`, US ZIP codes as `12345` or `12345-6789`. The display name is generated as `<partner alias> · <city>` and follows alias changes. Creating a partner account takes one or more home warehouses. Commercial warehouses are not recorded here: each outbound order names its destination (OUT-03). | Must | Stated |

### 2.3 Product catalog (CAT)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| CAT-01 | A product is identified by a unique **code**, usually the model code (e.g. `F5A+`, `P2`, `NT2`), and has an optional category with Chinese and English labels. Product lists, stock lines and product selectors display the category in the active UI language. One code covers many units; stock is counted per code. The catalog page filters the products by **category** (all categories or one), like the inventory page (INV-09; added 2026-12-16). | Must | Stated (2026-12-08) |
| CAT-02 | Each product records when it was created. Products cannot be imported with a past date (SUP-06). | Must | Stated (2026-12-08); import removed 2026-12-10 |

Dropped on 2026-12-08: product name, brand, model/size, barcode and product
reference links (former CAT-02). The code replaces the SKU.

### 2.4 Reference documents and photos (DOC)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| DOC-01 | Processing steps and tasks can link to specifications, SOPs and other reference documents at external URLs. | Must | Stated |
| DOC-02 | Reference documents are displayed as link cards and opened externally. | Should | Stated |
| DOC-03 | Supporting images and PDFs are uploaded to eligible records under FILE-01 to FILE-08. | Must | Proposed |
| DOC-04 | Photos used for AI recognition go to the AI only and are not stored by the ERP. | Must | Stated |

### 2.5 Custom fields (CF)

Goal: most of the flexibility of spreadsheets without giving up a structured core.

| ID | Requirement | Priority | Source |
|---|---|---|---|
| CF-01 | Custom fields can be added to products, receipts, stock lines, outbound orders, tasks and requests. Types: text, number, date, single/multi select, checkbox, money (amount + currency), link. | Must | Agreed |
| CF-02 | Admins create fields for all warehouses or one warehouse, with a visibility: admin only, visible to partners, editable by partners. A Chinese and an English name are both required; the UI shows only the name for the current language and never mixes languages in column headers. | Must | Agreed |
| CF-03 | Partners create fields that apply only to their own warehouse's records. Built behind the `partnerColumns` flag (`apps/api/src/order-fields.ts`, `apps/web/public/views/shared.js`) and paused until the owner reviews the admin version. | Must | Agreed |
| CF-04 | Admins can apply a partner's field to all warehouses (making it global). | Must | Stated |
| CF-05 | Admins can lock any field: partners can then not delete or rename it, but may leave its value empty. | Must | Stated |
| CF-06 | Creating, changing, deleting, globalizing or locking a field definition creates notifications (MSG-02). Value changes go to the audit log only. | Must | Stated |
| CF-07 | Custom fields can be used in list filters and sorting. | Should | Proposed |
| CF-08 | Free-form tags on any record. | Could | Proposed |
| CF-09 | Admins delete a custom field. Deleting removes its values on every record, asks for a second confirmation in which the admin types the column name (decided 2026-12-15), and writes an audit entry with the number of values removed. | Must | Stated |
| CF-10 | On the outbound order list, admins add and delete custom columns and edit custom values in place; a value saves when the cell loses focus. Fixed columns (record, warehouse, status, created, updated) are never editable in the table. **Inbound number** is a fixed field, not a custom column (decided 2026-12-15): it belongs to a shipment batch (OUT-08) or an older order, is edited in place in the Process and History sections, and cannot be deleted. Admins edit it at any time; partners edit it while the batch or order is still in progress. | Must | Stated |
| CF-11 | Two fields that can show in the same table may not share a Chinese or English name: a field for all warehouses is unique among all fields; a warehouse field is unique among fields for all warehouses and that warehouse. | Must | Proposed |
| CF-12 | Admins may edit custom values in any order state, including completed and cancelled orders (custom values are not covered by record locks, LCK-03). Partners edit editable fields on draft orders only. | Must | Proposed |

### 2.6 Receiving (RCV)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| RCV-01 | Partners create receipts themselves; this is the main path because daily returns are not announced. | Must | Stated |
| RCV-02 | Receipt fields: type (`Return` / `Transfer` / `New stock`), items and quantities, condition, notes, and **multiple returns** (INV-08). Optional: source channel, carrier, tracking number, order/RMA reference. | Must | Stated |
| RCV-03 | v1: all receipt data is entered manually, helped by product search and recently used products. Barcode scanning is deferred (`TODO.md`). | Must | Stated |
| RCV-04 | AI recognition on the spot: the partner gives the AI a photo; the AI proposes the receipt via MCP; the partner confirms before it is saved. Optional; no drafts are kept. | Should | Stated |
| RCV-05 | Admins may create an inbound notice for an expected shipment (typically a transfer). The partner confirms on arrival and reports discrepancies. | Should | Agreed |
| RCV-06 | All received items, including transfers, start as `Pending` and must be processed before becoming `Available`. | Must | Stated |

### 2.7 Inventory (INV)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| INV-01 | Stock is tracked as stock lines: product code, warehouse, quantity, physical status, **settled** (yes/no), **multiple returns** (yes/no), notes and source receipt. The inventory page totals the lines per product (INV-09); a product's stock lines, with their status, open from its row, and boxed lines link to their outbound order. Serial numbers are not tracked. | Must | Stated (2026-12-08) |
| INV-02 | Operations work on single units or batches. A partial operation splits the line (e.g. process 3 of 10). | Must | Agreed |
| INV-03 | Physical status: `Pending` -> `Available` -> `Boxed` -> `Shipped`; plus `Disposed` for damaged units (INV-10). There is no `On hold` status (removed 2026-12-17). Boxing freezes units: boxed units are not available. (`Boxed` was called `Allocated`.) | Must | Agreed |
| INV-04 | Settled yes/no is a marker tracked independently of physical status: setting it never changes the status, and status changes never change it. Admins set it on a stock line. Stock lines linked to a task (TSK-07) become settled when the task is approved (decided 2026-12-16, replacing settlement through processing records). | Must | Stated |
| INV-05 | Partners can submit a stock count; differences from system quantities are flagged to admins. | Should | Stated |
| INV-06 | Quantities: **on hand** = `Pending` + `Available` + `Boxed` (physically in the house); **available** = `Available` only. `Boxed` items are on hand but no longer usable stock. `Shipped` and `Disposed` are not on hand. | Must | Stated (need) / Proposed (definition) |
| INV-07 | Stock counts are compared with on-hand quantities. | Must | Proposed |
| INV-08 | **Multiple returns** marks goods that have been returned more than once. The partner sets it when receiving, because only partners handle the goods; the partner and admins can correct it later on the stock line. The partner and admins edit a stock line's notes; only admins set settled. | Must | Stated (2026-12-08) |
| INV-09 | **Inventory page** (decided 2026-12-11). The page has a single table with one row per product of one warehouse: code, on hand, pending, available and boxed (INV-06). Boxed is a status of the units, so boxed units count in the product's row; shipped and disposed units are not in stock and do not show. The last row totals the products and quantities. Each row expands in place (a down-arrow icon; changed 2026-12-16 from a dialog) to show the product's in-stock lines (quantity, status, settled, multiple returns, notes, received date); editing a line's notes and flags opens one dialog (INV-08). Four separate selectors above the table filter it: **warehouse**, **category** (all categories or one product category, CAT-01; added 2026-12-16), **product** (all products or one code of the selected category) and **status** (in stock by default; or pending, available or boxed, showing the products with units in that status; or **disposed** (added 2026-12-17), showing the products with disposed units, a disposed column and their disposed lines). The warehouse selector also offers **All warehouses** when the user has more than one (added 2026-12-15): each product row then adds up its units across those warehouses, and its stock lines name their warehouse. The warehouse is preselected from the partner's **default warehouse**, which only partners set; the control moves to the **Overview** page (removed from **Settings → My account** on 2026-12-14, see docs/TODO.md); an admin acting as the partner gets the same preselection, and admins have no default of their own. Without a usable default, a user with one warehouse sees that one and a user with several sees all warehouses. The selections are kept in the address. Receiving and processing default to the selected warehouse. | Must | Stated 2026-12-11; one row per product 2026-12-11; default set in account settings 2026-12-14 |
| INV-10 | **Disposing and editing unit by unit** (decided 2026-12-17). The stock line dialog edits a pending or available line **as a batch** (all its units at once) or **unit by unit** (the line expands into one row per unit). As a batch, the partner or an admin can also dispose of the whole line. Unit by unit, each unit can be disposed and can get its own multiple-returns flag and notes; saving splits the units that differ from the line into new lines, one per distinct combination, and the other units stay on the line. Pending and available lines follow the same rules. Disposed units leave stock (INV-06) but stay visible under the **disposed** status filter (INV-09); there a disposed line can be restored to available, as a batch or unit by unit (added 2026-12-17). Boxed lines cannot be disposed or edited unit by unit. Every split and disposal is in the audit log. | Must | Stated (2026-12-17) |

### 2.8 Processing (PRC)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| PRC-01 | A processing record covers one stock line (or part of one) and lists the steps done: inspect device condition, replace accessories, replace labels, package. | Must | Stated |
| PRC-02 | The partner marks processing done; no admin approval. Items become `Available`. | Must | Stated |
| PRC-03 | Each processing step can link to its SOP. | Should | Stated |
| PRC-04 | Replaced on 2026-12-16 by TSK-07: stock is linked to a task directly, and processing records are not linked to tasks. | — | Replaced |
| PRC-05 | Processing takes a **disposed** quantity besides the processed quantity. Disposed units are damaged: they leave `Pending` as `Disposed` and never become `Available`. A processing record may dispose of every unit and make none available. | Must | Stated (2026-12-08) |

Recording accessories consumed during processing: deferred (`TODO.md`).

### 2.9 Outbound orders (OUT)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| OUT-01 | Partners create outbound orders as shipping plans, usually after an admin task or a verbal agreement. Admins and the super admin create and edit plans only while acting as the partner (OUT-07). | Must | Stated; acting rule confirmed 2026-12-11 |
| OUT-02 | An outbound order can be generated from a task: it is prefilled and linked to that task. | Must | Stated |
| OUT-03 | An order has a destination (the commercial warehouse or other address it ships to; optional, because imported shipments may not know it) and a list of one or more boxes; each box lists products and quantities taken from `Available` stock. Box contents differ from box to box; each box is filled independently. The order's item totals are the sum of its boxes. | Must | Stated (2026-12-08) |
| OUT-04 | **Shipping plan.** A plan has a title, destination, tracking number, notes and its boxes. Saving a plan, adding a box or editing a box reserves the box contents at once: available stock lines of the code are taken oldest first and become `Boxed`, splitting a line when only part of it is needed. Each box keeps the exact stock lines it took, so receipt, settled and multiple-returns information stays with the box. Editing a box changes only the difference. A partly filled plan also reserves what it contains. There are no drafts. The plan shows how many boxes are in shipment batches, for example "2/5 boxes assigned". | Must | Stated 2026-12-11; done |
| OUT-05 | Optional, recorded by the partner per order or per box: ship date, carrier, tracking number. | Should | Proposed |
| OUT-06 | Each box has an optional size in cm, weight in kg and label. The size is entered as three numbers (length, width and height) and stored as `45×40×31`; it is either empty or all three are positive numbers up to 500 (changed 2026-12-18). The label is an image or PDF uploaded for that box from the order detail after the order is saved; uploading again replaces it and deletes the previous file. The order detail keeps the item totals and lists boxes in packing order. On plan and shipment tables, the pencil beside Box no. opens selection for that table only. Hide selection checkboxes and selection-dependent actions by default. Leaving selection clears all checks. Boxes show as cards by default (added 2026-12-18); a switch beside the box section title changes to the table and is remembered in the browser (see `ui.md`, Box cards). Each row shows the box number, products and their quantities, total units in that box, size, weight and label. The last row totals boxes, units, volume and recorded weights. The volume adds up the box sizes (length × width × height in cm) and shows in m³ (added 2026-12-14). Partial totals name how many boxes they cover when some sizes or weights are missing or a size cannot be read. Preview opens the label in a dialog with a download link. Users with FILE-04 permission can remove it with a × button labeled Delete label. Confirming deletion clears the label from the box and its shipment batches. Labels stored as a filename before 2026-12-11 show as text. The order detail has no details, status, attachments or custom fields card (decided 2026-12-11); its state and the order actions show in the page header; the destination, tracking number and notes are shown in the edit forms; custom values are edited in the order list (CF-10). | Must | Stated (2026-12-09); label upload stated 2026-12-11 |
| OUT-07 | Creating and editing plans, arranging shipment batches, returning processing boxes and releasing boxes are partner operations. Admins and the super admin do them only while acting as the partner (PTN-03); the audit log records both users. Completing a box, completing a batch and returning a completed box are admin operations done in the admin's own name, also for orders the admin handled while acting. Admins edit completed older orders (LCK-03) and custom values (CF-12). | Must | Stated 2026-12-11 (replaces the direct admin orders of 2026-12-10) |
| OUT-08 | **Shipment batches.** From a plan, the user selects boxes that are not in an active batch and creates a shipment batch with a name and optional date. Each box in a batch is `Processing` until it is completed or returned. Completing a box ships its stock (deducted from on hand). Returning a processing box puts it back in the plan, still boxed, to be shipped later. An admin can return a completed box after confirming that the goods are still in the warehouse; its stock becomes boxed again. A batch is `Processing` while any box is processing and becomes `Completed` automatically when every box is completed or returned; it then shows the completed and returned counts, including "0 completed, N returned". A returned box keeps its line in the old batch. A batch records when it was created and has an optional **inbound number** (CF-10). An admin can complete selected processing boxes. Select one, several or all eligible boxes for completion, return or restoration. Confirm the selection and its unit count. An admin or the warehouse partner may restore a returned box to its original batch if it is still boxed in this plan, unassigned and unchanged in contents, size and weight. Restore changes the box to Processing, reopening a completed batch when needed, without changing stock. Reject invalid or stale selections in full. Commit the change, any stock movements and one audit entry together. Repeated or stale actions do not change stock again. | Must | Stated 2026-12-11; done |
| OUT-09 | **Release a box.** A plan box that is not in an active batch can be released after a second confirmation. Releasing unpacks the box: its stock lines become `Available` and the box leaves the plan. | Must | Stated 2026-12-11; done |
| OUT-10 | Orders created before shipping plans keep their lifecycle: `Draft` -> `Submitted` (items become `Boxed`) -> `Completed` when an admin confirms (items become `Shipped`); recalling or cancelling releases boxed items back to `Available`. They are not converted into plans and their stock is not recounted. There is no Drafts page; plans are edited directly under **Outbound** (menu name changed from Outbound orders on 2026-12-15). The list has three sections (decided 2026-12-15): **Plan** lists shipping plans and older draft orders; **Process** lists every shipment batch that is still processing and older submitted orders; **History** lists completed batches and older completed or cancelled orders. A batch moves from Process to History by itself when it completes (OUT-08). Opening a plan shows only unassigned boxes. Opening a batch shows that batch alone. Product and box totals cover unassigned boxes in Plan, processing boxes in Process and shipped boxes in History. Keep earlier actions in the batch as separate, collapsed records outside the totals. | Must | Stated 2026-12-11 (Drafts page of 2026-12-10 withdrawn) |

### 2.10 Tasks (TSK)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| TSK-01 | Admins create tasks and assign each to exactly one partner. | Must | Stated |
| TSK-02 | Fields: title, description, category label (`Paid task` / `Small task`), due date, reference document links. | Must | Stated |
| TSK-03 | Reward: none, fixed amount, or per piece (unit price × confirmed quantity), with a currency. The task's reward is the source of truth for pay; there are no separate rate tables. | Must | Stated |
| TSK-04 | Lifecycle: `Assigned` -> `In progress` -> `Submitted` -> `Approved` / `Rejected` (back to `In progress`); `Cancelled` at any point before approval. | Must | Proposed |
| TSK-05 | Partners submit notes and completed quantity for per-piece tasks. Results support optional evidence files and external reference links. | Must | Proposed |
| TSK-06 | Approved tasks with a reward become unsettled settlement lines. | Must | Proposed |
| TSK-07 | **Linked stock** (decided 2026-12-16). A task lists the stock lines it covers. The admin can link stock when creating the task, and the admin or the assigned partner can link or unlink stock until the task is approved or cancelled. Any unsettled stock line of the task's warehouse can be linked, whatever its status, unless another open task already links it. Linking part of a line splits the line and links that part; a line that belongs to an outbound order can only be linked whole. Linking changes nothing else about the stock: status and quantities stay as they are. Approving the task marks the linked lines settled; cancelling or rejecting it leaves them unchanged. Every link and unlink is written to the audit log with the product and quantity. A link stays on its line: when a later operation (processing, boxing) splits a linked line, the part split off is not linked. | Must | Stated (2026-12-16) |

### 2.11 Requests (REQ)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| REQ-01 | Reimbursement: partner submits an expense with description, amount, currency, date, an optional task link and at most one evidence image. Further evidence means a separate reimbursement. | Must | Stated; one image 2026-12-11 |
| REQ-02 | Work claim: partner requests payment for work done without a task, with description, proposed amount and optional evidence files. | Must | Stated |
| REQ-03 | Lifecycle: `Submitted` -> `Approved` (admin may adjust the amount) / `Rejected` (with reason); partner may withdraw before review. | Must | Proposed |
| REQ-04 | Approved requests become unsettled settlement lines. | Must | Proposed |

### 2.12 Settlement (STL)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| STL-01 | Settlement lines come from approved task rewards, approved requests and manual adjustments. | Must | Stated |
| STL-02 | Currencies: CNY (default), USD, CAD and crypto (e.g. USDT). Every amount is stored with its currency. Record only; no payment integration. | Must | Stated |
| STL-03 | Settlement is on demand, with no fixed period: an admin selects a partner's unsettled lines, issues a statement and later marks it paid (method and reference). | Must | Stated |
| STL-04 | Statement totals are shown per currency and in the reporting currency (default CNY) using admin-maintained exchange rates. | Should | Proposed |

### 2.13 Messages and notifications (MSG)

Design: business events -> notification rules (who receives what) -> one message
per recipient in their inbox.

| ID | Requirement | Priority | Source |
|---|---|---|---|
| MSG-01 | Each message has: recipient, level (`Info` / `Action required`), title and body in the recipient's language, link to the related record, read state, time. | Must | Proposed |
| MSG-02 | Notifications follow the event table below. | Must | Stated / Proposed |
| MSG-03 | `Action required` messages stay highlighted until the action is done (e.g. the task is submitted, the request is reviewed). | Should | Proposed |
| MSG-04 | Several events of the same type on the same record within 5 minutes are merged into one message. | Should | Proposed |
| MSG-05 | Admins can message one partner or broadcast; partners can message admins. | Should | Agreed |
| MSG-06 | Unread count; mark one or all as read. | Must | Agreed |
| MSG-07 | MCP tools to list unread messages and mark them read, so a scheduled Codex automation can pull and summarize the inbox. | Must | Stated |
| MSG-08 | Users can mute `Info` categories; `Action required` cannot be muted. | Could | Proposed |

| Event | Recipients | Level |
|---|---|---|
| Task assigned | Assigned partner | Action required |
| Task cancelled / approved / rejected | Assigned partner | Info / Info / Action required |
| Task submitted | All admins | Action required |
| Request submitted | All admins | Action required |
| Request approved / rejected | Partner | Info |
| Outbound order submitted | All admins | Action required |
| Outbound order completed / cancelled | Partner | Info |
| Inbound notice created | Partner | Action required |
| Stock count difference | All admins | Action required |
| Custom field created / changed / deleted by a partner | All admins | Info |
| Partner's field globalized or locked by an admin | That partner | Info |
| Statement issued / marked paid | Partner | Info |
| Direct message / broadcast | Chosen recipients | Info |

### 2.14 AI access (AI)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| AI-01 | v1 supported AI client: Codex. | Must | Stated |
| AI-02 | Remote MCP server (Streamable HTTP + OAuth) with task-oriented tools that share the same business logic as the web UI. | Must | Agreed |
| AI-03 | Financial or destructive actions via AI require explicit confirmation. | Must | Agreed |
| AI-04 | AI-originated changes are marked in the audit log (channel `mcp`). | Must | Agreed |
| AI-06 | AI is optional. Every partner workflow is fully usable in the PWA without Codex. | Must | Stated |

### 2.15 Web UI (UI)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| UI-01 | Responsive web UI. For partners without Codex the PWA is the main channel and must cover all partner workflows. | Must | Stated |
| UI-02 | Installable web app (PWA): can be added to the iOS home screen and launched full screen. | Must | Agreed |
| UI-03 | Select attachments with the system file picker. Barcode scanning is deferred. | Must | Stated |
| UI-04 | English and Simplified Chinese; each user chooses a language. | Must | Stated |
| UI-05 | Visual style: rounded, clean, consumer-app feel. Details in `../02-design/ui.md`. | Must | Stated |
| UI-06 | Light and dark themes. Each user chooses `System` (default), `Light` or `Dark`; the choice is saved per user. | Must | Stated |
| UI-07 | The Overview page shows a map and warehouse cards. Until 2026-12-17 it showed a KPI strip (on hand, available, pending, boxed, open outbound orders, pending requests); the cards replace it. Admins see every home warehouse, partners their own. Beside the figures a map of North America (Mapbox, ADR-0009) marks each visible home warehouse with its partner's avatar at the exact street address, and each completed outbound order with a destination draws a line from its home warehouse to that destination (the commercial warehouse). Commercial warehouses have no marker. Clicking an avatar opens a panel fixed at the top left of the map, with a close button, listing that warehouse's available stock per product (clicking a product opens the Inventory page filtered to that warehouse, product and Available; added 2026-12-16) and its past shipments (completed orders and completed shipment batches, newest first); clicking a shipment draws its driving route to the destination and the panel shows its units, boxes, shipping date and the route distance and drive time (2026-12-15). Right of the map is a scrolling column of **warehouse cards** (2026-12-17), one per visible home warehouse: the partner's avatar and name, the city, on-hand units with the available count, a bar split into pending, available and boxed, the pending, boxed and pending-review counts, and the open outbound orders. Clicking a card centres the map on that warehouse and opens its panel, as clicking its avatar does. Each figure on a card is a link (2026-12-17): the on-hand, pending and boxed counts open the Inventory page filtered to that warehouse (and to Pending or Boxed), the pending-review count opens the Requests page, and the open orders open the Outbound page filtered to that warehouse; clicking elsewhere on the card opens the map panel. Admins can limit the cards and the map to one partner with a user menu above the cards (2026-12-15). | Must | Default 2026-12-10; map added 2026-12-14 |
| UI-08 | Provide an admin-only, read-only System Flow Overview entry in the admin navigation. The prototype shows sample business states, screen flows and walkthrough coverage. Further work on the visual overview is paused (see `../TODO.md`). | Must | Stated |

### 2.15a Online-first with offline fallback (OFF)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| OFF-01 | The app is online first: every save goes to the server immediately. | Must | Stated |
| OFF-02 | If a save fails because there is no connection, it is kept on the device in an outbox and the form is not lost. | Must | Stated |
| OFF-03 | Unsynced items are shown in a persistent banner with a count, and the user is reminded repeatedly (on reconnect, on app open, and periodically) until they are synced. | Must | Stated |
| OFF-04 | A "Sync now" button retries all unsynced items on demand; the app also retries automatically when the connection returns. | Must | Stated |
| OFF-05 | When an item syncs, the server re-validates it against current data. If it is no longer valid (e.g. stock already boxed elsewhere), it is not applied and is shown to the user as "needs attention" with the reason. | Must | Proposed |
| OFF-06 | Each queued item carries a unique ID so a retry never creates duplicates. | Must | Proposed |
| OFF-07 | Reading data offline shows the last loaded data, clearly marked with its time. | Should | Proposed |

### 2.15b Files (FILE)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| FILE-01 | Attach files to tasks and requests, and box labels to outbound orders (OUT-06). Categories are label (shipping labels and packing lists) and evidence (receipts and result photos). | Must | Agreed |
| FILE-02 | Files have no expiry date (changed 2026-12-17). Admins set one storage cap for stored attachments on Files · Backup: 500 MB, 1 GB (default), 2 GB, 5 GB or no limit. When an upload brings the total over the cap, the oldest uploads are cleared first, never the new upload, until the total fits. | Must | Agreed 2026-12-17 |
| FILE-03 | A user who can edit the record can upload. Super admins and admins can see and download any attachment. Partners can see and download outbound files for their own warehouse, task files for tasks assigned to them, and request files for requests they submitted. | Must | Agreed |
| FILE-04 | Partners can delete their own uploads on records that are not finalized. Admins can delete any file. | Must | Agreed |
| FILE-05 | Images and PDFs only. Compress images on the phone to JPEG with a maximum dimension of 2000 px. Cap uploads at 10 MB per file and 10 stored files per record; box labels are limited to one per box instead. | Must | Agreed |
| FILE-06 | Uploads require a connection and stay out of the offline outbox. Save the record independently so a failed attachment can be added later. | Must | Agreed |
| FILE-07 | A cleared file keeps its metadata in state `cleared` and shows **File cleared**. Audit uploads, deletions and clearing (a system entry with the reason). Lowering the cap first shows how many files and megabytes would be cleared and needs confirmation; it then clears at once. | Must | Agreed 2026-12-17 |
| FILE-08 | The Files page has two tabs (2026-12-17). **Documents** shows usage and filters by category, state and linked record; a filter applies as soon as it changes. Admins can select files for bulk deletion. **Backup** holds the two storage caps, the backup frequency and the backup list (BKP-04, BKP-05). Record details show permitted delete controls. | Must | Agreed 2026-12-17 |
| FILE-09 | Keep attachments under `.file/attachments/` by data set on the server's own disk, locally and on the deployed machine (self-hosted, ADR-0001, 2026-12-17). The ERP enforces FILE-03 and FILE-04 for every request. | Must | Agreed 2026-12-17 |

### 2.16 Backup (BKP)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| BKP-01 | Withdrawn (2026-12-17): was seven days of D1 Time Travel history. Hosting is self-hosted Node + SQLite (ADR-0001), so database history comes from the snapshots in BKP-02. | Must | Agreed; withdrawn 2026-12-17 |
| BKP-02 | Local database backups are SQLite snapshots under `.file/db_cp/`, per data set. A storage cap replaces the fixed count of 30 (2026-12-17): 100 MB, 500 MB (default), 1 GB or no limit. After each backup the oldest are deleted until the rest fit; the newest is always kept. Lowering the cap asks for confirmation like FILE-07. | Must | Agreed 2026-12-17 |
| BKP-03 | The deployed server keeps the same local snapshots (BKP-02, BKP-04). Rehearse restoring a snapshot and the attachment folder on a spare copy before go-live. Off-site copies are deferred (`docs/TODO.md`). | Must | Agreed; changed 2026-12-17 (was D1 Time Travel) |
| BKP-04 | Admins choose how often the database is backed up, per data set: **on change** (once 10 minutes pass with no further change), **daily** (03:00 server time) or **weekly** (Sunday 03:00). Daily and weekly skip a run when nothing changed since the last backup. A change is any audited change except acting as a partner and backup actions. Admins can also back up at once. | Must | Agreed 2026-12-17 |
| BKP-05 | Every signed-in user sees the backup list on Files · Backup (partners see only that tab). Super admins and admins download the full snapshot as `.sqlite`, password hashes included. A partner downloads a JSON file with their own part of that snapshot: their account without password or sign-in fields, their warehouses with the receipts, processing, stock lines and settlements there, their outbound orders, tasks and requests with the custom field values and file metadata they may see, the catalog, the custom fields they may see, and the audit entries about those rows. An admin acting as a partner gets the partner's file. Manual backups, downloads and cap deletions are audited. | Must | Agreed 2026-12-17 |
| BKP-06 | Withdrawn (2026-12-17): was Cron-triggered exports to R2 on Cloudflare. The deployed server runs the same scheduler, so BKP-04 applies unchanged (ADR-0005). | Should | Proposed 2026-12-17; withdrawn 2026-12-17 |

Database exports include file metadata. Uploaded objects are outside backup scope. See ADR-0005.

### 2.17 Development tools (DEV)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| DEV-01 | **Floating debug control** (decided 2026-12-17; first on the sign-in page, moved to a floating button the same day). Only when the server runs with `DEBUG_PANEL=1`; otherwise neither the control nor its API exists. The same collapsible button sits on every page, before and after sign-in, so data can be saved without signing out. Its panel shows the data set in use and switches the running server between **test data** (`.data-test`, seeded from `docs/03-data/test`) and **real data** (`.data`, seeded from `docs/03-data/real`) without a restart. Each data set has its own sign-ins, so switching or resetting while signed in returns to the sign-in page. The choice lasts until the server restarts, which goes back to `DATA_DIR`. | Should | Stated 2026-12-17 |
| DEV-02 | **Reset** reruns `npm run seed -- --reset` for the data set in use: its database is deleted, recreated by the migrations and filled from its seed folder, then the server reopens it. Reset needs the directory name typed as a second confirmation. Both data sets can be reset (changed 2026-12-17: while everything is still test data, real data is not protected here). Other requests get "Data is being reset" while it runs. | Should | Stated 2026-12-17 |
| DEV-03 | **Seed folders hold one JSON file per table** (changed 2026-12-17; replaces the business-level files `accounts.json`, `products.json`, `inventory.json` and `records.json`, which were replayed through the API). Each file is named after its table (`users.json`, `warehouses.json`, `stock_lines.json`, …) and holds an array of rows with the stored column values. Sign-in sessions, pending email codes and links, and the migration log are never saved. The seed loads every table file it finds; columns the table no longer has are skipped and new columns take their defaults. **Save current data** on the debug panel rewrites every table file of the data set in use from its database, so the next reset restores that state. Same limits as Reset: `DEBUG_PANEL=1`, either data set. | Should | Stated 2026-12-17 |

## 3. Non-functional requirements

| ID | Requirement | Source |
|---|---|---|
| NFR-01 | Usable from North America and from mainland China through a VPN (users in China use one). The app serves its own fonts and icons so the PWA works offline. | Stated |
| NFR-02 | Running cost target: $0/month; no extra services are bought. Self-hosted on the owner's idle machine; a Cloudflare Worker on `workers.dev` forwards to a Cloudflare Tunnel, so the address is fixed without a domain (ADR-0001, 2026-12-17). A domain name is optional. | Stated; changed 2026-12-17 |
| NFR-03 | Supports up to ~50 users. | Stated |
| NFR-04 | Timestamps stored in UTC and shown in the user's timezone. | Proposed |
| NFR-05 | HTTPS everywhere; partners have least-privilege access. | Proposed |
