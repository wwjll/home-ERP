import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import { z } from 'zod';
import { audit, records, stockLines } from '../schema.ts';
import type * as schema from '../schema.ts';
import type { PackedBox, ShipmentBatch } from '../schema.ts';

const items = z.array(z.object({ productId: z.string().min(1), quantity: z.int().positive() })).min(1);
const legacyOrder = z.looseObject({
  destination: z.string().default(''), inboundNumber: z.string().optional(), items,
  boxes: z.array(z.looseObject({
    id: z.uuid().optional(), items, sizeCm: z.string().default(''), weightKg: z.number().optional(), label: z.string().optional(),
    stockLineIds: z.never().optional(),
  })).min(1),
  batches: z.never().optional(),
});

// The old import titles explicitly say "YYYY/MM/DD 送仓". Creation time
// and delivery deadlines are independent of the actual shipment date.
function shipDate(title: string) {
  const match = title.match(/(\d{4})[./-](\d{1,2})[./-](\d{1,2})\s*送仓/u);
  return match && z.iso.date().safeParse([match[1], match[2].padStart(2, '0'), match[3].padStart(2, '0')].join('-')).data || undefined;
}

type Line = typeof stockLines.$inferSelect;
function allocate(id: string, details: z.infer<typeof legacyOrder>, lines: Line[]) {
  const remaining = new Map(details.items.map(item => [item.productId, item.quantity]));
  const splits = new Map<string, Line[]>();
  const mismatch = () => new Error('Cannot migrate outbound order ' + id + ': shipped stock and boxes do not match');
  if (remaining.size !== details.items.length) throw mismatch();
  const boxes: PackedBox[] = details.boxes.map(box => {
    const stockLineIds: string[] = [];
    if (new Set(box.items.map(item => item.productId)).size !== box.items.length) throw mismatch();
    for (const { productId, quantity } of box.items) {
      remaining.set(productId, (remaining.get(productId) ?? 0) - quantity);
      let left = quantity;
      for (const line of lines) {
        if (!left) break;
        if (line.productId !== productId || !line.quantity) continue;
        const take = Math.min(left, line.quantity);
        const parts = splits.get(line.id) ?? [];
        const part = { ...line, id: parts.length ? randomUUID() : line.id, quantity: take };
        parts.push(part);
        splits.set(line.id, parts);
        stockLineIds.push(part.id);
        line.quantity -= take;
        left -= take;
      }
      if (left) throw mismatch();
    }
    return { ...box, id: box.id ?? randomUUID(), stockLineIds };
  });
  if (lines.some(line => line.quantity) || [...remaining.values()].some(n => n) ||
      new Set(boxes.map(box => box.id)).size !== boxes.length) throw mismatch();
  return { boxes, splits };
}

// OUT-10: run after schema migrations. The original state is the upgrade
// marker. Never reserve available units or ship an already shipped unit again.
export async function migrateCompletedOrders(db: LibSQLDatabase<typeof schema>) {
  const legacy = and(eq(records.kind, 'outboundOrder'), eq(records.state, 'completed'));
  if (!await db.select({ id: records.id }).from(records).where(legacy).get()) return;
  await db.transaction(async tx => {
    const fragments = new Map<string, string[]>();
    for (const row of await tx.select().from(records).where(legacy)) {
      const input = legacyOrder.parse(row.details);
      const lines = await tx.select().from(stockLines).where(eq(stockLines.recordId, row.id))
        .orderBy(asc(stockLines.createdAt), asc(stockLines.id));
      if (lines.some(line => line.status !== 'shipped' || line.warehouseId !== row.warehouseId)) {
        throw new Error('Cannot migrate outbound order ' + row.id + ': unexpected stock status or warehouse');
      }
      const { boxes, splits } = allocate(row.id, input, lines);
      for (const [id, parts] of splits) {
        if (parts.length === 1) continue;
        await tx.update(stockLines).set({ quantity: parts[0].quantity }).where(eq(stockLines.id, id));
        await tx.insert(stockLines).values(parts.slice(1));
        fragments.set(id, parts.map(part => part.id));
      }
      const { inboundNumber, ...plan } = input;
      const batch: ShipmentBatch = {
        id: randomUUID(), createdAt: row.createdAt, date: shipDate(row.title), inboundNumber,
        boxes: boxes.map(({ stockLineIds: _ids, ...box }) => ({ ...box, status: 'completed' })),
      };
      await tx.update(records).set({ state: 'planned', details: { ...plan, boxes, batches: [batch] } })
        .where(eq(records.id, row.id));
      await tx.insert(audit).values({
        id: randomUUID(), channel: 'system', entity: row.kind, recordId: row.id, action: 'migrateShipment', time: Date.now(),
        payload: { changes: { state: { from: row.state, to: 'planned' } }, batchId: batch.id,
          boxes: boxes.map(({ id, stockLineIds }) => ({ id, stockLineIds })) },
      });
    }
    // Task settlement must still cover every unit of a formerly whole line.
    if (!fragments.size) return;
    for (const task of await tx.select().from(records).where(eq(records.kind, 'task'))) {
      const details = task.details;
      if (!('stockLineIds' in details) || !details.stockLineIds?.some(id => fragments.has(id))) continue;
      const stockLineIds = details.stockLineIds.flatMap(id => fragments.get(id) ?? [id]);
      await tx.update(records).set({ details: { ...details, stockLineIds } }).where(eq(records.id, task.id));
      await tx.insert(audit).values({
        id: randomUUID(), channel: 'system', entity: task.kind, recordId: task.id, action: 'migrateShipment', time: Date.now(),
        payload: { changes: { stockLineIds: { from: details.stockLineIds, to: stockLineIds } } },
      });
    }
  });
}
