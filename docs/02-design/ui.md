# UI Design

> Status: Draft v0.2 — prototype covers every module's basic interactions; visual direction pending owner review
>
> Clickable prototype: `../../prototypes/ui-v01/index.html` (open in a browser;
> static, fake data, not production code).
>
> Interaction states and flows (generated): `interaction-map.md`

## 1. Principles

1. **Phone first for partners, desktop first for admins.** Partners often hold
   a box in one hand: large tap targets (≥ 44 px), main actions within thumb
   reach, few fields per screen.
2. **Two numbers everywhere**: `On hand` and `Available` (PRD INV-06), e.g.
   "On hand 12 · Available 8".
3. **Calm by default**: destructive actions ask for a reason, and finalized
   records are record-locked (PRD LCK-03).
4. **Never lose input**: online first, outbox fallback (PRD OFF).
5. **Same words as the glossary** in both languages.

## 2. Visual style

Owner preference: rounded, clean, consumer-app feel; avoid the dense look of
typical Chinese enterprise software.

| Token | Value (draft) |
|---|---|
| Corner radius | 32 / 24 / 18 / 14 / 10 px scale (`--r-2xl` … `--r-sm`); cards 18–24 px, buttons and inputs 12 px, full pills for chips |
| Spacing | 4 px grid; generous whitespace (16–24 px card padding) |
| Typography | System font stack only (no web fonts, for China access): `-apple-system`, `SF Pro`, `Segoe UI`, `PingFang SC`, `Microsoft YaHei`, sans-serif; 15 px base |
| Accent | Indigo `#5b5bd6` (prototype choice; final pick in design review) |
| Background / surface | Light: `#f3f3f6` / `#ffffff`; Dark: `#09090c` / `#16161b` |
| Elevation | Soft layered shadows in light theme; 1 px hairline borders in dark theme |
| Icons | Simple line icons (inline SVG), bundled locally |
| Motion | Short ease-out transitions (150–300 ms) for sheets, drawers and toasts |

Status colors (same in both themes, adjusted for contrast):

| Status | Color |
|---|---|
| `Pending` | Amber `#c2650a` |
| `Available` | Green `#18834a` |
| `Boxed` | Blue `#2b63d9` |
| `On hold` | Red `#d33a3a` |
| `Shipped` / `Disposed` | Gray `#6c707c` |
| Editing (unlocked) frame | Amber `#f59e0b` |

The source of these values is the `:root` / `[data-theme]` block of
`prototypes/ui-v01/css/app.css`.

### Themes

- `System` (default), `Light`, `Dark`; saved per user (PRD UI-06).
- All colors are defined as theme tokens; no hard-coded colors in components.

## 3. Partner app (phone, PWA)

### Navigation

Bottom bar: **Home · Inventory · [＋] · Tasks · Me**. The center ＋ opens an
action sheet: **Receive · Process · Ship (outbound order) · Stock count**.

### Screens

| Screen | Content |
|---|---|
| Home | Sync banner (if any), `Action required` items first (tasks, inbound notices), stock summary (on hand / available / pending / boxed), recent activity. |
| Inventory | Search, status filter chips, list of stock lines grouped by product with on-hand and available counts. |
| Receive | Type (Return / Transfer / New stock) → add products (search + recently used) with − / + steppers → condition → optional details (collapsed) → save. |
| Process | Multi-select `Pending` lines (or part of a line) → tick steps (inspect, replace accessories, replace labels, package) → optional task link → mark done. |
| Outbound order | Destination → add boxes one by one; each box: products + quantities, optional size/weight; live "available left" per product → submit. Can be started from a task. |
| Stock count | Product list with expected on-hand counts; enter actual counts; differences highlighted before submitting. |
| Tasks | Assigned tasks by state; task detail with external reference links and attachments; submit result. |
| Me | Unsettled amount per currency, requests (reimbursement / work claim), messages, language, theme, devices/sessions, log out. |

### Manual entry helpers (v1 has no scanning)

- Product search by code.
- "Recently used" product chips at the top of the picker.
- Steppers with long-press for fast increments, plus direct number input.
- Box editor: boxes vary, so each box is filled independently; a "copy
  previous box" shortcut is offered but not emphasized.
- The box editor accepts a label filename for each box. Order details show
  item totals followed by a packing table. Each numbered row lists the
  products, quantity, size (cm), weight (kg) and label for that box. The
  footer gives the box count, unit count and weight. When only some boxes
  have weights, it identifies how many contributed to the sum. Missing
  values display as a dash. The label filename becomes a download link
  when a matching attachment is available on that order.

## 4. Record lock (PRD LCK)

- Screens are editable directly; there is no device-level view mode.
- Finalized records (paid statements, approved requests, completed outbound
  orders) show a "locked" note. Only an admin can unlock one, with a reason
  that goes to the audit log; it relocks after the edit.

## 5. Online first, offline fallback (PRD OFF)

