# Super admin: full data-correction rights

> Status: **Accepted** (2026-12-04). Phases 1 and 5 implemented; phases 2–4
> pending.
> One question is still open (§7).

## 1. Context

The owner asked that the super admin hold every data-modification right and
reach every operation screen.

Before this design the role `superAdmin` (created by `npm run owner`) was an
admin plus one extra right: creating and managing admin accounts. `isAdmin` is
`role !== 'partner'` (`apps/api/src/database.ts`), so every other check treated
the super admin as an admin.

Some data could not be corrected by anyone, because the API only created
records or moved them forward through their lifecycle:

| Data | Missing |
|---|---|
| Products | Edit, deactivate |
| Stock lines | Correct quantities |
| Receipts | Edit or void after recording |
| Outbound orders | Edit after draft |
| Tasks and requests | Edit after submission or approval |
| Warehouses | Edit address (PTN-05); reassign to another partner |
| Accounts | Edit alias (AUTH-09) |
| Settlement lines | Correct an amount, currency or warehouse |
| Custom fields | Rename, change scope or visibility, field lock (CF-04, CF-05) |

## 2. Owner decisions (2026-12-04)

1. **Everything above is editable by the super admin at every stage.** Record
   states do not lock data for the super admin: a completed order, an approved
   request or a settled line is edited directly, with no reopen step.
2. **Admins keep LCK-03**: an admin may still unlock a final record with a
   reason. This is not restricted to the super admin.
3. **Acting as a partner**: the super admin **and admins** can switch to a
   partner's view and act on the partner's behalf (§4.3).
4. **One super admin** for now. The super admin cannot be deactivated, demoted
   or created from the UI.
5. **Admins never own a warehouse** (2026-12-08). The dual role (old PTN-03)
   is gone; partner work is done by acting as the partner, entered from
   the **Act as a partner** tab of **Accounts**. Admins and the super admin
   create and edit shipping plans and arrange shipment batches only while
   acting as the partner. Completing boxes and returning completed boxes
   happen in their own name (OUT-07, confirmed 2026-12-11).
6. **Audit log is super admin only** (2026-12-11). The `audit.read`
   capability belongs to the super admin alone; the Audit log page and the
   record change history follow it (AUD-03).

## 3. Principles

1. **Every edit is audited** with old and new values (AUD-01). Super admin
   edits outside the normal lifecycle use the audit action `override`. A
   reason is optional, because states do not lock data for the super admin.
2. **Invariants still hold.** No negative stock; available quantity =
   on hand − pending − boxed (INV-06). Editing an order's lines or a receipt's
   quantity recalculates the stock effect of that record in the same atomic
   batch; an edit that would break an invariant is rejected with an
   explanation.
3. **Settlement history stays traceable.** An edited settlement line keeps its
   old values in the audit log; statements already marked paid show that the
   line changed after payment.
4. **The audit log stays append-only** (AUD-02), even for the super admin.
5. **Capabilities, not role checks.** Rights come from one capability table so
   the browser and API agree.

## 4. Design

### 4.1 Permissions

`apps/api/src/permissions.ts` maps each role to capabilities. `GET /auth/me`
returns `capabilities`, and the browser shows controls from that list.

| Capability | Super admin | Admin | Partner |
|---|---|---|---|
| `accounts.admins`: create and manage admin accounts | Yes | No | No |
| `accounts.edit`: edit account aliases | All accounts | Partners | No |
| `products.edit`: edit products | Yes | Yes | No |
| `warehouses.edit`: edit warehouse address | Yes | No | No |
| `records.override`: edit any record in any state (phase 2) | Yes | No | No |
| `stock.adjust`: stock corrections (phase 3) | Yes | No | No |
| `settlement.edit`: edit settlement lines (phase 4) | Yes | No | No |
| `actAs`: act as a partner | Yes | Yes | No |
| `database.read` (browse application tables) | Yes | No | No |

Only implemented capabilities are in the table in code. Custom fields follow
CF-02 to CF-12; admins and the super admin share those rights.

### 4.2 Screens

