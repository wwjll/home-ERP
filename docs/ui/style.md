# Web UI

> Part of the PRD ([`../business/prd.md`](../business/prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| UI-01 | Responsive web UI. For partners without Codex the PWA is the main channel and must cover all partner workflows. | Must | Stated | Implemented |
| UI-02 | Installable web app (PWA): can be added to the iOS home screen and launched full screen. | Must | Agreed | Planned |
| UI-03 | Select attachments with the system file picker. Barcode scanning is deferred. | Must | Stated | Implemented |
| UI-04 | English and Simplified Chinese; each user chooses a language. | Must | Stated | Implemented |
| UI-05 | Visual style: rounded, clean, consumer-app feel. Details in the Design section below. | Must | Stated | Implemented |
| UI-06 | Light and dark themes. Each user chooses `System` (default), `Light` or `Dark`; the choice is saved per user. | Must | Stated | Implemented |
| UI-07 | **Overview page**: a map and warehouse cards. Admins see every home warehouse, partners their own. The map (Mapbox, ADR-0009) marks each visible home warehouse with its partner's avatar at the exact street address and draws a line from it to the destination of each completed shipment that has one; commercial warehouses have no marker. An avatar opens a panel with that warehouse's available stock per product and its past shipments; a shipment shows its driving route, distance and drive time. One card per visible home warehouse shows its on-hand, available, pending, boxed and to-review counts and its open outbound orders; the figures link to the matching page. Admins can limit the cards and the map to one partner. Layout: Overview in the Design section. | Must | Stated | Implemented |

## Design

> The running app is the reference; this section records its layout and rules.
> The overall visual direction is still open (`docs/TODO.md`, Visual
> direction).

### Principles

1. **One app for every role.** Partners and admins use the same pages; each
   user sees only the pages and controls their rights allow.
2. **Two numbers everywhere**: `On hand` and `Available` (INV-06), e.g.
   "On hand 12 · Available 8".
3. **Calm by default**: destructive actions ask for confirmation, and
   rejecting or cancelling also asks for a reason. Finalized records follow
   their lifecycle permissions.
4. **Never lose input**: online first. The offline fallback is not built
   (`../business/offline.md`).
5. **Same words as the glossary** in both languages.

### Visual style

Owner preference: rounded, clean, consumer-app feel; avoid the dense look of
typical Chinese enterprise software. The tokens are in
`apps/web/public/app.css`; references are in `references/linear/`.

| Token | Value |
|---|---|
| Corner radius | 8 px base: 6 px small, 8 px controls, 12 px cards, full pills for tags |
| Heights | Controls 28 px, buttons 32 px, table rows 44 px; on phones 36, 40 and 52 px |
| Spacing | 16 px card padding |
| Typography | Inter for Latin text, served by the app; system fonts otherwise, with PingFang SC and Microsoft YaHei for Chinese. No external font service (NFR-01). 14 px base, 1 px larger in Chinese; weights 450, 500 and 600 |
| Accent | Indigo `#5e6ad2` |
| Background / surface | One neutral gray scale per theme; surfaces differ by small lightness steps |
| Elevation | Hairline rings; soft shadows on pop-ups only |
| Icons | Simple line icons (inline SVG), bundled locally |
| Motion | 100 ms for hover states, 250 ms for menus and panels |

Status colors:

| Status | Light | Dark |
|---|---|---|
| `Pending` | Amber `#b77800` | `#f0bf00` |
| `Available` | Green `#2b8a44` | `#4cb782` |
| `Boxed` | Blue `#2f6fd0` | `#4ea7fc` |
| `Shipped` / `Disposed` | Gray | Gray |

#### Themes

- `System` (default), `Light`, `Dark`; saved per user (UI-06).
- All colors are defined as theme tokens; no hard-coded colors in components.

#### Help tips

- A field label can carry an info icon. Hovering or focusing it shows the
  help text next to the icon, above it by default.
- When there is no room above, the tip opens beside the field. It never
  covers the field's own input.

### Navigation

A left sidebar with three groups. A group shows when the user can open at
least one of its pages.

| Group | Pages | Who sees them |
|---|---|---|
| Workspace (工作台) | Overview (总览), Inventory (库存), Catalog (产品), Outbound (工单) | Everyone |
| Tasks and requests (任务与核销) | Tasks (任务), Requests (核销) | Everyone |
| Administration (管理) | Accounts (账户), Files (文件), Log (日志), Database (数据库) | Admins; Log and Database only the super admin; partners see only Files, with their backups (BKP-05) |

The bottom of the sidebar shows only the signed-in user's avatar, alias and
role. Clicking it opens an account menu above it with the alias and username,
theme and language switches, **My account**, **Settings** and **Sign out**.
Changing theme or language keeps the menu open; clicking outside, pressing
Escape or following a link closes it.

On a phone the sidebar becomes a slide-in menu opened from the page header,
with the account block at its bottom; pages use one column and wide tables
scroll sideways.

### Acting as a partner

Admins and the super admin get a floating **Act as a partner** control at the
bottom right of every page in the Workspace and Tasks and requests groups
(PTN-03). It is a round icon button (48 px) with a pencil icon whose tooltip
and accessible name read "Act as a partner · <partner>". On a record detail it
acts as the partner who owns the record's warehouse in one click. On other
pages it opens a small menu of active partners with a warehouse, or acts at
once when there is only one. Where a page needs partner rights, a bubble
beside the button says so until it is dismissed for the session. Acting
reloads the current page with the partner's rights; if the partner cannot open
that page, the overview opens.

While acting, the app renders exactly the partner's view (partner navigation
and controls, admin screens hidden). The button shows the partner's initial on
the accent colour and opens a small menu "Acting as <partner> · Return to my
account". The page container has a highlighted accent border for as long as
acting lasts. Switching to a partner opens a pop-up card above the button,
"Now acting as <partner>", explaining that changes are recorded on their
behalf and how to return; it closes with **Got it** or a click elsewhere. The
account menu still shows the signed-in admin, and preferences, password and
sessions stay the admin's own. Returning to the admin's account stays on the
current page.

### Accounts

**Accounts** has two tabs. The **Accounts** tab (`#people`) holds account
management: accounts, roles, passwords and warehouses. The **Act as a
partner** tab (`#people/acting`) lists active partners with a warehouse and
their **Act as** action. It is shown only to roles with the `actAs`
capability. The old `#acting` address opens this tab.

Each account row is read only: alias, username, role, home warehouses (name
and address) and status. A single pencil icon at the end of the row opens the
account dialog, which holds every operation the user may do on that account:
edit the alias, remove the sign-in email (AUTH-15), add or edit home
warehouses (super admin only), reset the password and deactivate or activate.
**Add account** for a partner starts with one home warehouse block and **Add
another home warehouse** adds more; each extra block can be removed.

Addresses use one shared **address component** (PTN-05): street address and
unit on the first row; city, province or state, and postal or ZIP code on the
second. Each home warehouse block shows it once.

### Settings and sign-in

The Settings page has two tabs:

- **General**: theme (system / light / dark) and language (中文 / EN) as
  segmented controls. Both are saved per user on the server and cached in the
  browser, so they apply before first paint and follow the user across
  devices.
- **My account**: profile, sign-in email, change password, sessions and sign
  out.

**Sign-in email** (AUTH-11, AUTH-12) is a card under the profile. Without an
email it asks for an address and the current password and sends a verification
link; with one it shows the address and offers the same form to change it.
While a link is waiting it says where it was sent and offers **Cancel**. If
sending is not configured the card says so.

**Sign-in page** (AUTH-13, AUTH-14): when email sending is configured it has
two tabs, **Password** and **Email code**. The code tab asks for an email or
username, has a **Send code** button that counts down 60 seconds, and a
6-digit code field (`autocomplete="one-time-code"`). The password tab has a
**Forgot password?** link that opens the same code form with a new password
field. The confirmation page for a verification link
(`#confirm-email/<token>`) uses the sign-in card layout, shows the address and
account and binds the email on **Confirm**. Theme and language controls sit in
the top right corner.

### Debug control

With `DEBUG_PANEL=1` every page, the sign-in page included, shows a small
round database button in the top right corner, level with the page header,
whose actions make room for it (DEV-01, DEV-02). It is collapsed by default;
clicking it opens a **Debug** panel below it, and clicking it again or the
close (×) button at the panel's top right closes it. A two-button switch picks
**Test data** (`.data-test`) or **Real data** (`.data`); clicking the other
one reopens the server on that database at once. A line below names the
directory and the seed folder. **Reset data** runs the seed for the data set
in use after the directory name is typed; while it runs the button reads
"Resetting…", and the panel then shows the seed's summary line. **Save current
data** (DEV-03) sits above it and rewrites the seed folder's table files
without a confirmation; the line under the switch shows when they were last
saved. Both buttons work for either data set. The panel stays open after an
action and across page changes. Saving keeps the user on the current page;
switching or resetting while signed in ends the sign-in and shows the sign-in
page.

### Overview

A Mapbox map of North America fills the page (ADR-0009), with a column of
warehouse cards on its right (about 280 px). On a phone the cards form a row
above the map that scrolls sideways.

**Map.** Each home warehouse the user can see is marked with its partner's
avatar at the exact street address. Each completed shipment with a destination
draws a line from its home warehouse to the destination; commercial warehouses
have no marker. The map fits all points, uses the Mapbox Standard style in its
plain monochrome theme with only place names and 3D buildings (no POI, transit
or road labels), lit as day or night to follow the light or dark theme, and
zooms with the mouse wheel without an overlay hint. The attribution sits at
the bottom left, clear of the floating Act as a partner button.

**Panel.** Clicking an avatar opens a panel fixed at the top left of the map,
so it never covers the route, and rings the selected avatar. The panel has a
small close button and shows the warehouse name, address, its available stock
and its past shipments. Available stock lists each product with available
units in that warehouse, by product code, with its category and the available
quantity; clicking a product opens the Inventory page filtered to that
warehouse, product and Available, and a "View all" link next to the section
title opens it for the whole warehouse. Past shipments are listed newest
first: completed outbound orders and completed shipment batches, each with its
date, units and boxes. Shipments without a destination are listed but cannot
be selected. Clicking a shipment draws its driving route on the map, fitted to
the area right of the panel, and the panel shows that shipment's units, boxes,
shipping date, destination, route distance and drive time, with a back button
to the list. Clicking the close button or the same avatar again closes the
panel and removes the route. A long panel scrolls with a thin scrollbar that
is hidden until the pointer is over the panel.

**Warehouse cards.** One card per visible home warehouse, scrolling with a
thin scrollbar that shows on hover. A card shows the partner's avatar and name
with the city and region, the on-hand units in large type with "on hand ·
avail. N", a thin bar split into pending (amber), available (green) and boxed
(blue), a row with Pending, Boxed and To review (red when above zero), and a
footer row with the open outbound orders (未完工单). Each figure is a link
that keeps its colour and underlines its number on hover: the on-hand number
opens Inventory filtered to the warehouse, Pending and Boxed add the matching
status, To review opens the Requests page (it has no warehouse filter), and
the footer opens Outbound filtered to the warehouse. Clicking anywhere else on
the card, or pressing Enter or Space on it, centres the map on the warehouse
and opens its panel; the card of the open panel is ringed. Without a map, a
card opens the Inventory page for that warehouse.

**User menu.** Admins get a menu above the cards: All users, or one partner
(avatar and alias). Picking a partner limits the cards, avatars and lines to
that partner, refits the map and closes the panel if its warehouse is hidden.
The choice is kept for the browser session.

### Inventory

One table with **one row per product** in the selected warehouse (INV-09).
Columns are code, on hand, pending, available, boxed and a down-arrow icon.
The footer row totals the products and each quantity column.

Clicking the arrow or the row expands it in place: a nested table under the
row lists that product's in-stock lines in the warehouse: status (a pill;
boxed lines link to their outbound order), quantity, settled (yes/no), notes,
received date and the edit button, with a total row. The partner switches
settled by clicking its Yes/No (INV-08). Admins see the lines read-only,
without edit buttons, and act as the partner to change them. The arrow turns
up while the row is open; clicking again collapses it. Editing a line opens
one dialog, and the expanded rows stay open after saving. Field names never
start with "是否" in Chinese (已结算).

