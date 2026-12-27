import { and, desc, eq, gt, sql } from 'drizzle-orm';
import { z } from 'zod';
import { auditChange, isAdmin, type Actor, type Database } from '../database.ts';
import { fail } from '../errors.ts';
import { cashEntries, partnerAccounts, products, settlementItems, settlementSheets,
  settlementSupplements, users, warehouses } from '../schema.ts';
import type { StockBatch } from './stock-batch.ts';

export const currencyInput = z.enum(['CAD', 'USD', 'CNY']);
export const centsInput = z.number().int().min(1).max(999_999_999_999);

export async function requireAccount(db: Database, partnerId: string, currency?: string) {
  const account = await db.select().from(partnerAccounts).where(eq(partnerAccounts.partnerId, partnerId)).get();
  if (!account || (currency && account.currency !== currency)) fail(409, 'Check the partner account and currency');
  return account;
}

export function postCash(db: Database, actor: Actor, input: Omit<typeof cashEntries.$inferInsert, 'createdBy' | 'createdAt' | 'sequence'>) {
  const entry = { ...input, createdBy: actor.operator?.id ?? actor.id, createdAt: Date.now() };
  return [db.insert(cashEntries).values(entry), auditChange(db, actor, 'cashEntry', input.source, input.kind, entry)] as const;
}

export function accountQueries(db: Database, partnerId: string) {
  return [
    db.select({ alias: users.alias, currency: partnerAccounts.currency }).from(users)
      .leftJoin(partnerAccounts, eq(partnerAccounts.partnerId, users.id))
      .where(and(eq(users.id, partnerId), eq(users.role, 'partner'))),
    db.select({
      balance: sql<number>`coalesce(sum(${cashEntries.deltaCents}),0)`,
      paid: sql<number>`coalesce(sum(case when ${cashEntries.kind}='payment' then ${cashEntries.deltaCents} end),0)`,
      settled: sql<number>`coalesce(sum(case when ${cashEntries.kind} in ('settlement','reversal') then -${cashEntries.deltaCents} end),0)`,
    }).from(cashEntries).where(eq(cashEntries.partnerId, partnerId)),
    db.select({
      units: sql<number>`coalesce(sum(${settlementSupplements.remaining}),0)`,
      models: sql<number>`count(distinct ${settlementSupplements.productId})`,
    }).from(settlementSupplements).innerJoin(warehouses, eq(warehouses.id, settlementSupplements.warehouseId))
      .where(and(eq(warehouses.partnerId, partnerId), gt(settlementSupplements.remaining, 0))),
  ] as const;
}

export function summary(actor: Actor, partnerId: string, [partner]: { alias: string; currency: string | null }[],
  [cash]: { balance: number; paid: number; settled: number }[], [stock]: { units: number; models: number }[]) {
  if (!partner) fail(404, 'Partner not found');
  const sign = isAdmin(actor) ? -1 : 1;
  return { partnerId, ...partner, balanceCents: sign * cash.balance, paidCents: cash.paid,
    settledCents: cash.settled, units: sign * stock.units, models: stock.models };
}

type Pricing = {
  pricingMode: 'unit' | 'total' | 'historical'; currency?: string; amountCents?: number;
  items: { quantity: number; unitCents?: number }[];
};
export async function priceSheet(db: Database, partnerId: string, input: Pricing) {
  const { pricingMode, items, currency, amountCents } = input;
  if (pricingMode !== 'unit' && items.some(item => item.unitCents !== undefined)) fail(400, 'Unexpected unit price');
  if (pricingMode !== 'total' && amountCents !== undefined) fail(400, 'Unexpected settlement amount');
  if (pricingMode === 'historical') {
    if (currency) fail(400, 'Historical entries are quantity only');
    return { pricingMode, amountCents: null };
  }
  if (!currency) fail(400, 'Currency required');
  await requireAccount(db, partnerId, currency);
  const total = pricingMode === 'unit'
    ? items.reduce((sum, item) => sum + centsInput.parse(item.unitCents) * item.quantity, 0) : amountCents;
  return { pricingMode, amountCents: centsInput.parse(total) };
}

export async function applySheetCash(batch: StockBatch, sheet: typeof settlementSheets.$inferSelect, reverse: boolean) {
  if (sheet.pricingMode === 'historical') return;
  const { db, actor, statements } = batch;
  const home = await db.select().from(warehouses).where(eq(warehouses.id, sheet.warehouseId)).get();
  if (!home || !sheet.amountCents) fail(409, 'Invalid priced settlement');
  await requireAccount(db, home.partnerId);
  const source = 'sheet:' + sheet.id + ':' + sheet.revision;
  if (reverse) {
    // Product codes and warehouse names can change after completion.
    const posted = await db.select().from(cashEntries).where(eq(cashEntries.sheetId, sheet.id))
      .orderBy(desc(cashEntries.sequence)).limit(1).get();
    if (posted?.kind !== 'settlement' || posted.partnerId !== home.partnerId || posted.deltaCents !== -sheet.amountCents) {
      fail(409, 'Check the original settlement posting');
    }
    statements.push(...postCash(db, actor, {
      source, sheetId: sheet.id, partnerId: posted.partnerId,
      kind: 'reversal', deltaCents: -posted.deltaCents, details: posted.details,
    }));
    return;
  }
  const items = await db.select({ code: products.code, quantity: settlementItems.quantity, unitCents: settlementItems.unitCents,
    availableQuantity: settlementItems.availableQuantity, shippedQuantity: settlementItems.shippedQuantity })
    .from(settlementItems).innerJoin(products, eq(products.id, settlementItems.productId))
    .where(eq(settlementItems.sheetId, sheet.id)).orderBy(products.code);
  statements.push(...postCash(db, actor, {
    source, sheetId: sheet.id, partnerId: home.partnerId,
    kind: 'settlement', deltaCents: -sheet.amountCents,
    details: { notes: sheet.notes, warehouse: home.name, items },
  }));
}
