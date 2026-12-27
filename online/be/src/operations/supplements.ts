import { randomUUID } from 'node:crypto';
import { and, asc, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { auditChange, auditUpdate } from '../database.ts';
import { fail } from '../errors.ts';
import { settlementSupplements as supplements, stockLines, supplementMovements } from '../schema.ts';
import { countInput, quantityInput, type StockLine } from './shared.ts';
import { markStock, splitStock, type Fragment, type StockBatch } from './stock-batch.ts';

type Supplement = typeof supplements.$inferSelect;
type Kind = typeof supplementMovements.$inferSelect.kind;
export const confirmationInput = z.object({
  kind: z.enum(['dispose', 'restore']), quantity: quantityInput, matched: countInput,
}).strict().optional();
type Confirmation = z.infer<typeof confirmationInput>;

function checkPreview(confirmation: Confirmation, kind: 'dispose' | 'restore', quantity: number, matched: number) {
  if (confirmation?.kind !== kind || confirmation.quantity !== quantity || confirmation.matched !== matched) {
    fail(409, 'Supplement preview changed');
  }
}

// Only mutate the in-memory snapshot used by this write. Persist the delta,
// the business movement and its audit entry together with the stock split.
export function movement(batch: StockBatch, supplement: Supplement, kind: Kind, quantity: number, stockLineId: string | null) {
  const { db, actor, statements } = batch;
  const event = { id: randomUUID(), supplementId: supplement.id, kind, quantity, stockLineId, createdAt: Date.now(), createdBy: actor.id };
  if (kind !== 'restoreUnsettled') {
    const remaining = supplement.remaining - quantity;
    statements.push(db.update(supplements).set({ remaining }).where(eq(supplements.id, supplement.id)),
      auditUpdate(db, actor, 'supplement', supplement.id, kind, supplement, { remaining }, { stockLineId, quantity }));
    supplement.remaining = remaining;
  }
  statements.push(db.insert(supplementMovements).values(event),
    auditChange(db, actor, 'supplementMovement', event.id, kind, event));
}

async function dispose(batch: StockBatch, line: StockLine, quantity: number, notes: string, confirmation: Confirmation) {
  const { db, actor, statements } = batch;
  if (!notes.trim()) fail(400, 'A disposal note is required');
  const { warehouseId, productId } = line;
  const supplement: Supplement = {
    id: randomUUID(), warehouseId, productId, sheetId: line.settlementSheetId, sourceLineId: line.id,
    quantity, remaining: quantity, notes, createdBy: actor.id, createdAt: Date.now(),
  };
  statements.push(db.insert(supplements).values({ ...supplement }),
    auditChange(db, actor, 'supplement', supplement.id, 'create', { ...supplement }));
  const candidates = await db.select().from(stockLines).where(and(eq(stockLines.warehouseId, warehouseId),
    eq(stockLines.productId, productId), eq(stockLines.status, 'available'), eq(stockLines.settled, false)))
    .orderBy(asc(stockLines.createdAt), asc(stockLines.id));
  for (const target of candidates) {
    if (!supplement.remaining) break;
    const take = Math.min(target.quantity, supplement.remaining);
    movement(batch, supplement, 'offset', take, markStock(batch, target, take, supplement.sheetId));
  }
  checkPreview(confirmation, 'dispose', quantity, quantity - supplement.remaining);
  return supplement.id;
}

type Change = Pick<Fragment, 'status' | 'notes' | 'quantity'>;

// A single disposal can have several different notes. All fragments retain
// the same supplement ID so partial restoration can only use its own balance.
export async function editStock(batch: StockBatch, line: StockLine, changes: Change[], confirmation: Confirmation, processingNote?: string) {
  const { db } = batch;
  const discarded = changes.filter(p => p.status === 'disposed' && line.status !== 'disposed');
  const total = (parts: Change[]) => parts.reduce((n, p) => n + p.quantity, 0);
  const restoring = line.status === 'disposed' ? total(changes.filter(p => p.status === 'available')) : 0;
  let supplementId = line.supplementId;
  let original: Supplement | undefined;
  let toRestore = 0;
  if (processingNote === undefined && discarded.some(p => !p.notes.trim())) fail(400, 'A disposal note is required');
  if (discarded.length && line.settled) {
    const reason = processingNote ?? [...new Set(discarded.map(p => p.notes))].join('\n');
    supplementId = await dispose(batch, line, total(discarded), reason, confirmation);
  } else if (restoring && supplementId) {
    original = await db.select().from(supplements).where(and(eq(supplements.id, supplementId),
      eq(supplements.warehouseId, line.warehouseId), eq(supplements.productId, line.productId))).get();
    if (!original) fail(409, 'Supplement not found');
    toRestore = Math.min(restoring, original.remaining);
    checkPreview(confirmation, 'restore', restoring, toRestore);
  } else if (confirmation) fail(409, 'Supplement preview changed');

  const parts: Fragment[] = [];
  const apply = new Map<Fragment, { supplement: Supplement; kind: Kind }>();
  const queue = !line.settled && processingNote !== undefined && changes.some(p => p.status === 'available')
    ? await db.select().from(supplements).where(and(eq(supplements.warehouseId, line.warehouseId),
      eq(supplements.productId, line.productId), gt(supplements.remaining, 0)))
      .orderBy(asc(supplements.createdAt), sql`${supplements}.rowid`) : [];
  for (const change of changes) {
    const part = { ...line, ...change };
    if (part.status === 'disposed') {
      parts.push({ ...part, settled: false, settlementSheetId: null, supplementId });
      continue;
    }
    part.supplementId = null;
    function transfer(supplement: Supplement, quantity: number, kind: Kind) {
      const fragment = { ...part, quantity, settled: true, settlementSheetId: supplement.sheetId };
      parts.push(fragment);
      apply.set(fragment, { supplement, kind });
      part.quantity -= quantity;
    }
    if (original && part.status === 'available') {
      const take = Math.min(part.quantity, toRestore);
      if (take) transfer(original, take, 'restoreSettled');
      toRestore -= take;
      if (part.quantity) apply.set(part, { supplement: original, kind: 'restoreUnsettled' });
    } else if (part.status === 'available') {
      for (const supplement of queue) {
        if (!part.quantity) break;
        transfer(supplement, Math.min(supplement.remaining, part.quantity), 'offset');
      }
    }
    if (part.quantity) parts.push(part);
  }
  const ids = splitStock(batch, line, parts);
  parts.forEach((part, index) => {
    const event = apply.get(part);
    if (event) movement(batch, event.supplement, event.kind, part.quantity, ids[index]);
  });
  return parts.map((part, index) => ({ ...part, id: ids[index] }));
}
