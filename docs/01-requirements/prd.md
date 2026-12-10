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
  partner's warehouse they **act as that partner** from the **Act as a
  partner** tab of the **Accounts** page (PTN-03).

| Capability | Admin | Partner |
|---|---|---|
| Manage users (invite, edit alias, deactivate) | Partners (super admin: all) | No |
| Manage product catalog (add, edit) | Yes | Read |
| Custom fields | Global or per-warehouse columns; delete columns; edit values in any order state | Own-warehouse fields (paused until owner review, CF-03) |
| Record receipts | Act as the partner, then select their warehouse | Any owned warehouse |
| Process items (mark done) | Act as the partner, then select their stock line | Any owned warehouse, no approval needed |
| Outbound orders | Review submitted orders (complete, recall, cancel) and edit completed orders (LCK-03); create, edit drafts and submit only while acting as the partner (OUT-07) | Own warehouse |
| Act as a partner | Yes (PTN-03) | No |
| Create and assign tasks | Yes | No |
| Work on and submit tasks | No | Own tasks |
| Submit reimbursements and work claims | No | Yes |
| Approve tasks and requests | Yes | No |
| Settlement statements | Create, mark paid | Own, read only |
| Audit log | All | History of own records |
| Send messages | To anyone / broadcast | To admins |
| System settings and file management | Yes | No |

### 1.1 Record locks (LCK)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| LCK-03 | Settled statements and approved requests have record locks. Admins edit completed outbound orders directly. Saving preserves the completed state, reconciles shipped quantities against available stock and records the changes in the audit log. | Should | Agreed |
| LCK-04 | AI connections are granted either read-only or read-write access when authorized. | Should | Agreed |

LCK-01 and LCK-02 (a per-device read-only view mode with automatic re-lock)
were dropped on 2026-11-28. The view mode was local UI state with no business
state. Accidental changes are limited by required reasons on destructive
actions, record locks (LCK-03), field locks (CF-05) and the audit log.

### 1.2 Audit log (AUD)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| AUD-01 | Business record creation, updates and deletions are written to an append-only audit log: time (UTC), user, channel (`web` / `mcp` / `system`), entity and record, action, changed fields with old and new values, and reason when required. Unlocking a finalized record requires a reason (LCK-03). | Must | Agreed |
| AUD-02 | Nobody can edit or delete audit entries through the UI or MCP. | Must | Agreed |
| AUD-03 | Each record shows its change history. Admins can search the whole log; partners see the history of their own records. | Should | Agreed |
| AUD-05 | Audit entries are kept indefinitely. | Should | Agreed |

### 1.3 Super admin (SUP)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| SUP-01 | The super admin can edit every business record in every state: products, accounts (alias), warehouses, receipts, stock lines, outbound orders, tasks, requests, settlement lines and custom fields. Record states and record locks do not block the super admin; there is no reopen step. Admins keep LCK-03. | Must | Stated |
| SUP-02 | Super admin edits keep invariants (no negative stock; stock effects of an edited record are recalculated atomically) and write audit entries with old and new values. A reason is optional. | Must | Agreed |
| SUP-03 | There is exactly one super admin. It cannot be created, deactivated or demoted in the UI. | Must | Stated |
| SUP-04 | The super admin and admins can switch to a partner's view and act on the partner's behalf; the audit log records both users. | Must | Stated |
| SUP-05 | Rights are defined in one capability table, returned to the browser with the signed-in user. | Must | Proposed |
| SUP-06 | **Import entries.** The super admin, signed in directly or acting as a partner, can mark a new product, receipt, processing record or outbound order as an import of past data and give its original date (or time). The record and the stock lines it creates carry that date and an "Imported" tag; the audit log keeps the real entry time and the `import` mark. Later actions on the record (submit, complete) happen at their real time. | Must | Stated (2026-12-08) |
| SUP-07 | A super admin using their own account can browse SQLite application tables under Administration. The read-only page shows column names and paginated rows from the current database in a data grid with resizable columns and rows. The API restricts access to the same role and excludes authentication secrets. | Must | Stated (2026-12-09) |
| SUP-08 | On the database page, the super admin can edit descriptive columns in place: product code and categories, warehouse address, account alias and active flag, stock line notes, settled and multiple-returns flags, custom order field values and file retention settings. Each edit uses the same API, validation, permission check and audit entry as the business screen. Quantities, states, record details, identifiers, foreign keys, timestamps, the audit log, sessions, roles and file storage stay read-only there. | Must | Agreed (2026-12-09) |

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

Email binding (email one-time code sign-in and self-service recovery), hashed
passwords, passkeys and phone/SMS login: deferred (`TODO.md`).

