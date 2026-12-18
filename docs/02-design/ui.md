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
| `Shipped` / `Disposed` | Gray `#6c707c` |

The source of these values is the `:root` / `[data-theme]` block of
`prototypes/ui-v01/css/app.css`.

### Themes

- `System` (default), `Light`, `Dark`; saved per user (PRD UI-06).
- All colors are defined as theme tokens; no hard-coded colors in components.

### Help tips

- A field label can carry an info icon. Hovering or focusing it shows the
  help text next to the icon, above it by default.
- When there is no room above, the tip opens beside the field. It never
  covers the field's own input.

## 3. Partner app (phone, PWA)

### Navigation

Bottom bar: **Home · Inventory · [＋] · Tasks · Me**. The center ＋ opens an
action sheet: **Receive · Process · Ship (outbound order) · Stock count**.

### Screens

| Screen | Content |
|---|---|
| Home | Sync banner (if any), `Action required` items first (tasks, inbound notices), stock summary (on hand / available / pending / boxed), recent activity. |
| Inventory | Warehouse, product and status selectors; one row per product with on-hand, pending, available and boxed counts (INV-09). |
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
- Box size is three number fields in one row (length × width × height,
  cm; added 2026-12-18), so nobody types a separator. Filling one makes
  all three required; the API rejects anything but three positive
  numbers and stores them as `L×W×H` (OUT-06).