| State | What the user sees |
|---|---|
| Online, all synced | Nothing extra. |
| Save failed (no connection) | Toast "Saved on this device — will sync when online"; banner "2 not synced · Sync now". |
| Still unsynced | Banner stays; reminder toast on reconnect, on app open, and every few minutes while items wait. |
| Synced | Toast "All synced"; banner disappears. |
| Rejected on sync | Item moves to "Needs attention" with the reason; user can edit and retry or discard. |

## 6. Admin app (desktop first)

### Navigation

Left sidebar: **Overview · Warehouses · Inventory · Inbound · Outbound ·
Tasks · Requests · Settlement · Messages · System Flow Overview · Settings**.
The System Flow Overview opens as a separate read-only view from the admin
sidebar. **Accounts** is one sidebar entry under Administration with two
tabs. The **Accounts** tab (`#people`) holds account management: accounts,
roles, passwords and warehouses. The **Act as a partner** tab
(`#people/acting`) lists active partners with a warehouse and their **Act
as** action (PTN-03). It is shown only to roles with the `actAs`
capability. The old `#acting` address opens this tab.

On **Accounts**, each row is read only: alias, username, role, home warehouses
(name and address) and status. A single pencil icon at the
end of the row opens the account dialog, which holds every operation for that
account: edit the alias, edit or add home warehouses, reset the password and
deactivate or activate. **Add account** for a partner starts with one home
warehouse block and **Add another
home warehouse** adds more; each extra block can be removed.

Addresses use one shared **address component** (PTN-05): street address and
unit on the first row; city, province or state, and postal or ZIP code on the
second. Each home warehouse block shows it once.

While acting as a partner, the app renders exactly the partner's
view (partner navigation and controls, admin screens hidden) under a banner
"Acting as <partner> · Return to my account". The account menu still shows
the signed-in admin, and preferences, password and sessions stay the
admin's own. Returning to the admin's account opens the **Act as a partner**
tab of **Accounts**.

### Settings

The bottom of the sidebar shows only the signed-in user's avatar, alias and
role. Clicking it opens an account menu above it with the alias and username,
theme and language switches, **My account**, **Settings** and **Sign out**.
Changing theme or language keeps the menu open; clicking outside, pressing
Escape or following a link closes it. The Settings page holds:

- **General**: theme (system / light / dark) and language (中文 / EN) as
  segmented controls.
- **My account**: profile, change password, sessions and sign out.

Theme and language are saved per user on the server and cached in the
browser, so they apply before first paint and follow the user across devices.
The sign-in page shows the same two controls in its top right corner.
On a phone the sidebar becomes a slide-in menu and the account block stays at
its bottom.

### Inventory

The inventory page shows quantities per warehouse and code (on hand, pending,
boxed, available), then the **stock lines** table: code, quantity, available
(yes/no), boxed (yes/no, with a link to the outbound order), settled (yes/no),
multiple returns (yes/no), notes and received date. A single filter toolbar
above both tables narrows them as soon as a value changes, without reloading
the page:

- **Search** matches a stock line's code or notes.
- **Filter** opens a small popover menu (same look as the account menu).
  **Product** and **Warehouse** (admins only) open a second level listing
  the codes or warehouses, with a back button; picking a value applies it and
  closes the menu. **Available**, **Boxed**, **Settled** and **Multiple
  returns** are checkboxes on the first level: ticked shows only lines where
  the flag is set, unticked does not filter; the menu stays open so several
  can be ticked. Field names never start with "是否" in Chinese (可用, 已装箱,
  已结算, 多次退货), here and in the stock lines table. The button shows how
  many fields are set.
- **Scope** is a segmented control on the right: **In stock** (not shipped,
  default) / **Shipped** / **All**.
- Each applied field shows as a chip under the toolbar (e.g. `Code: N5`).
  Clicking the chip reopens that field's values; its × removes it.
  **Clear filters** after the chips resets everything, including search and
  scope.

Code and warehouse apply to both tables; the other fields, scope and search
apply to the stock lines. The stock lines heading shows how many lines and
units match. Filters are kept in the address (e.g.
`#inventory/code=N5&boxed=yes`), so they survive a reload or a save and can be
shared. A warehouse card on the overview opens the inventory filtered to that
warehouse. Each line has an edit
dialog for notes and multiple returns; only admins see the settled checkbox
(INV-08). Processing picks one pending stock line and a quantity; a partial
quantity splits the line (INV-02).

### Overview (to be explored with the owner)

Goal: a good-looking graphical overview of every partner's inventory and
to-dos. Concepts:

| Concept | Idea | Strengths | Weaknesses |
|---|---|---|---|
| A. Partner cards | One card per partner: stacked status bar (pending / available / boxed / on hold), on hand, to-do badge, unsettled amount, last activity. | Scannable, works for 5–50 partners, mobile friendly. | Hard to compare many partners at once. |
| B. Heat table | Rows = partners, columns = statuses and to-dos, cells shaded by value. | Dense comparison, sortable, finds outliers fast. | Less visual. |
| C. Map | Partners as dots on a North America map sized by on-hand stock. | Shows geography (US vs Canada, shipping distance). | Needs map data without blocked services; less useful for numbers. |