### 2.2 Partners and warehouses (PTN)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| PTN-01 | Admins manage multiple partners. | Must | Stated |
| PTN-02 | Each partner may operate multiple home warehouses. Each warehouse belongs to one partner. Each receipt, order, task and request names one warehouse; its stock and settlement entries retain that warehouse. Partners see their own warehouses. Admins review outbound orders in their admin role. | Must | Stated |
| PTN-03 | Admins and the super admin do not own a home warehouse. From the **Act as a partner** tab of the **Accounts** page, next to the account list, they can **act as** any active partner: the app shows that partner's view with that partner's rights only (admin-only screens are hidden), a banner names the partner and offers a way back, and every change is audited with the admin as actor and the partner as "on behalf of". Acting ends on return or sign-out. | Must | Stated |
| PTN-04 | Withdrawn (2026-12-08): admins no longer own warehouses, so there is no self-approval. | — | Stated |
| PTN-05 | Each home warehouse records its address in North American format: street address, optional unit, city, province or state, and postal or ZIP code. The country (Canada or United States) follows from the province or state; Canadian postal codes are stored as `A1A 1A1`, US ZIP codes as `12345` or `12345-6789`. The display name is generated as `<partner alias> · <city>` and follows alias changes. Creating a partner account takes one or more home warehouses. Commercial warehouses are not recorded here: each outbound order names its destination (OUT-03). | Must | Stated |

### 2.3 Product catalog (CAT)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| CAT-01 | A product is identified by a unique **code**, usually the model code (e.g. `F5A+`, `P2`, `NT2`), and has an optional category with Chinese and English labels. Product lists, stock lines and product selectors display the category in the active UI language. One code covers many units; stock is counted per code. | Must | Stated (2026-12-08) |
| CAT-02 | Each product records when it was created. An imported product keeps its original creation time (SUP-06). | Must | Stated (2026-12-08) |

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
| CF-09 | Admins delete a custom field. Deleting removes its values on every record, asks for confirmation and writes an audit entry with the number of values removed. | Must | Stated |
| CF-10 | The outbound order list has a column lock. Locked (default) the table is read-only. Unlocked, admins add and delete custom columns and edit custom values in place; a value saves when the cell loses focus. Fixed columns (record, warehouse, status, updated) are never editable in the table. The lock resets when the user leaves the page. | Must | Stated |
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
| INV-01 | Stock is tracked as stock lines: product code, warehouse, quantity, physical status, **settled** (yes/no), **multiple returns** (yes/no), notes and source receipt. Lists show the physical status as two yes/no columns: **available** (can be sold and packed into an outbound order) and **boxed** (packed into a submitted outbound order). Serial numbers are not tracked. | Must | Stated (2026-12-08) |
| INV-02 | Operations work on single units or batches. A partial operation splits the line (e.g. process 3 of 10). | Must | Agreed |
| INV-03 | Physical status: `Pending` -> `Available` -> `Boxed` -> `Shipped`; plus `On hold` and `Disposed`. Boxing freezes units: boxed units are not available. (`Boxed` was called `Allocated`.) | Must | Agreed |
| INV-04 | Settled yes/no, tracked independently of physical status. Admins set it on a stock line. Stock lines linked to a task (via processing) become settled automatically when that task's settlement line is settled. | Must | Stated |
| INV-05 | Partners can submit a stock count; differences from system quantities are flagged to admins. | Should | Stated |
| INV-06 | Quantities: **on hand** = `Pending` + `Available` + `Boxed` + `On hold` (physically in the house); **available** = `Available` only. `Boxed` items are on hand but no longer usable stock. `Shipped` and `Disposed` are not on hand. | Must | Stated (need) / Proposed (definition) |
| INV-07 | Stock counts are compared with on-hand quantities. | Must | Proposed |
| INV-08 | **Multiple returns** marks goods that have been returned more than once. The partner sets it when receiving, because only partners handle the goods; the partner and admins can correct it later on the stock line. The partner and admins edit a stock line's notes; only admins set settled. | Must | Stated (2026-12-08) |

### 2.8 Processing (PRC)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| PRC-01 | A processing record covers one stock line (or part of one) and lists the steps done: inspect device condition, replace accessories, replace labels, package. | Must | Stated |
| PRC-02 | The partner marks processing done; no admin approval. Items become `Available`. | Must | Stated |
| PRC-03 | Each processing step can link to its SOP. | Should | Stated |
| PRC-04 | A processing record is linked to the task it was done for (when there is one). For per-piece tasks, the completed quantity is prefilled from the linked processing records. | Must | Stated |
| PRC-05 | Processing takes a **disposed** quantity besides the processed quantity. Disposed units are damaged: they leave `Pending` as `Disposed` and never become `Available`. A processing record may dispose of every unit and make none available. | Must | Stated (2026-12-08) |

Recording accessories consumed during processing: deferred (`TODO.md`).

