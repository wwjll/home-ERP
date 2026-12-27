import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { BatchItem } from 'drizzle-orm/batch';
import { auditChange, auditUpdate, type Actor, type Database } from '../database.ts';
import { stockLines } from '../schema.ts';
import type { StockLine } from './shared.ts';

export type StockBatch = { db: Database; actor: Actor; statements: BatchItem<'sqlite'>[] };
export type Fragment = Pick<StockLine, 'quantity' | 'status' | 'notes' | 'settled' | 'settlementSheetId' | 'supplementId'>;

// The unchanged remainder keeps its identity. Keep the input order in the
// result so callers can bind movements and box contents to exact fragments.
export function splitStock(batch: StockBatch, line: StockLine, parts: Fragment[], action = 'edit') {
  const { db, actor, statements } = batch;
  if (!parts.length || parts.some(p => p.quantity < 1 || (p.status === 'disposed' && p.settled)) ||
      parts.reduce((sum, p) => sum + p.quantity, 0) !== line.quantity) throw new Error('Invalid stock split');
  const kept = parts.find(p => p.status === line.status && p.notes === line.notes && p.settled === line.settled) ?? parts[0];
  return parts.map(part => {
    const { quantity, status, notes, settled, settlementSheetId, supplementId } = part;
    const values = { quantity, status, notes, settled, settlementSheetId, supplementId };
    if (part === kept) {
      if ((Object.keys(values) as (keyof Fragment)[]).some(key => values[key] !== line[key])) {
        statements.push(db.update(stockLines).set(values).where(eq(stockLines.id, line.id)),
          auditUpdate(db, actor, 'stockLine', line.id, action, line, values));
      }
      return line.id;
    }
    const id = randomUUID();
    const row = { ...line, ...values, id };
    statements.push(db.insert(stockLines).values(row),
      auditChange(db, actor, 'stockLine', id, 'split', { splitFrom: line.id, ...row }));
    return id;
  });
}

export function markStock(batch: StockBatch, line: StockLine, quantity: number, sheetId: string | null) {
  const marked = { ...line, quantity, settled: true, settlementSheetId: sheetId };
  const parts = quantity < line.quantity ? [marked, { ...line, quantity: line.quantity - quantity }] : [marked];
  return splitStock(batch, line, parts, 'markStock')[0];
}