The stock line dialog of a pending or available line has two tabs (INV-10).
**Batch** (整批) edits the whole line: settled, notes, and a **Dispose all**
(整批报废) checkbox. **Unit by unit** (逐件) lists one row per unit, numbered,
each with a dispose checkbox and a notes input, prefilled from the line; the
list scrolls inside the dialog. Saving splits the changed units into new
lines. Saving a disposal asks for confirmation first, because disposed units
leave stock. A disposed line (shown under the **Disposed** status) has the
same two tabs: **Batch** offers **Restore all to available** (整批恢复为可用)
instead of Dispose all, and **Unit by unit** starts with every dispose box
ticked; unticking a unit restores it to available. A boxed line's dialog has
no tabs and no dispose option.

Four selectors sit in one row above the table, each a plain select:

- **Warehouse** lists the warehouses the user can see. A user with several
  starts on **All warehouses**, the first option: each product row then adds
  up its units across the warehouses, and the expanded stock lines gain a
  **Warehouse** column.
- **Category**: **All categories** or one product category (CAT-01), shown in
  the active UI language and kept in the address by its English label.
  **Uncategorized** appears only when a product in the warehouse has no
  category. Choosing a category keeps the products of that category in the
  table and the total row, and clears the product selection.
- **Product**: **All products** or one code that has units on hand in the
  selected warehouse, limited to the selected category.