Common to all concepts: a KPI strip at the top (on hand, available, pending,
boxed, open to-dos, unsettled total in CNY) and a to-do queue on the side
with approve/reject directly in the list.

The prototype implements A and B with a toggle. C is a candidate for later.

Admins never own a warehouse, so there is no self-approval (PTN-04
withdrawn).

### Other admin screens

- **Configurable tables**: choose visible columns (including custom fields),
  filters, saved views.
- **Column lock** (implemented on the outbound order list, CF-10): a bar above
  the table shows the number of custom columns and a lock. Unlocking turns
  custom cells into inputs and shows **Add column** and a delete icon on each
  custom column header. Header notes (admins only) show the warehouse scope
  and visibility. Partners see no bar while CF-03 is paused.
- **Outbound order filter** (admins and partners): the same toolbar as the
  inventory filter, between the column bar and the table. Search matches
  title, destination, tracking number, notes, product codes and custom
  column values. The **Filter** menu has **Status** (draft, submitted,
  completed, cancelled), **Product** (codes in the listed orders) and
  **Warehouse** (admins, or partners with several warehouses) as second-level
  lists. There are no checkboxes and no scope control; status covers it. The
  toolbar shows how many orders match. Filters are kept in the address
  (e.g. `#orders/state=submitted&code=P2`); an address part containing `=`
  is a filter, otherwise it is an order id.
- **Settlement**: pick a partner → tick unsettled lines → issue statement →
  later mark paid.
- **Messages**: inbox plus a read-only card listing the notification rules
  (which event notifies whom).

## 7. Prototype v0.2

### How to open

Double-click `prototypes/ui-v01/index.html`. No server or install is needed. Data
is fake and kept in the browser's local storage; **Reset data** in the top bar
restores the sample data.

Top bar, from left to right:

| Control | Shows |
|---|---|
| Desktop / Mobile (level 1) | The device. Desktop shows the app in a desktop window; Mobile shows it in a phone frame. |
| Admin / Partner (level 2) | The role. With Partner selected, a selector switches between partner households. |
| System Flow Overview | Admin-only entry, shown next to the role switch when Admin is selected. The same read-only view is in the admin sidebar. It shows screen flows, sample business states and walkthrough coverage. |

Other controls: simulate offline, theme (system / light / dark), language
(中文 / EN), coverage percentage.

### Files

| File | Role |
|---|---|
| `js/machines.js` | **Source of truth** for screens, navigations and record lifecycles (states, transitions, actors, lock, reason, requirement ids). |
| `js/store.js` | Fake data and business actions. Every state change goes through a transition defined in `machines.js`; anything else is logged as "not in the map". |
| `js/ui.js` | Shared UI helpers, top bar, theme and language. |
| `js/partner.js` | Partner phone screens. |
| `js/admin.js` | Admin desktop screens and drawers. |
| `js/map.js` | System Flow Overview. |
| `tools/gen-interaction-map.js` | Generates `docs/02-design/interaction-map.md` from `machines.js`. |
| `archive/v0.1-index.html` | Previous single-file prototype. |

### Interaction documentation and visual overview

Use the interaction documentation to review business flow changes before
implementation. Keep the entry screen, actor, allowed transitions, and business
effects current. The optional admin overview visualizes the current model and
walkthrough coverage. Its sample state counts describe the prototype. Visual
iteration is paused (see `../TODO.md`).

- **Coverage** = share of transitions, navigations and screens exercised so
  far. It is a checklist for walkthroughs, not a quality score.
- **Not in the map** lists any action the prototype performed that the map
  does not define. It should stay empty; an entry means either the map or the
  screen is wrong.
- Clicking a node or arrow shows its details; the table under the diagram has
  a link that jumps to the place in the prototype where it happens.
- The diagram opens fitted to the window width; switch to **100%** for large
  diagrams.

When `machines.js` changes, regenerate the Markdown version:

```sh
node prototypes/ui-v01/tools/gen-interaction-map.js
```

Use business transitions to check future API and MCP actions, permissions, and
tests.

## 8. Open UI questions

- Overview concept: A, B, C or a mix? (prototype offers A and B)
- Accent color and overall visual direction (candidate: explore 2–3
  directions with a design tool, see `docs/TODO.md`).

## File Attachments

- Outbound order, task and request details show file names, expiry and permitted delete controls. Expired rows display **File expired**.
- Task attachments are visible to super admins, admins and the assignee. Request attachments are visible to super admins, admins and the submitter.
- **Settings · Files** shows storage usage, retention defaults, filters, bulk deletion, expiry editing and permanent storage.
