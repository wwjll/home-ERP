import { and, asc, desc, eq, gt, inArray } from 'drizzle-orm';
import { auditUpdate } from '../database.ts';
import { fail } from '../errors.ts';
import { records, settlementItems, settlementSheets, settlementSupplements, stockLines } from '../schema.ts';
import { markStock, splitStock, type StockBatch } from './stock-batch.ts';
import { movement } from './supplements.ts';

type Sheet = typeof settlementSheets.$inferSelect;

export async function allocate(batch: StockBatch, sheet: Sheet) {
  const { db, actor, statements } = batch;
  const items = await db.select().from(settlementItems).where(eq(settlementItems.sheetId, sheet.id));
  // Only older sheets have a single pool, consumed in shipped-first order.
  const needed = new Map(items.map(item => [item.productId, {
    available: item.availableQuantity, shipped: item.shippedQuantity, total: item.quantity,
  }]));
  const candidates = await db.select().from(stockLines).where(and(
    eq(stockLines.warehouseId, sheet.warehouseId), inArray(stockLines.productId, [...needed.keys()]),
    eq(stockLines.settled, false), inArray(stockLines.status, ['available', 'shipped']),
  )).orderBy(desc(eq(stockLines.status, 'shipped')), asc(stockLines.createdAt), asc(stockLines.id));
  const splits = new Map<string, Map<string, string>>();
  for (const line of candidates) {
    if (line.status !== 'available' && line.status !== 'shipped') continue;
    const left = needed.get(line.productId)!;
    const quota = left[line.status];
    const take = Math.min(quota ?? left.total, line.quantity);
    if (!take) continue;
    const id = markStock(batch, line, take, sheet.id);
    left.total -= take;
    if (quota !== null) left[line.status] = quota - take;
    if (line.recordId && line.status === 'shipped' && id !== line.id) {
      if (!splits.has(line.recordId)) splits.set(line.recordId, new Map());
      splits.get(line.recordId)!.set(line.id, id);
    }
  }
  if (!items.length) fail(409, 'Quantity exceeds reference');
  for (const left of needed.values()) {
    if (left.total || left.available || left.shipped) {
      fail(409, left.available === null ? 'Quantity exceeds reference' : 'Quantity exceeds status limit');
    }
  }

  // A future box return must include both sides of every shipped split.
  for (const [recordId, additions] of splits) {
    const record = await db.select().from(records).where(and(eq(records.id, recordId), eq(records.warehouseId, sheet.warehouseId))).get();
    if (!record) fail(409, 'Stock no longer matches this box');
    const details = structuredClone(record.details);
    for (const box of details.boxes) {
      for (const source of [...box.stockLineIds]) {
        const id = additions.get(source);
        if (id) {
          box.stockLineIds.push(id);
          additions.delete(source);
        }
      }
    }
    if (additions.size) fail(409, 'Stock no longer matches this box');
    const update = { details, updatedAt: Math.max(Date.now(), record.updatedAt + 1) };
    statements.push(db.update(records).set(update).where(eq(records.id, recordId)),
      auditUpdate(db, actor, 'record', recordId, 'split', record, update, { sheetId: sheet.id }));
  }
}

export async function release(batch: StockBatch, sheet: Sheet) {
  const { db } = batch;
  const marked = await db.select().from(stockLines).where(eq(stockLines.settlementSheetId, sheet.id));
  for (const line of marked) splitStock(batch, line, [{ ...line, settled: false, settlementSheetId: null }], 'releaseStock');
  const open = await db.select().from(settlementSupplements).where(and(
    eq(settlementSupplements.sheetId, sheet.id), gt(settlementSupplements.remaining, 0)));
  for (const supplement of open) movement(batch, supplement, 'cancel', supplement.remaining, null);
}
