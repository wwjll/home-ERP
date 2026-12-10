# Data

Business data mapped from the Notion **Business** pages, for the first real
deployment. On 2026-12-08 it replaced the earlier sample data and is now also
the test data set. Sign-in names and passwords are kept simple for testing.

Records are applied in file order. Each one is marked as an import and keeps
its original date (see Field changes 1). `npm run seed` loads this folder;
see Loading.

## Files

| File | Contents |
|---|---|
| `accounts.json` | Owner `admin` (super admin), admin `zp`, partner `mike.w` with 3 home warehouse addresses (`addresses`). All addresses are in Canada. |
| `products.json` | 17 product codes: 7 in category `Machine` (呼吸机: RS02, Y101W, Y105W, Y203W, YK006S, ZY1JW, ZY1SW) and 10 in `Mask`, each with `modified_time`: when the product was created. |
| `inventory.json` | 19 receipts and 19 processing entries, including five pairs inferred from the planned boxes for the test data. |
| `records.json` | Order column `Inbound number`, completed shipments A and B, and the submitted order `计划送仓` awaiting shipment. |

`"warehouse": "mike.w"` means Mike.W's first home warehouse: the first entry
in `addresses` (5020 Delaware Drive, Mississauga).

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
| 已送仓 · 入库单号 | Order custom column `Inbound number` | Matches. |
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

## Loading

Run `npm run seed -- --reset` with `RELAXED_PASSWORDS=1` in `.env`. That
setting is for testing only: it lets sign-in names have 2 characters and
passwords 1 (`zp`, `admin`, `zp001`, `123456`). Without it the app keeps the
production minimums of 3 and 8, and the seed rejects these accounts.

## Open questions

Which commercial warehouse received each of batches A and B? The known
destinations are 7200 Hopcott Rd, Dock 4, Delta, BC V4G 1B6 and
1865 Meyerside Dr, Mississauga, ON L5T 1G6.

Resolved on 2026-12-08: products have no name and category is optional; all
codes use `Mask`. On 2026-12-10 the 7 machine codes changed to `Machine` (呼吸机). All home warehouses are in Canada. Admins never own a home
warehouse, so the old multiple-roles change (owner as partner) and
self-approval (PTN-04) are withdrawn. Warehouse addresses are structured
(PTN-05). Accounts do not record commercial warehouses: an outbound order's
destination names the commercial warehouse it ships to. `modified_time` is
the product's creation time. Test passwords stay simple.