- **Status**: **In stock** (default, every product with units on hand),
  **Pending**, **Available**, **Boxed** or **Disposed**, which keep the
  products that have units in that status. **Disposed** adds a Disposed
  column, and the expanded rows list the product's disposed lines instead of
  its in-stock lines.

Changing a selector reloads the page with the new values, which are kept in
the address (e.g. `#inventory/warehouse=<id>&code=N5&status=boxed`), so they
survive a reload or a save and can be shared. The page has no search box, flag
filters or recent receipts table.

**Receive stock** and **Process pending stock** are folded forms above the
selectors, shown to the partner:

- **Receive stock**: warehouse (preselected from the selector), type
  (Purchase / Return / Transfer / Other, with a help tip), one or more product
  rows with a quantity each, and notes. Rows can be added and removed while at
  least one remains, and the form shows the number of products and total units
  before saving. The product is picked from a plain list; search by code is
  not built (RCV-03, `docs/TODO.md`). One submission creates one receipt and
  one pending stock line per product in one transaction.
- **Process pending stock**: one pending stock line of the selected warehouse,
  the quantity made available, the quantity disposed, the steps done (inspect
  condition, replace accessories, replace labels, package) and notes. A
  partial quantity splits the line (INV-02).

Both forms have an original date field when the super admin is acting
(SUP-06).