### 2.9 Outbound orders (OUT)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| OUT-01 | Partners create outbound orders, usually after an admin task or a verbal agreement. Admins create them only while acting as the partner (OUT-07). | Must | Stated |
| OUT-02 | An outbound order can be generated from a task: it is prefilled and linked to that task. | Must | Stated |
| OUT-03 | An order has a destination (the commercial warehouse or other address it ships to; optional, because imported shipments may not know it) and a list of one or more boxes; each box lists products and quantities taken from `Available` stock. Box contents differ from box to box; each box is filled independently. The order's item totals are the sum of its boxes. | Must | Stated (2026-12-08) |
| OUT-04 | Lifecycle: `Draft` -> `Submitted` (items become `Boxed`) -> `Completed` when an admin confirms (stock deducted, items become `Shipped`); recalling or cancelling releases boxed items back to `Available`. Boxing takes available stock lines of the code oldest first and splits a line when only part of it is needed. | Must | Stated |
| OUT-05 | Optional, recorded by the partner per order or per box: ship date, carrier, tracking number. | Should | Proposed |
| OUT-06 | Each box has an optional size in cm (e.g. `45×40×31`), weight in kg and label filename. The order detail keeps the item totals and lists boxes in packing order. Each row shows the box number, products and their quantities, total units in that box, size, weight and label. The last row totals boxes, units and recorded weights, identifying partial weights when some are missing. A label filename opens the matching downloadable attachment on that order when available. | Must | Stated (2026-12-09) |
| OUT-07 | Admins have no outbound order operations of their own: creating an order, editing a draft, submitting and discarding a draft are partner operations, done by the partner or by an admin acting as the partner (PTN-03). Admins keep reviewing submitted orders (complete, recall, cancel) and editing completed orders (LCK-03) and custom values (CF-12). | Must | Stated |

### 2.10 Tasks (TSK)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| TSK-01 | Admins create tasks and assign each to exactly one partner. | Must | Stated |
| TSK-02 | Fields: title, description, category label (`Paid task` / `Small task`), due date, reference document links. | Must | Stated |
| TSK-03 | Reward: none, fixed amount, or per piece (unit price × confirmed quantity), with a currency. The task's reward is the source of truth for pay; there are no separate rate tables. | Must | Stated |
| TSK-04 | Lifecycle: `Assigned` -> `In progress` -> `Submitted` -> `Approved` / `Rejected` (back to `In progress`); `Cancelled` at any point before approval. | Must | Proposed |
| TSK-05 | Partners submit notes and completed quantity for per-piece tasks. Results support optional evidence files and external reference links. | Must | Proposed |
| TSK-06 | Approved tasks with a reward become unsettled settlement lines. | Must | Proposed |

### 2.11 Requests (REQ)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| REQ-01 | Reimbursement: partner submits an expense with description, amount, currency, date and optional evidence files and task link. | Must | Stated |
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
| UI-07 | Admin home is a graphical overview of all partners' inventory and to-dos (design being explored in `../02-design/ui.md`). | Must | Stated |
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
| FILE-01 | Attach files to outbound orders, tasks and requests. Categories are label (shipping labels and packing lists) and evidence (receipts and result photos). | Must | Agreed |
| FILE-02 | Expiry counts from upload. Labels default to 30 days and evidence to 365 days. Admin changes to defaults apply to new uploads. | Must | Agreed |
| FILE-03 | A user who can edit the record can upload. Super admins and admins can see and download any attachment. Partners can see and download outbound files for their own warehouse, task files for tasks assigned to them, and request files for requests they submitted. | Must | Agreed |
| FILE-04 | Partners can delete their own uploads on records that are not finalized. Admins can delete any file, set a new expiry or make it permanent. | Must | Agreed |
| FILE-05 | Images and PDFs only. Compress images on the phone to JPEG with a maximum dimension of 2000 px. Cap uploads at 10 MB per file and 10 stored files per record. | Must | Agreed |
| FILE-06 | Uploads require a connection and stay out of the offline outbox. Save the record independently so a failed attachment can be added later. | Must | Agreed |
| FILE-07 | An hourly job cleans up at most 10 due files. Keep their metadata and show **File expired**. Audit uploads, deletions and expiry. | Must | Agreed |
| FILE-08 | Settings · Files shows usage and filters by category, state, expiry within seven days and linked record. Admins can select files for bulk deletion, edit expiry and make files permanent. Record details show expiry and permitted delete controls. | Must | Agreed |

### 2.16 Backup (BKP)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| BKP-01 | Retain seven days of database history via D1 Time Travel on the Free plan. | Must | Agreed |
| BKP-02 | Run a daily export on the owner's computer and keep the most recent 30 copies. | Must | Agreed |
| BKP-03 | Verify the daily export and rotation before go-live. Restore tooling and drills are deferred. | Must | Agreed |

Database exports include file metadata. Uploaded objects are outside backup scope. See ADR-0005.

## 3. Non-functional requirements

| ID | Requirement | Source |
|---|---|---|
| NFR-01 | Usable from North America and from mainland China through a VPN (users in China use one). The app serves its own fonts and icons so the PWA works offline. | Stated |
| NFR-02 | Running cost target: $0/month. The app starts on `workers.dev`; a domain name is optional; a cheap VPS is the accepted fallback. | Stated |
| NFR-03 | Supports up to ~50 users. | Stated |
| NFR-04 | Timestamps stored in UTC and shown in the user's timezone. | Proposed |
| NFR-05 | HTTPS everywhere; partners have least-privilege access. | Proposed |
