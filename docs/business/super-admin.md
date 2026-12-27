# Super admin

> Part of the PRD ([`prd.md`](prd.md)): roles, permission matrix, legend and index.

| ID | Requirement | Priority | Source | Implementation |
|---|---|---|---|---|
| SUP-01 | The super admin has every admin right plus its own: managing admin accounts, editing any account alias, adding home warehouses and editing their addresses, importing past records (SUP-06), the database page (SUP-07) and the audit log (AUD-03). It has no override rights: records are edited only within their lifecycle, partner work is done by acting as the partner (SUP-04), and business records cannot be hard deleted. Selected audit entries and backups have explicit delete actions (AUD-02, BKP-05). | Must | Stated | Implemented |
| SUP-03 | There is exactly one super admin. It cannot be created, deactivated or demoted in the UI. | Must | Stated | Implemented |
| SUP-05 | Rights are defined in one capability table, returned to the browser with the signed-in user. | Must | Proposed | Implemented |
| SUP-06 | **Import entries.** While acting as a partner, the super admin can mark a new receipt, processing record or outbound order as an import of past data and give its original date (or time). The record and the stock lines it creates carry that date and an "Imported" tag; the audit log keeps the real entry time and the `import` mark. The import date does not set the ship date of a stock line (INV-01). Later actions on the record (for example completing its boxes) happen at their real time. Products have no import option: the catalog only lists which products exist. | Must | Stated | Implemented |
| SUP-07 | **Database page.** A super admin using their own account can browse the SQLite application tables under Administration. The page is read only and shows the column names and paginated rows of the current database. Cells show the values as they are stored, foreign keys included, with no added names or links. Each column can be hidden or shown; this is a display setting saved per table in the browser and does not change the database. The API restricts access to the same role and excludes authentication secrets. Layout: `../ui/style.md`, Database page. | Must | Stated | Implemented |

## Design

### Principles

1. **Every edit is audited** with old and new values (AUD-01).
2. **Invariants always hold.** No negative stock; available quantity =
   on hand − pending − boxed (INV-06).
3. **Audit entries cannot be edited.** The super admin may delete selected entries after confirmation (AUD-02).
4. **Data is changed on the business screens**, under their permissions. The
   database page edits nothing, and there is no **Edit** action outside a
   record's lifecycle.

### Permissions

`online/be/src/permissions.ts` maps each role to capabilities. `GET /auth/me`
returns `capabilities`, and the browser shows controls from that list. The
table holds the rights that differ between roles; rights all admins share, and
partner work, are checked by role (`requireAdmin` and `requirePartner` in
`online/be/src/operations/shared.ts`).

| Capability | Super admin | Admin | Partner |
|---|---|---|---|
| `accounts.admins`: create and manage admin accounts | Yes | No | No |
| `accounts.edit`: edit account aliases | All accounts | Partners | No |
| `warehouses.edit`: add home warehouses and edit their addresses | Yes | No | No |
| `actAs`: act as a partner | Yes | Yes | No |
| `records.import`: mark new records as imports of past data (SUP-06) | Yes | No | No |
| `database.read`: browse the application tables (SUP-07) | Yes | No | No |
| `audit.read`: read the audit log (AUD-03) | Yes | No | No |
| `audit.manage`: download and delete selected log entries | Yes | No | No |
| `backups.manage`: download and delete database snapshots | Yes | No | No |

Custom fields follow CF-02 to CF-12; admins and the super admin share those
rights. Acting as a partner is described in
[`acting-as-partner.md`](acting-as-partner.md#design).

### Screens

Account aliases, admin accounts and home warehouses are edited on
**Accounts**. The database page is under **Administration → Database**
(`../ui/style.md`, Database page).

### Not planned

- Changing an account's role (admin ↔ partner) and reassigning a warehouse to
  another partner: both move the warehouse link and need their own rules.
- Changing a username (AUTH-09).