- Order details show item totals followed by a packing table. Item
  totals are a horizontal bar chart (decided 2026-12-14): one row per
  product with its code and category, a bar scaled to the largest
  quantity and the quantity at the end; the section title gives the unit
  total. Each
  numbered row lists the products, quantity, size (cm), weight (kg) and
  label for that box. The footer gives the box count, unit count, total
  volume in m³ (under size, from each box's L×W×H in cm) and weight.
  When only some boxes have a size or weight, it identifies how many
  contributed to that sum. Missing values display as a dash.
- Box cards (added 2026-12-18) are the default view of the plan boxes,
  a shipment batch (Process or History) and an older order's boxes; a
  **Cards / List** switch beside the section title shows the packing
  table instead and is remembered in the browser. Each card has the box
  number, its status pill (none on older orders), a carton drawing, a
  stats row (units, size, m³, kg) and the label row.
  - The carton is drawn to one scale per page (length → width, height →
    height, width → depth) and bottom-aligned, so sizes compare at a
    glance. A box without a size is a dashed outline. Product codes and
    quantities are written on the carton; when they do not fit, the
    first codes are kept and the rest become "+N".
  - States: planned and processing cartons are kraft; completed cartons
    are grey with a green check; returned cards are dashed and faded. A
    returned box that cannot be restored shows the reason and has no
    checkbox.
  - Clicking a card opens it in place as a two-column card. A partner,
    or an admin acting as one, edits a plan box there (size, weight,
    products, release; save changes only the difference); a dashed
    **Add box** card opens the same form empty. Every other card opens
    read-only: products table, size, volume, weight and label. The list
    view keeps the edit dialog.
  - Completed and Returned folds use compact cards (units and weight
    only, no status pill; the fold title names the state). The pencil in the
    section bar opens selection as in the table; while selecting, a
    click on a card ticks it, and the bar shows the select-all box, the
    count and the action.
- A box label is an image or PDF uploaded in that box's **Label** cell
  (OUT-06). **Preview** opens the label in a dialog with a download link.
  Keep **Replace** where uploads are allowed. Show a × with a **Delete label**
  tooltip only when the user can delete the file (FILE-04). Confirm deletion
  before clearing the label from the box and its batch snapshots. An empty
  editable cell shows **Upload**. Replacing deletes the previous file.
  The box editor has no label field, so a label is added after the
  order is saved. Older labels that only hold a filename show as text.
- Outbound order details have no details card, no status card, no custom
  fields card and no attachments card, so the page has no side column.
  The state pill and the order actions (submit, recall, complete,
  cancel) sit in the page header next to **Back to list**. The warehouse
  shows in the order list, and the destination, tracking number and notes
  show in the edit forms. Custom column values are edited in the order
  list (CF-10).

## 4. Record lock (PRD LCK)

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

Admins and the super admin also get a floating **Act as a partner**
control at the bottom right of every workspace page (sidebar groups
Workspace and Tasks and money). It is a round icon button (48 px) with a
pencil icon (decided 2026-12-14) whose
tooltip and accessible name read "Act as a partner · <partner>". On a
record detail it acts as the partner
who owns the record's warehouse in one click. On other pages it opens a
small menu of active partners with a warehouse, or acts at once when
there is only one. Acting reloads the current page with the partner's
rights; if the partner cannot open that page, the overview opens.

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
view (partner navigation and controls, admin screens hidden). The floating
button stays round, shows the partner's initial on the accent colour, and
opens a small menu "Acting as <partner> · Return to my account"; it
replaces the old top banner. The page container has a highlighted accent
border for as long as acting lasts (decided 2026-12-14). Switching to a
partner opens a pop-up card above the floating button, "Now acting as
<partner>", explaining that changes are recorded on their behalf and how
to return; it closes with **Got it** or a click elsewhere. The account menu still shows
the signed-in admin, and preferences, password and sessions stay the
admin's own. The inventory page preselects the partner's default
warehouse while acting (INV-09). Returning to the admin's account stays on the current page.

### Settings

The bottom of the sidebar shows only the signed-in user's avatar, alias and
role. Clicking it opens an account menu above it with the alias and username,
theme and language switches, **My account**, **Settings** and **Sign out**.
Changing theme or language keeps the menu open; clicking outside, pressing
Escape or following a link closes it. The Settings page holds:

- **General**: theme (system / light / dark) and language (中文 / EN) as
  segmented controls.
- **My account**: profile, change password, sessions and sign out. The
  default warehouse is not set here (removed 2026-12-14); it moves to the
  **Overview** page (INV-09, `docs/TODO.md`).
- **Sign-in email** (My account, added 2026-12-16, AUTH-11 and AUTH-12): a
  card under the profile. Without an email it asks for an address and the
  current password and sends a verification link; with one it shows the
  address and offers the same form to change it. While a link is waiting it
  says where it was sent and offers **Cancel**. If sending is not configured
  the card says so.

Sign-in page (added 2026-12-16, AUTH-13 and AUTH-14): when email sending is
configured, two tabs, **Password** and **Email code**. The code tab asks for
an email or username, has a **Send code** button that counts down 60
seconds, and a 6-digit code field (`autocomplete="one-time-code"`). The
password tab has a **Forgot password?** link that opens the same code form
with a new password field. The confirmation page for a verification link
(`#confirm-email/<token>`) uses the sign-in card layout, shows the address
and account and binds the email on **Confirm**.

Debug control (added 2026-12-17, DEV-01 and DEV-02): with `DEBUG_PANEL=1`
every page, the sign-in page included, shows a small round database
button in the bottom right corner, above the act-as button when that is
shown. It is collapsed by default; clicking it opens a **Debug** panel
above it, and clicking it again closes it. A two-button
switch picks **Test data** (`.data-test`) or **Real data** (`.data`);
clicking the other one reopens the server on that database at once. A line
below names the directory and the seed folder. **Reset data** runs the
seed for the data set in use after the directory name is typed; while it
runs the button reads "Resetting…", and the panel then shows the seed's
summary line. **Save current data** (DEV-03) sits above it and rewrites
the seed folder's table files without a confirmation; the line under the
switch shows when they were last saved. Both buttons work for either data
set. The panel stays open after an action and across
page changes. Saving keeps the user on the current page; switching or
resetting while signed in ends the sign-in and shows the sign-in page.

In the Accounts edit dialog, admins see the account's sign-in email and can
remove it (AUTH-15).

Theme and language are saved per user on the server and cached in the
browser, so they apply before first paint and follow the user across devices.
The sign-in page shows the same two controls in its top right corner.
On a phone the sidebar becomes a slide-in menu and the account block stays at
its bottom.

### Inventory

The inventory page has one table with **one row per product** in the
selected warehouse (INV-09, changed 2026-12-11). Boxed is a status of the
units, so a product's boxed units are counted in its row. Columns are code,
on hand, pending, available, boxed and a **Stock lines** button. On hand
follows INV-06, so available = on hand − pending − boxed. Shipped and
disposed units have left the warehouse and are not shown. The footer row
totals the products and each quantity column.

The last column holds a down-arrow icon (changed 2026-12-16; it was a
**Stock lines** button that opened a dialog). Clicking the arrow or the
row expands it in place: a nested table under the row lists that
product's in-stock lines in the warehouse: status (a pill; boxed lines
link to their outbound order), quantity, settled (yes/no), multiple
returns (yes/no), notes, received date and the edit button, with a total
row. The arrow turns up while the row is open; clicking again collapses
it. Editing a line opens one dialog, and the expanded rows stay open
after saving. Field names never start with "是否" in Chinese
(已结算, 多次退货).

