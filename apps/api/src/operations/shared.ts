import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { formatAddress, homeName } from '../address.ts';
import type { HomeAddress } from '../address.ts';
import { isAdmin, signedInUser } from '../database.ts';
import type { Actor, Database } from '../database.ts';
import { fail } from '../errors.ts';
import { can } from '../permissions.ts';
import { records, stockLines, warehouses } from '../schema.ts';

export type RecordRow = typeof records.$inferSelect;
export const isFinal = (record: RecordRow) => ['completed', 'cancelled', 'approved', 'rejected', 'withdrawn'].includes(record.state);
export function visibleRecord(actor: Actor, record: RecordRow) {
  if (isAdmin(actor)) return true;
  return record.kind === 'outboundOrder' ? actor.warehouseIds.includes(record.warehouseId) : actor.id === record.ownerId;
}
export async function getRecord(db: Database, actor: Actor, id: string) {
  const record = await db.select().from(records).where(eq(records.id, id)).get();
  if (!record || !visibleRecord(actor, record)) fail(404, 'Record not found');
  return record;
}
export function requirePartner(actor: Actor) {
  if (isAdmin(actor)) fail(403, 'Act as the partner to manage outbound orders');
}
export function requireAdmin(actor: Actor) {
  if (!isAdmin(actor)) fail(403, 'Administrator access required');
}
export function importTime(actor: Actor, at: number | undefined) {
  if (at === undefined) return undefined;
  if (!can(signedInUser(actor), 'records.import')) fail(403, 'Only the super admin can import past records');
  if (at > Date.now() + 24 * 60 * 60 * 1000) fail(400, 'An import date cannot be in the future');
  return at;
}

export const quantityInput = z.number().int().min(1).max(100000);
export const countInput = z.number().int().min(0).max(100000);
export const centsInput = z.number().int().min(0).max(100000000);

export const homeRow = (alias: string, home: HomeAddress, taken: string[]) => ({ ...home, name: homeName(alias, home.city, taken), location: formatAddress(home) });

export async function warehouseFor(db: Database, actor: Actor, id: string) {
  if (!isAdmin(actor) && !actor.warehouseIds.includes(id)) fail(404, 'Warehouse not found');
  const warehouse = await db.select().from(warehouses).where(eq(warehouses.id, id)).get();
  if (!warehouse) fail(404, 'Warehouse not found');
  return warehouse;
}

export type StockLine = typeof stockLines.$inferSelect;

export function splitLine(db: Database, line: StockLine, quantity: number, changes: Partial<StockLine>) {
  if (quantity === line.quantity) return { id: line.id, statements: [db.update(stockLines).set(changes).where(eq(stockLines.id, line.id))] };
  const id = randomUUID();
  return { id, statements: [
    db.update(stockLines).set({ quantity: line.quantity - quantity }).where(eq(stockLines.id, line.id)),
    db.insert(stockLines).values({ ...line, ...changes, id, quantity }),
  ] };
}
