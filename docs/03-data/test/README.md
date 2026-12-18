# Data

Business data mapped from the Notion **Business** pages, for the first real
deployment. On 2026-12-08 it replaced the earlier sample data and is now also
the test data set. Sign-in names and passwords are kept simple for testing.

Since 2026-12-17 the folder holds one JSON file per database table (DEV-03),
written by **Save current data** on the floating debug panel. Earlier
it held business-level files (`accounts.json`, `products.json`,
`inventory.json`, `records.json`) that the seed replayed through the API;
the sections below still describe the data they produced. `npm run seed`
loads this folder; see Loading.

## Files

Each file is named after its table (`users.json`, `warehouses.json`,
`products.json`, `receipts.json`, `stock_processing.json`,
`stock_lines.json`, `records.json`, `audit.json`, …) and holds an array of
rows, one per line, with the column names and values as stored: ids,
timestamps in milliseconds, booleans as `0`/`1` and JSON columns as text.
`users.json` holds password hashes, not passwords. Sign-in sessions,
pending email codes and links, and the migration log are never saved.

As saved on 2026-12-17: owner `admin` (super admin), admin `zp`, partners
`mike.w` (home warehouses in Mississauga and Vancouver) and `lily.c`
(Richmond, BC); 17 products, 7 in category `Machine` (呼吸机: RS02, Y101W,
Y105W, Y203W, YK006S, ZY1JW, ZY1SW) and 10 in `Mask`; 26 receipts, 24
processing entries, 51 stock lines; 8 records: Mike.W's completed shipments
A and B and shipping plan `计划送仓`, Lily.C's two completed shipments and
shipping plan, and one task with linked stock.

## Sources

| Notion page | Data source | Used |
|---|---|---|
| 翻新记录 | `2026-10-02` | 12 models; 1 empty row skipped |
| 出入库 | `已送仓（2026.11.26）` | 10 boxes in 2 shipments |
| 出入库 | `计划送仓` | 18 packed boxes (F5, F5A+, FX, N5+, P2) awaiting shipment in one order |
| 出入库 | `面罩` | Skipped: the table is out of date |
| Temu 下单 | | Not mapped |

A shipment with a date in its title has been delivered. `计划送仓` lists
shipments that have not been sent yet.

## Mapping

| Notion | App | Status |
|---|---|---|
| 型号 | Product code | Matches. RS02, Y101W, Y105W, Y203W, YK006S, ZY1JW and ZY1SW have category `Machine` (呼吸机), the rest `Mask`. `modified_time` is the creation time (field change 6). |
| 翻新记录 · 数量 | Receipt, then processing to `Available` with steps inspect, package, label | Matches. |
| 翻新记录 · 坏 | `Disposed` in processing | Matches (field change 3). |
| 已送仓 · one row per box (quantity, 尺寸, 重量) | Outbound order with one **Box** per row | Matches (field change 2). Box count is the number of boxes, not a separate column. |
| 已送仓 · 入库单号 | Fixed field **Inbound number** of the order (`inboundNumber`, CF-10; a custom column before 2026-12-15) | Matches. |
| 已送仓 · 送仓批次 (date) | Order title; import date | Matches with field change 1. |
| 已送仓 · 标签 (箱唛 PDF) | Label filename per box and order attachment | The seed imports each filename. Upload the corresponding PDF to the order to make the filename a download link. |
| 已送仓 · 已送仓完成 | Order state `Completed` | Matches. |
| 计划送仓 · one row per box | Submitted outbound order `计划送仓` with one **Box** per row | Matches with field change 2. 入库单号, 送仓批次, 标签 and 文本 are empty in Notion, so the order has no inbound number, no labels and one batch. |

## Field changes

Changes 1, 2, 3, 5 and 6 are covered. Change 4 is still open.

1. **Import entries.** The owner can mark a receipt, processing record or
   outbound order, or a product, as an import and set its original date
   (SUP-06). Only the super admin can, also while acting as a partner. The
   audit log records the real entry time and the `import` mark.
2. **Boxes on outbound orders** (OUT-03, OUT-06): each box has its own
   items, size (cm), weight (kg) and an optional label file. Item totals
   are the sum of the boxes. Labels attach to the order and match each
   box by filename. The source data contains filenames only.
