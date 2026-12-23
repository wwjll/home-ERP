import { randomUUID } from 'node:crypto';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../database.ts';
import { fail } from '../errors.ts';
import { stockLines } from '../schema.ts';
import type { Box, OrderLine, PackedBox } from '../schema.ts';
import { idInput, optionalText } from '../validation.ts';
import { quantityInput, splitLine } from './shared.ts';
import type { StockLine } from './shared.ts';

// OUT-06: a size is empty or three positive numbers in cm, stored as L×W×H.
const sizeSides = (value: string) => value.split(/\s*[×xX*]\s*/).map(Number);
const sizeInput = optionalText(40)
  .refine(value => !value || (sizeSides(value).length === 3 && sizeSides(value).every(side => Number.isFinite(side) && side > 0 && side <= 500)),
    'Enter the size as length, width and height in cm')
  .transform(value => value && sizeSides(value).join('×'));

export const boxInput = z.object({
  items: z.array(z.object({ productId: idInput, quantity: quantityInput })).min(1).max(50)
    .refine(items => new Set(items.map(item => item.productId)).size === items.length, 'Add each product to a box once'),
  sizeCm: sizeInput, weightKg: z.number().positive().max(1000).optional(),
  label: optionalText(200).transform(value => value || undefined),
}).strict();

export function orderTotals(boxes: Box[]): OrderLine[] {
  const totals = new Map<string, number>();
  for (const box of boxes) {
    for (const { productId, quantity } of box.items) totals.set(productId, (totals.get(productId) ?? 0) + quantity);
  }
  return Array.from(totals, ([productId, quantity]) => ({ productId, quantity }));
}

type Order = { id: string; warehouseId: string };
export type StockChange = ReturnType<typeof splitLine>['statements'][number];

// A box owns exact stock fragments. Matching by product alone would let two boxes
// with the same SKU swap receipt, settlement or multiple-return information.
export async function boxLines(db: Database, order: Order, box: PackedBox, status: 'boxed' | 'shipped') {
  const lines = await db.select().from(stockLines).where(and(
    eq(stockLines.warehouseId, order.warehouseId), eq(stockLines.recordId, order.id),
    eq(stockLines.status, status), inArray(stockLines.id, box.stockLineIds),
  )).orderBy(asc(stockLines.createdAt), asc(stockLines.id));
  const remaining = new Map(box.items.map(item => [item.productId, item.quantity]));
  for (const line of lines) remaining.set(line.productId, (remaining.get(line.productId) ?? 0) - line.quantity);
  if (lines.length !== box.stockLineIds.length || [...remaining.values()].some(n => n !== 0)) {
    fail(409, 'Stock no longer matches this box');
  }
  return lines;
}

export async function moveBox(db: Database, order: Order, box: PackedBox, target: 'shipped' | 'boxed' | 'available') {
  await boxLines(db, order, box, target === 'boxed' ? 'shipped' : 'boxed');
  return [db.update(stockLines).set({ status: target, recordId: target === 'available' ? null : order.id })
    .where(inArray(stockLines.id, box.stockLineIds))];
}

// Plan every split against the remaining quantities in memory. The caller commits
// the stock changes together with the record and audit entry in a single batch.
export async function packBoxes(db: Database, order: Order, input: Box[], replacing?: PackedBox) {
  const productIds = orderTotals(input).map(item => item.productId);
  const available = await db.select().from(stockLines).where(and(
    eq(stockLines.warehouseId, order.warehouseId), eq(stockLines.status, 'available'),
    inArray(stockLines.productId, productIds),
  )).orderBy(asc(stockLines.createdAt), asc(stockLines.id));
  const previous = replacing ? await boxLines(db, order, replacing, 'boxed') : [];
  const pool = new Map<string, StockLine[]>();
  for (const line of [...previous, ...available]) {
    const group = pool.get(line.productId) ?? [];
    group.push(line);
    pool.set(line.productId, group);
  }
  const statements: StockChange[] = [];
  const boxes: PackedBox[] = [];
  for (const box of input) {
    const stockLineIds: string[] = [];
    for (const item of box.items) {
      let left = item.quantity;
      for (const line of pool.get(item.productId) ?? []) {
        if (!left) break;
        if (!line.quantity) continue;
        const take = Math.min(left, line.quantity);
        const part = splitLine(db, line, take, { status: 'boxed', recordId: order.id });
        statements.push(...part.statements);
        stockLineIds.push(part.id);
        line.quantity -= take;
        left -= take;
      }
      if (left) fail(409, 'Not enough available stock for this box');
    }
    boxes.push({ ...box, id: replacing?.id ?? randomUUID(), stockLineIds });
  }
  for (const line of previous) {
    if (line.quantity) statements.push(db.update(stockLines).set({ status: 'available', recordId: null }).where(eq(stockLines.id, line.id)));
  }
  return { boxes, statements };
}