The stock line dialog of a pending or available line has two tabs
(INV-10, 2026-12-17). **Batch** (整批) edits the whole line: multiple
returns, settled (admins only), notes, and a **Dispose all** (整批报废)
checkbox. **Unit by unit** (逐件) lists one row per unit, numbered, each
with a dispose checkbox, a multiple-returns checkbox and a notes input,
prefilled from the line; the list scrolls inside the dialog. Saving
splits the changed units into new lines. Saving a disposal asks for
confirmation first, because disposed units leave stock. A disposed line
(shown under the **Disposed** status) has the same two tabs: **Batch**
offers **Restore all to available** (整批恢复为可用) instead of Dispose
all, and **Unit by unit** starts with every dispose box ticked; unticking
a unit restores it to available. A boxed line's dialog has no tabs and no
dispose option.

Four selectors sit in one row above the table, each a plain select:

- **Warehouse** lists the warehouses the user can see. It is preselected
  from the partner's default warehouse, which the partner will set on the
  **Overview** page (pending, `docs/TODO.md`); an admin acting as the
  partner gets the same preselection. Admins have no default warehouse.
  Without a usable default, a user with one warehouse gets that one; a
  user with several gets **All warehouses** (added 2026-12-15). That
  option comes first when the user has more than one warehouse; each
  product row then adds up its units across the warehouses, and the
  product's stock lines dialog gains a **Warehouse** column. The inventory
  page has no control for the default.
- **Category** (added 2026-12-16): **All categories** or one product
  category (CAT-01), shown in the active UI language and kept in the
  address by its English label. **Uncategorized** appears only when a
  product in the warehouse has no category. Choosing a category keeps the
  products of that category in the table and the total row, and clears the
  product selection.
- **Product**: **All products** or one code that has units on hand in the
  selected warehouse, limited to the selected category.
- **Status**: **In stock** (default, every product with units on hand),
  **Pending**, **Available**, **Boxed** or **Disposed** (added
  2026-12-17), which keep the products that have units in that status.
  **Disposed** adds a Disposed column, and the expanded rows list the
  product's disposed lines instead of its in-stock lines.

Changing a selector reloads the page with the new values, which are kept in
the address (e.g. `#inventory/warehouse=<id>&code=N5&status=boxed`), so they
survive a reload or a save and can be shared. The page has no search box,
flag filters or recent receipts table. Each line has an edit dialog for
notes and multiple returns; only admins see the settled checkbox (INV-08).
**Receive** and **Process pending stock** stay as folded forms above the
selectors; the receipt form preselects the selected warehouse, and
processing lists only the selected warehouse's pending lines. Processing
picks one pending stock line and a quantity; a partial quantity splits the
line (INV-02).

### Overview