- **Administration → Database** (`#database`, SUP-07; menu name
  shortened from "Database tables" / 数据库表 to Database / 数据库 on 2026-12-15) opens the
  stock lines table. In Chinese the table selector shows
  `<Chinese name>（<SQLite name>）`, for example `库存明细（stock_lines）`;
  in English it shows the SQLite name only. Selecting a
  table or changing pages updates the address so the view can be reopened.
  Each page shows the total row count and up to 50 rows in a data grid
  (ADR-0007). The grid has a fixed header and a frozen row-number column.
  Dragging a column border resizes the column, and double-clicking it fits
  the column to its content. The browser remembers column widths for each
  table. Dragging the bottom border of a row changes its height, and a row
  made taller wraps its text. Cells show values on one line, and NULL and
  empty strings are dimmed. Clicking a cell shows its full value under the
  grid, with JSON indented. Empty tables still show their columns.
  Every cell shows the value exactly as stored in the database, foreign
  keys included, with no added names, name columns or links (decided
  2026-12-15). The grid is as tall and as wide as its content and has no
  scrollbars of its own; the page area scrolls in both directions, so the
  vertical scrollbar sits at its far right and the horizontal one along
  its bottom, outside the grid. Both are 10px wide and hidden by default:
  the vertical one appears while the pointer is within 14px of the page
  area's right edge, the horizontal one within 14px of its bottom edge,
  and a scrollbar being dragged stays visible until the button is
  released. The column header sticks to the top of the page area and the
  row-number column to its left edge while scrolling. Unlike other pages,
  the content is not limited to a centred 1200px column: it starts 8px
  from the page area's left edge and uses the full width (decided
  2026-12-16). A row's own `id` column is
  hidden by default, because the other columns already name the row. A
  **Columns** menu above the grid hides or shows each column; the browser
  remembers the choice per table together with the widths, and the
  database itself is unchanged. Password
  and session token hashes and private file storage keys are excluded from
  the query. The viewer reads the application schema and the current
  database.

- **Editing in the database grid** (SUP-08): double-clicking an editable
  cell opens an editor, and Enter or leaving the cell saves. In stock line
  notes, Shift+Enter starts a new line. Escape cancels. Editable column
  headers carry a pencil mark. Each column saves through the existing API:

  | Table | Columns | API |
  |---|---|---|
  | `products` | `code`, `category`, `category_zh` | `PATCH /products/:id` |
  | `warehouses` | `street1`, `street2`, `city`, `region`, `postal_code` | `PATCH /warehouses/:id` (name, location and country are derived) |
  | `users` | `alias`, `active` (not on the super admin row) | `PATCH /people/:id` |
  | `stock_lines` | `notes`, `settled`, `multiple_returns` | `PATCH /stock-lines/:id` |
  | `order_field_values` | `value` (empty removes the value) | `PUT /records/:id/fields` |

  The `settings` table is read-only here since 2026-12-17; the storage caps
  and backup frequency are set on Files · Backup, which confirms deletions.

  After a save the grid reloads the current page, so derived and normalized
  values show at once. A rejected edit restores the old value and shows the
  API error above the grid. Record titles and notes wait for record overrides
  (phase 2), and custom field names wait for CF-04.

- Edit controls live on the existing screens, next to the data: product edit
  on the product catalog, account and warehouse edit on people and
  warehouses, and an **Edit** action on every record detail page in every
  state (phase 2).
- **Corrections** (super admin only, under Manage, phase 3): stock
  corrections with a preview of the resulting quantities, and a list of all
  overrides linking to the audit log.

### 4.3 Acting as a partner (phase 5, implemented)

- The **Act as a partner** tab of the **Accounts** page (`#people/acting`)
  lists each active partner with **Act as**. While active, a
  banner shows "Acting as <alias>" with **Return to my account**.
- The session stores the partner (`sessions.acting_as`). The API resolves the
  request actor to the partner, so every permission and scope check is the
  partner's; the signed-in admin travels along as `operator`. Starting needs
  the `actAs` capability of the signed-in admin; the partner must be active
  and own a warehouse.
- The audit log stores both (`actor` = admin, `on_behalf_of` = partner) and
  the audit screen shows "<admin> for <partner>". Starting and stopping are
  audited (`actAs`, `stopActing` on the partner's user entry).
- Acting as a partner never grants more than the partner has; admin-only
  screens are hidden while active. Preferences, password and sessions in My
  account stay the admin's own. Signing out ends acting.

### 4.4 Data model

- Products gain `active` (deactivate instead of delete, phase 3).
- Audit entries gain `on_behalf_of`; sessions gain `acting_as` (phase 5).
- Stock corrections change stock lines (`stock_lines`) and are audited
  `stockLine` entries with before and after quantities; no separate table
  unless reporting needs one.

## 5. Phases

1. **Done**: capability table, `capabilities` on `/auth/me`, edit products,
   edit account aliases, edit warehouse address.
2. Record overrides: edit outbound orders, tasks, requests and receipts in any
   state, recalculating stock and settlement effects.
3. Stock corrections and the Corrections screen; product deactivation.
4. Settlement line edits.
5. **Done**: acting as a partner.

Each phase updates the PRD, `prototypes/ui-v01/js/machines.js` and the
interaction documentation before code.

## 6. Deferred

- Changing an account's role (admin ↔ partner) and reassigning a warehouse to
  another partner: both move the warehouse link and need their own rules.
- Usernames stay fixed (AUTH-09).

## 7. Open question

1. Void only, or also allow hard delete of a record created by mistake (for
   example a record with no stock or settlement effect)?