### Catalog

One table of products with an edit button per row. The **Add product** fold
and the edit buttons show for partners; admins see the catalog read-only until
they act as a partner (CAT-01).

A **Category** single-choice select above the table works like the inventory
page's: **All categories** (default) or one category, in the active UI
language; **Uncategorized** appears only when a product has no category.
Changing it reloads the page with the value in the address (e.g.
`#catalog/category=Mask`).

### Outbound

Everything about outbound orders is under **Outbound** (OUT-10).

#### List

**New outbound order** creates a shipping plan: title, notes, warehouse,
destination and one or more boxes. Saving reserves the box contents at once
(OUT-04). Boxes vary, so each box is filled on its own.

The list has three sections, each with its own heading, count and a status dot
after the heading (Plan blue, Process amber, History green). Because the
section tells the stage, the list has no **Status** column.

- **Plan** (计划): shipping plans.
- **Process** (进行中): one row per shipment batch that is still processing. A
  batch row shows the batch name with its plan's title under it and opens that
  batch.
- **History** (已送仓): completed batches, and completed orders without
  batches. A batch moves here by itself once every box is completed or
  returned (OUT-08).

Process and History add a fixed **Inbound number** column after **Updated**
(CF-10); it is an input for the partner, or an admin acting as one, while the
row is in Process. Custom columns follow it; a batch row shows its plan's
custom values. The **Created** column of a batch row is the time the batch was
created (older batches without it use the plan's). Every section follows the
filters; an empty section shows a short empty note.

**Custom columns** (CF-10): for admins, a bar above the table shows the number
of custom columns and **Add column**. Custom cells are inputs and each custom
column header has a delete icon. Deleting opens a dialog that names the column
and the number of filled values; **Delete** stays disabled until the column
name is typed exactly (CF-09). Header notes show the warehouse scope and, to
admins, **Admin only**. Partners see no bar while CF-03 is paused.

**Filters**: one row of single-choice selects between the column bar and the
table. Admins get **User** (all users or one partner), **Warehouse** (all
warehouses, or one; limited to the selected user's warehouses) and **Time
range**. Partners get **Warehouse** and **Time range**. Every select is
optional: left empty, it shows all. Time range is all time (default), last 30,
90 or 180 days, or **Custom…**, and matches the **Created** date (the original
date for imported orders). A new user resets the warehouse. Changing a select
reloads the list with the values in the address (e.g.
`#orders/user=<id>&warehouse=<id>&range=30`); an address part containing `=`
is a filter, otherwise it is an order id. The list has no search box or
**Filter** menu.

**Custom time range**: choosing **Custom…** opens a date range picker right of
the time range select, level with it (below the select, right-aligned, when
there is no room): start and end date inputs (typing allowed), a month
calendar and **Cancel** / **Apply**. The header shows the year and the month
as separate buttons, then **Today** and previous/next arrows. The year opens a
grid of 12 years (arrows page by 12 years); the month opens a grid of the 12
months (arrows change the year). Picking a year or month shows that month and
moves the date in the active box (start or end) to it, keeping the day where
the month allows; focusing a box shows its month. In the day view the first
click sets the start, the next the end; days in between show as a band. A
start after the end moves the end, and an end before the start moves the
start. Both days are inclusive, in local time; without an end the range is one
day. Applying reloads with `range=custom&from=YYYY-MM-DD&to=YYYY-MM-DD`, and
the select then shows the dates as its value. Choosing **Custom…** again
reopens the picker with them; Cancel, Escape or a click outside keeps the
previous range.

#### Detail pages

Plan and batch rows open separate views (OUT-04, OUT-08, OUT-09, OUT-10). The
title link and the full row share the same destination. A plan uses
`#orders/<planId>`. A batch uses `#orders/<planId>/<batchId>` and keeps its
URL on completion. The page shows the selected title and state, and box
numbers stay those of the original plan. Item, box, weight and volume totals
follow the main table only.

There is no details, status, custom fields or attachments card, so the page
has no side column. The state pill sits in the page header next to **Back to
list**. The warehouse shows in the order list, and the destination, inbound
number and notes show in the edit forms.

Every detail page the partner can change has one fold named **Edit**, right
above the box section heading: a plan edits the title, notes and destination;
a shipment batch edits the batch name, date and inbound number (OUT-08,
CF-10); a completed order edits its details (cards view) or the whole order
(list view). Admins see it only while acting as the partner.

- **Item totals** are a horizontal bar chart: one row per product with its
  code and category, a bar scaled to the largest quantity and the quantity at
  the end; the section title gives the unit total.
- **Plan boxes.** The heading shows "N/M boxes assigned", and only unassigned
  boxes are listed. A box can be edited, or released after a confirmation.
  Below them, **Create shipment batch** takes a name and an optional date and
  moves the selected boxes into a new batch.
- **Shipment batch.** Only the selected batch appears, with its date and
  completed, returned and processing counts. Process lists processing boxes,
  History completed boxes. Collapsed sections keep the completed boxes while a
  batch is in progress and the returned boxes in either state. Ineligible
  returned boxes show why they cannot be restored.

Partners complete or return processing boxes, return completed boxes after
checking the goods are still in the warehouse, and restore eligible returned
boxes to the original batch, including from History. Processing boxes show
both **Complete** and **Return to plan** for the same selection. Admins see
batches read-only and act as the partner to change them.

#### Selecting boxes

Selection starts closed in every section, including the collapsed completed
and returned ones. A pencil (beside **Box no.** in the table, in the section
bar on cards) appears only when the user can select at least one box. It
reveals select-all, a checkbox per eligible box, the selected box and unit
counts and the matching action or shipment form. Nothing starts selected, and
submitting asks for confirmation. The close icon clears that section's
selection and hides the controls; other sections keep their own state. On
cards, a click on a card ticks it while selecting. Label controls remain
available.

#### Box cards

Boxes show as cards by default; a **Cards / List** switch beside the section
title shows the packing table instead and is remembered in the browser. Each
card has the box number, its status pill (none on orders without batches), a
carton drawing, a stats row (units, size, m³, kg) and the label row.

- The carton is drawn to one scale per page (length → width, height → height,
  width → depth) and bottom-aligned, so sizes compare at a glance. A box
  without a size is a dashed outline. Product codes and quantities are written
  on the carton; when they do not fit, the first codes are kept and the rest
  become "+N".
- States: planned and processing cartons are kraft; completed cartons are grey
  with a green check; returned cards are dashed and faded. A returned box that
  cannot be restored shows the reason and has no checkbox.
- Clicking a card opens it in place as a two-column card that spans three grid
  columns when the grid has room for three (two otherwise, the full row on
  narrow screens), so labels and values stay on one line. The opened card
  follows the inventory grouping: a shaded header with the bold box number and
  status pill; on the left the carton, a large unit count and the label row,
  without repeating the size; on the right the **Contents** list, joined by an
  accent line with a branch to each product (bold code and quantity, lighter
  category), and the **Size & weight** list in one column: length, width and
  height in cm, the volume in m³ marked "auto-calculated", a divider, then the
  weight in kg, since the weight is entered by hand and only the volume is
  calculated.
- A partner, or an admin acting as one, edits a plan box there (size, weight,
  products, release; save changes only the difference); a dashed **Add box**
  card opens the same form empty. The boxes of a completed order without
  batches are edited the same way (OUT-07, LCK-03): save reconciles shipped
  stock, **Remove box** drops the box, and the **Edit** fold keeps only the
  title, notes, destination and inbound number. Every other card opens
  read-only. The list view keeps the edit dialog, and for completed orders the
  full **Edit** form.
- Completed and Returned folds use compact cards (units and weight only, no
  status pill; the fold title names the state).

#### Box table and box form

- The table has one numbered row per box: products, quantity, size (cm),
  weight (kg) and label. The footer gives the box count, unit count, total
  volume in m³ (under size) and weight. When only some boxes have a size or
  weight, it says how many contributed to that sum. Missing values show as a
  dash.
- Box size is three number fields in one row (length × width × height, cm), so
  nobody types a separator. Filling one makes all three required; the API
  rejects anything but three positive numbers and stores them as `L×W×H`
  (OUT-06).
- The box form has no label field, so a label is added after the order is
  saved.

#### Box labels

A box label is an image or PDF uploaded in that box's **Label** cell (OUT-06).
**Preview** opens the label in a dialog with a download link. **Replace**
shows where uploads are allowed; admins see it on plans and batches without
acting as the partner. Replacing deletes the previous file. A × with a
**Delete label** tooltip shows only when the user can delete the file
(FILE-04); deleting asks for confirmation, then clears the label from the box
and its batch snapshots. An empty editable cell shows **Upload**. Older labels
that only hold a filename show as text.

### Tasks and requests

Each page is one table with the state of every record, and a folded form above
it: **New task** for admins, **New request** for partners. The detail page
shows the details, notes, result and attachments in the main column, and the
state with its available actions beside them.

#### Linked stock on a task

A task links the stock lines it covers (TSK-07). The new-task form has a
**Linked stock** block: rows of a stock-line selector and a quantity, with
**Add stock line**; the selector lists the unsettled lines of the chosen
warehouse that no other open task links, as product code, status, quantity and
notes, and changing the warehouse clears rows from another warehouse. The
quantity defaults to the whole line and may be smaller.

The task detail has a **Linked stock** card in the main column: a table of the
linked lines (product, quantity, status, settled) with a **Remove** button per
line, and below it a selector and quantity with **Link**. The admin and the
assigned partner see the controls until the task is approved or cancelled;
afterwards the card only lists the lines. The card title shows the number of
linked units.

#### Attachments

- Task and request details show file names, state and permitted delete
  controls. Cleared rows display **File cleared**.
- Task attachments are visible to super admins, admins and the assignee.
  Request attachments are visible to super admins, admins and the submitter.
- A reimbursement takes one evidence image (REQ-01). Its detail page offers an
  image picker only while no image is stored; the upload category is fixed to
  evidence.

#### Change history

Task and request details show the **Change history** card only to the super
admin (AUD-03); outbound order details have none. Each entry is one line of
fixed width: action, resulting state, actor and time, cut off with an ellipsis
when too long. Clicking an entry opens a dialog with the time, actor and "on
behalf of", the state change, the reason and, for edits, a table of changed
fields with old and new values.

### Files

**Files** has two tabs for admins, **Documents** (单据) at `#files` and
**Backup** (备份) at `#files/backup` (FILE-08).

- **Documents**: storage usage, one row of single-choice filters (category,
  state, linked record) that apply on change with no button, bulk deletion and
  the file table.
- **Backup**: a settings card with three selects that save on change: document
  storage cap, backup frequency (on change / daily / weekly) and backup storage
  cap. Each cap shows the space used. When a lower cap would clear files or
  delete backups, a confirmation names the count and size first; cancelling
  restores the previous choice.
- Below it the backup list, newest first: time, size (admins) and a download
  button. Admins get the `.sqlite` snapshot and a **Back up now** button;
  partners get a JSON file with their own data.

Partners see only the backup list, without tabs or the settings card.

### Database page

**Administration → Database** (`#database`, SUP-07) opens the stock lines
table. In Chinese the table selector shows `<Chinese name>（<SQLite name>）`,
for example `库存明细（stock_lines）`; in English it shows the SQLite name only.
Selecting a table or changing pages updates the address so the view can be
reopened. Each page shows the total row count and up to 50 rows in a data grid
(ADR-0007).

- **Grid.** The grid has a fixed header and a frozen row-number column.
  Dragging a column border resizes the column, and double-clicking it fits the
  column to its content. The browser remembers column widths for each table.
  Dragging the bottom border of a row changes its height, and a row made
  taller wraps its text. Empty tables still show their columns.
- **Cells** show the stored value on one line, foreign keys included, with no
  added names or links; NULL and empty strings are dimmed. Clicking a cell
  shows its full value under the grid, with JSON indented. No cell is
  editable.
- **Scrolling.** The grid is as tall and as wide as its content and has no
  scrollbars of its own; the page area scrolls in both directions. Both
  scrollbars are 10 px wide and hidden by default: the vertical one appears
  while the pointer is within 14 px of the page area's right edge, the
  horizontal one within 14 px of its bottom edge, and a scrollbar being
  dragged stays visible until the button is released. The column header sticks
  to the top of the page area and the row-number column to its left edge.
- **Width.** Unlike other pages, the content is not limited to a centred
  1200 px column: it starts 8 px from the page area's left edge and uses the
  full width.
- **Columns.** A row's own `id` column is hidden by default, because the other
  columns already name the row. A **Columns** menu above the grid hides or
  shows each column; the browser remembers the choice per table together with
  the widths.
- **Left out of the query**: password and session token hashes and private
  file storage keys.

### Open UI questions

- Overall visual direction (candidate: explore 2–3 directions with a design
  tool, see `docs/TODO.md`).