Decided 2026-12-10 (UI-07): the Overview page keeps only the KPI strip (on
hand, available, pending, boxed, open outbound orders, pending requests).
Open tasks were removed on 2026-12-14 because tasks are done through
outbound orders. Labels stay short (未完工单, 待审核). Each figure links to
its page. The warehouse cards and the
"Needs attention" queue are removed.

Changed 2026-12-17: the figures beside the map are replaced by warehouse
cards, in the style of the prototype's partner cards. The column right of
the map (about 280 px) holds the admin's user menu and below it one card per
visible home warehouse, scrolling with a thin scrollbar that shows on hover.
A card shows the partner's avatar and name with the city and region, the
on-hand units in large type with "on hand · avail. N", a thin bar split into
pending (amber), available (green) and boxed (blue), a row with Pending,
Boxed and To review (red when above zero), and a footer row with the open
outbound orders. Clicking a card centres the map on the warehouse and opens
its panel; the card of the open panel is ringed. Without a map, a card opens
the Inventory page for that warehouse. Choosing a user in the menu limits the
cards as it limits the map.

Each figure on a card is a link that keeps the figure's colour and underlines
its number on hover: the on-hand number opens Inventory filtered to the
warehouse, Pending and Boxed add the matching status, To review opens the
Requests page (it has no warehouse filter), and the open-orders footer opens
Outbound filtered to the warehouse. Clicking anywhere else on the card, or
pressing Enter or Space on it, opens the map panel as before. The heat-table
view tried on 2026-12-17 was removed the same day.

Added 2026-12-14 (ADR-0009): a Mapbox map of North America fills the space
below the KPI strip. Each home warehouse the user can see is marked with its
partner's avatar at the exact street address; clicking it shows the
warehouse name and address. Each completed outbound order with a destination
draws a line from its home warehouse to the destination. Commercial
warehouses have no marker. The map fills the page below the strip, fits
all points, uses the Mapbox Standard style in its plain monochrome theme with
only place names and 3D buildings (no POI, transit or road labels), lit as
day or night to follow the light or dark theme, and zooms with the mouse wheel
without an overlay hint. The attribution sits at the bottom left, clear of
the floating Act as a partner button.

Clicking an avatar opens a panel fixed at the top left of the map, so it
never covers the route, and rings the selected avatar. The panel has a small
close button and shows the warehouse name, address, its available stock and
its past shipments. Available stock (added 2026-12-16) lists each product
with available units in that warehouse, by product code, with its category
and the available quantity; clicking a product opens the Inventory page
filtered to that warehouse, product and Available, and a "View all" link
next to the section title opens it for the whole warehouse. Past shipments are listed
newest first: completed outbound orders and completed shipment batches, each
with its date, units and boxes. Shipments without a destination are listed
but cannot be selected. Clicking a shipment draws its driving route on the
map, fitted to the area right of the panel, and the panel shows that
shipment's units, boxes, shipping date, destination, route distance and
drive time, with a back button to the list. Clicking the close button or the
same avatar again closes the panel and removes the route. A long panel
scrolls with a thin scrollbar that is hidden until the pointer is over the
panel.

Changed 2026-12-15: the KPI figures sit in a vertical column on the right of
the map instead of a strip above it; on phones the column becomes a two-wide
grid above the map. Admins get a user menu at the top of the column: All
users, or one partner (avatar and alias). Picking a partner limits the
figures to that partner's warehouses and records, shows only their home
warehouses and lines on the map, refits the map to them and closes the panel
if its warehouse is hidden. The choice is kept for the browser session.

The concepts below were explored earlier, and the prototype still shows A
and B:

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

### Outbound orders and shipping plans

Everything about outbound orders stays under **Outbound** (the menu item,
renamed from "Outbound orders" on 2026-12-15; Chinese 工单); there is
no separate Drafts page (OUT-10). **New outbound order** on the list
creates a shipping plan: title, destination, tracking, notes and one or
more boxes. Saving reserves the box contents at once (OUT-04).