3. **Disposed in processing** (INV-03): processing takes a `disposed`
   quantity, so damaged units leave `Pending` without becoming `Available`.
4. **Receipt tracking number** (RCV-02): defined as optional in the PRD but
   not stored yet. Carrier, condition and order reference from RCV-02 are
   also not stored yet.
5. **Account field names** (PTN-05): `accounts.json` lists home warehouses
   as `addresses` with `street` and `unit`; the seed maps them to the app's
   `warehouses` with `street1` and `street2`.
6. **Product creation time**: `modified_time` is the time the product was
   created, in Unix seconds (`1796101200` is 2026-12-01 00:00 Toronto
   time). Products store it as their creation time (CAT-02), and the seed
   loads it as the product's import date (field change 1).

Not needed now: an opening-balance receipt kind, a ship date field (the
title carries it), a box count column, product identifier types and
per-piece rewards. Task rewards are negotiated and may mix a batch price
with a per-piece price, so they stay a single agreed amount.

## Imported history

The two shipments need stock before they can be completed, so
`inventory.json` adds receipts of 140 F5A+ and 284 P2 marked "Imported
history", processed to `Available`. Mike.W, or an admin acting as Mike.W
(PTN-03), then submits each order, and an admin completes it.

For the test data, the 18 boxes in `计划送仓` represent stock already on
hand at Mike.W's first home warehouse. Summing their contents gives
165 F5, 31 F5A+, 86 FX, 144 N5+ and 263 P2 (689 units). Five fixture
receipts and their processing entries use the last plan entry date,
2026-12-07, as the stock snapshot date. Their notes distinguish these
inferred quantities from documented receipts. The seed submits the order
to record the 18 packed boxes awaiting shipment. Across those five product
codes, inventory shows 689 units on hand, 689 boxed and zero available.

## Lily.C

Lily.C's data is made up for testing (added 2026-12-14); every note starts
with `模拟数据`. Her home warehouse is 8100 Granville Ave, Richmond, BC, and
her orders ship to a commercial warehouse in Vancouver (1350 E Kent Ave N,
Vancouver, BC V5X 2Y2, also made up). Receipts are dated from 2026-07-15 to
2026-12-12 and cover all four kinds; P2 15 (return) and NT3 4 stay
`Pending`. Shipments `Lily 批次 1` (2026-08-05, 3 boxes) and `Lily 批次 2`
(2026-10-28, 2 boxes) are completed, and `Lily 计划送仓` holds 4 boxes (69
units), one without a weight. Her stock ends at 143 on hand: 19 pending,
55 available and 69 boxed.

## Loading

Run `npm run seed -- --reset`, or **Reset** on the debug panel. The seed
deletes the database, lets the migrations create the tables and inserts
every table file as it is. Columns a table no longer has are skipped and new
columns take their defaults; after a migration that renames or reshapes a
column, check the data and save again. Files that match no table are
reported and ignored.

Sign-ins: `admin`/`admin`, `zp`/`zp001`, `mike.w`/`123456`,
`lily.c`/`123456`. They are shorter than the production minimums of 3 and 8
characters, so the test environment needs `RELAXED_PASSWORDS=1` in `.env`,
which is for testing only.

To change the data, edit it in the app and press **Save current data**, or
edit the table files by hand and reset.

## Open questions

None at present.

Resolved on 2026-12-15: Mike.W's GTA (Mississauga) warehouse ships to
1865 Meyerside Dr, Mississauga, ON L5T 1G6, so batches A and B and
`计划送仓` name it as their destination. 7200 Hopcott Rd, Dock 4, Delta, BC
V4G 1B6 is not used in the data.

Resolved on 2026-12-08: products have no name and category is optional; all
codes use `Mask`. On 2026-12-10 the 7 machine codes changed to `Machine` (呼吸机). All home warehouses are in Canada. Admins never own a home
warehouse, so the old multiple-roles change (owner as partner) and
self-approval (PTN-04) are withdrawn. Warehouse addresses are structured
(PTN-05). Accounts do not record commercial warehouses: an outbound order's
destination names the commercial warehouse it ships to. `modified_time` is
the product's creation time. Test passwords stay simple.