The list is split into three sections (decided 2026-12-15), each with its
own heading, count and a status dot after the heading (Plan blue, Process
amber, History green). Because the section already tells the stage, the
order list has no **Status** column (decided 2026-12-15); a cancelled older
order in History shows "Cancelled" in small text under its title.

- **Plan** (计划): shipping plans and older draft orders.
- **Process** (进行中): one row per shipment batch that is still
  processing, plus older submitted orders. A batch row shows the batch
  name with its plan's title under it and opens that batch.
- **History** (已送仓): completed batches and older completed or cancelled
  orders. A batch moves here by itself once every box is completed or
  returned (OUT-08).

Process and History add a fixed **Inbound number** column after
**Updated** (CF-10); it is an input for admins, and for partners while the
row is in Process. Custom columns follow it; a batch row shows its plan's
custom values. The **Created** column of a batch row is the time the
batch was created (older batches without it use the plan's). Every
section follows the filters; an empty section shows a short empty note.

Plan and batch rows open separate views (OUT-04, OUT-08, OUT-09, OUT-10).
The title link and the full row share the same destination. A plan uses
`#orders/<planId>`. A batch uses `#orders/<planId>/<batchId>` and keeps
its URL on completion. Show the selected title and state. Keep box numbers
from the original plan. Item, box, weight and volume totals follow the
main table only.

Box selection starts closed on every table, including the collapsed
completed and returned sections. A pencil beside **Box no.** appears only
when the user can select at least one box. It reveals select-all, eligible
row checkboxes, selected totals and the matching action or shipment form.
Use the close icon to clear that table's selection and hide these controls.
Other tables keep their own state. Label controls remain available.

- **Plan boxes.** The heading shows "N/M boxes assigned". The box table
  includes only unassigned boxes, with selection, number, contents, quantity,
  size, weight, label, status and per-box
  actions. A box in the plan can be edited in a dialog or released after
  a confirmation. Below the table, **Create shipment batch** takes a name
  and an optional date and moves the selected boxes into a new batch.
  **Add box** and **Edit plan** are folded forms under the table.
- **Shipment batch.** Only the selected batch appears, with its date and
  completed, returned and processing counts. Process lists processing boxes.
  History lists completed boxes. Collapsed sections preserve completed boxes
  while a batch is in progress and returned boxes in either state.
  Each actionable table has a checkbox per eligible box, a select-all
  checkbox and one button above the table. Nothing starts selected.
  Show the selected box and unit counts and confirm before submitting.
  Ineligible returned boxes show why they cannot be restored.

Admins complete processing boxes or return completed boxes after checking
the goods are still in the warehouse. Partners return processing boxes.
Both can restore eligible returned boxes to the original batch, including
from History. Editing a plan and assigning new boxes still need partner
rights. Older
submitted orders still show **Complete**, **Recall** and **Cancel** to
admins.

### Linked stock on a task

A task links the stock lines it covers (TSK-07). The new-task form has a
**Linked stock** block: rows of a stock-line selector and a quantity, with
**Add stock line**; the selector lists the unsettled lines of the chosen
warehouse that no other open task links, as product code, status, quantity
and notes, and changing the warehouse clears rows from another warehouse.
The quantity defaults to the whole line and may be smaller.

The task detail has a **Linked stock** card in the main column: a table of
the linked lines (product, quantity, status, settled) with a **Remove**
button per line, and below it a selector and quantity with **Link**. The
admin and the assigned partner see the controls until the task is approved
or cancelled; afterwards the card only lists the lines. The card title
shows the number of linked units.

### Change history on a record

Outbound order details have no change history card. Task and request
details show the **Change history** card only to the super admin (AUD-03).
Each entry is one line of fixed width: action, resulting state, actor and
time, cut off with an ellipsis when too long. Clicking an entry opens a
dialog with the time, actor and "on behalf of", the state change, the
reason and, for edits, a table of changed fields with old and new values.

### Reimbursement evidence

A reimbursement takes one evidence image (REQ-01). Its detail page offers
an image picker only while no image is stored; the upload category is fixed
to evidence.

### Other admin screens

- **Configurable tables**: choose visible columns (including custom fields),
  filters, saved views.
- **Custom columns** (implemented on the outbound order list, CF-10): a bar
  above the table shows the number of custom columns and **Add column**.
  Custom cells are inputs and each custom column header has a delete icon.
  Deleting opens a dialog that names the column and the number of filled
  values; **Delete** stays disabled until the column name is typed
  exactly (second confirmation, decided 2026-12-15).
  Header notes (admins only) show the warehouse scope and visibility.
  Partners see no bar while CF-03 is paused.
- **Outbound order filter** (changed 2026-12-14): one row of
  single-choice selects between the column bar and the table, like the
  inventory page. Admins get **User** (all users or one partner), **Warehouse** (all
  warehouses, or one; limited to the selected user's warehouses) and
  **Time range**. Partners get **Warehouse** and **Time range**. Every
  select is optional: left empty, it shows all. Time range is all time (default), last 30,
  90 or 180 days, or **Custom…**, and matches the order's created date (the
  original date for imported orders); the list shows a **Created** column
  for it. A new user resets the warehouse. Changing a select reloads the
  list with the values in the address (e.g.
  `#orders/user=<id>&warehouse=<id>&range=30`); an address part containing
  `=` is a filter, otherwise it is an order id. The list has no search box
  or **Filter** menu.
- **Custom time range** (added 2026-12-14): choosing **Custom…** opens a
  date range picker right of the time range select, level with it (below
  the select, right-aligned, when there is no room): start and end date
  inputs (typing allowed), a month calendar and **Cancel** / **Apply**.
  The header shows the year and the month as separate buttons, then
  **Today** and previous/next arrows. The year opens a grid of 12 years
  (arrows page by 12 years); the month opens a grid of the 12 months
  (arrows change the year). Picking a year or month shows that month and
  moves the date in the active box (start or end) to it, keeping the day
  where the month allows; focusing a box shows its month. In the day
  view the first click sets the start, the next the end;
  days in between show as a band. A start after the end moves the end, and
  an end before the start moves the start. Both days are inclusive, in
  local time; without an end the range is one day. Applying reloads with
  `range=custom&from=YYYY-MM-DD&to=YYYY-MM-DD`, and the select then shows
  the dates as its value. Choosing **Custom…** again reopens the picker
  with them; Cancel, Escape or a click outside keeps the previous range.
- **Settlement**: pick a partner → tick unsettled lines → issue statement →
  later mark paid.
- **Catalog filter** (added 2026-12-16): a **Category** single-choice
  select above the product table, built like the inventory page's
  category select: **All categories** (default) or one category, in the
  active UI language; **Uncategorized** appears only when a product has no
  category. Changing it reloads the page with the value in the address
  (e.g. `#catalog/category=Mask`).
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

- Task and request details show file names, state and permitted delete controls. Cleared rows display **File cleared**.
- Outbound orders take files only as box labels in the packing table;
  task and request details keep the attachments card.
- Task attachments are visible to super admins, admins and the assignee. Request attachments are visible to super admins, admins and the submitter.
- **Files** (changed 2026-12-17) has two tabs, **Documents** (单据) and **Backup** (备份), as `.seg.tabs` links: `#files` and `#files/backup`.
  - Documents: storage usage, one row of single-choice filters (category, state, linked record) that apply on change with no button, bulk deletion and the file table. Files have no expiry column.
  - Backup: a settings card with three selects that save on change: document storage cap, backup frequency (on change / daily / weekly) and backup storage cap. Each cap shows the space used. When a lower cap would clear files or delete backups, a confirmation names the count and size first; cancelling restores the previous choice.
  - Below it the backup list, newest first: time, size (admins) and a download button. Admins get the `.sqlite` snapshot and a **Back up now** button; partners get a JSON file with their own data. Partners see the Files page with the Backup tab only and no settings card.
