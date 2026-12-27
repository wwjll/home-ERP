import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../auth.ts';
import { auditChange, auditUpdate, isAdmin, type Database, type Write } from '../database.ts';
import { fail } from '../errors.ts';
import { products, settlementItems, settlementSheets, settlementSupplements, stockLines, supplementMovements } from '../schema.ts';
import { body, idInput, optionalText } from '../validation.ts';
import { quantityInput, warehouseFor } from './shared.ts';
import { accountQueries, applySheetCash, centsInput, currencyInput, priceSheet, summary } from './cash.ts';
import { allocate, release } from './settlement-allocation.ts';
import type { StockBatch } from './stock-batch.ts';
import { currentSheet, requireEditor, transition } from './settlement-policy.ts';

const count = z.number().int().nonnegative();
const itemInput = z.object({
  productId: idInput, quantity: quantityInput, unitCents: centsInput.optional(),
  available: count, shipped: count, settled: count,
  availableQuantity: count.optional(), shippedQuantity: count.optional(),
  availableRemaining: count.optional(), shippedRemaining: count.optional(),
}).strict().refine(item => {
  const { availableQuantity, shippedQuantity, availableRemaining, shippedRemaining } = item;
  if (availableQuantity === undefined && shippedQuantity === undefined) {
    return availableRemaining === undefined && shippedRemaining === undefined;
  }
  return availableQuantity !== undefined && shippedQuantity !== undefined &&
    availableRemaining !== undefined && shippedRemaining !== undefined &&
    availableQuantity + shippedQuantity === item.quantity;
}, 'Provide both status counts, their limits and a matching total');
const sheetInput = z.object({
  warehouseId: idInput, notes: optionalText(1000), confirmed: z.literal(true),
  pricingMode: z.enum(['unit', 'total', 'historical']).default('historical'),
  currency: currencyInput.optional(), amountCents: centsInput.optional(),
  items: z.array(itemInput).min(1).refine(items => new Set(items.map(item => item.productId)).size === items.length,
    'Each product can appear only once').refine(items =>
      items.every(item => (item.availableQuantity === undefined) === (items[0].availableQuantity === undefined)),
    'Use one allocation method per sheet'),
}).strict();

const revisionInput = z.number().int().positive();
const editInput = sheetInput.extend({ revision: revisionInput });
const actionInput = z.enum(['complete', 'request-edit', 'decline', 'reopen', 'reverse']);

// Count each physical line once. Drafts, off-stock mirrors and supplements
// do not add to the settled total.
function comparison(db: Database, warehouseId: string) {
  const sum = (status: 'available' | 'shipped' | 'disposed') =>
    sql<number>`sum(case when ${stockLines.status} = ${status} then ${stockLines.quantity} else 0 end)`;
  const remaining = (status: 'available' | 'shipped') =>
    sql<number>`sum(case when ${stockLines.status} = ${status} and not ${stockLines.settled} then ${stockLines.quantity} else 0 end)`;
  return db.select({
    productId: stockLines.productId, code: products.code, category: products.category, categoryZh: products.categoryZh,
    availableRemaining: remaining('available'), shippedRemaining: remaining('shipped'),
    available: sum('available'), shipped: sum('shipped'), disposed: sum('disposed'),
    settled: sql<number>`sum(case when ${stockLines.settled} and ${stockLines.status} <> 'disposed' then ${stockLines.quantity} else 0 end)`,
  }).from(stockLines).innerJoin(products, eq(products.id, stockLines.productId))
    .where(and(eq(stockLines.warehouseId, warehouseId), inArray(stockLines.status, ['available', 'shipped', 'disposed'])))
    .groupBy(stockLines.productId).orderBy(products.code);
}

function supplements(db: Database, warehouseId: string) {
  return db.select({ supplement: settlementSupplements, code: products.code, event: supplementMovements })
    .from(settlementSupplements).innerJoin(products, eq(products.id, settlementSupplements.productId))
    .leftJoin(supplementMovements, eq(supplementMovements.supplementId, settlementSupplements.id))
    .where(eq(settlementSupplements.warehouseId, warehouseId))
    .orderBy(desc(settlementSupplements.createdAt), sql`${settlementSupplements}.rowid desc`, sql`${supplementMovements}.rowid`);
}

const itemFields = {
  productId: settlementItems.productId, quantity: settlementItems.quantity, unitCents: settlementItems.unitCents,
  availableQuantity: settlementItems.availableQuantity, shippedQuantity: settlementItems.shippedQuantity,
};

function history(db: Database, warehouseId: string) {
  return db.select({
    pricingMode: settlementSheets.pricingMode, amountCents: settlementSheets.amountCents,
    id: settlementSheets.id, notes: settlementSheets.notes, createdAt: settlementSheets.createdAt,
    reversedAt: settlementSheets.reversedAt, revision: settlementSheets.revision,
    completedAt: settlementSheets.completedAt, editRequestedAt: settlementSheets.editRequestedAt,
    ...itemFields, code: products.code,
  }).from(settlementSheets).innerJoin(settlementItems, eq(settlementSheets.id, settlementItems.sheetId))
    .innerJoin(products, eq(products.id, settlementItems.productId))
    .where(eq(settlementSheets.warehouseId, warehouseId))
    .orderBy(desc(settlementSheets.createdAt), settlementSheets.id, products.code);
}

type Sheet = Pick<typeof settlementSheets.$inferSelect, 'id' | 'notes' | 'pricingMode' | 'amountCents' | 'createdAt' | 'reversedAt' | 'revision' | 'completedAt' | 'editRequestedAt'> & {
  items: (Omit<typeof settlementItems.$inferSelect, 'sheetId'> & { code: string })[];
};

type Input = z.output<typeof sheetInput>;

async function checkItems(db: Database, input: Input) {
  const current = new Map((await comparison(db, input.warehouseId)).map(row => [row.productId, row]));
  for (const item of input.items) {
    const row = current.get(item.productId);
    if (!row || row.available !== item.available || row.shipped !== item.shipped || row.settled !== item.settled) {
      fail(409, 'Settlement figures changed');
    }
    if (item.availableQuantity !== undefined && item.shippedQuantity !== undefined) {
      if (row.availableRemaining !== item.availableRemaining || row.shippedRemaining !== item.shippedRemaining) {
        fail(409, 'Settlement figures changed');
      }
      if (item.availableQuantity > row.availableRemaining || item.shippedQuantity > row.shippedRemaining) {
        fail(409, 'Quantity exceeds status limit');
      }
    }
    if (row.settled + item.quantity > row.available + row.shipped) fail(409, 'Quantity exceeds reference');
  }
}

const quantities = (items: Input['items']) => items.map(item => ({
  productId: item.productId, quantity: item.quantity, unitCents: item.unitCents ?? null,
  availableQuantity: item.availableQuantity ?? null, shippedQuantity: item.shippedQuantity ?? null,
}));
const insertItems = (db: Database, sheetId: string, items: Input['items']) =>
  db.insert(settlementItems).values(quantities(items).map(item => ({ sheetId, ...item })));

export function createSettlementRoutes(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
  app.get('/', async context => {
    const warehouseId = idInput.parse(context.req.query('warehouseId'));
    const actor = context.get('actor');
    const { partnerId } = await warehouseFor(db, actor, warehouseId);
    const [rows, entries, movements, partner, cash, stock] = await db.batch([
      comparison(db, warehouseId), history(db, warehouseId), supplements(db, warehouseId), ...accountQueries(db, partnerId),
    ]);
    const ledger = new Map<string, typeof settlementSupplements.$inferSelect & {
      code: string; events: (typeof supplementMovements.$inferSelect)[];
    }>();
    const balances = new Map<string, number>();
    const sign = isAdmin(context.get('actor')) ? -1 : 1;
    for (const { supplement, code, event } of movements) {
      const { id, productId, remaining } = supplement;
      if (!ledger.has(id)) {
        ledger.set(id, { ...supplement, code, events: [] });
        balances.set(productId, (balances.get(productId) ?? 0) + sign * remaining);
      }
      if (event) ledger.get(id)!.events.push(event);
    }
    const sheets = new Map<string, Sheet>();
    for (const { productId, code, quantity, unitCents, availableQuantity, shippedQuantity, ...entry } of entries) {
      if (!sheets.has(entry.id)) sheets.set(entry.id, { ...entry, items: [] });
      sheets.get(entry.id)!.items.push({ productId, code, quantity, unitCents, availableQuantity, shippedQuantity });
    }
    return context.json({
      account: summary(actor, partnerId, partner, cash, stock),
      rows: rows.map(row => ({ ...row, balance: balances.get(row.productId) ?? 0 })),
      sheets: [...sheets.values()], supplements: [...ledger.values()],
    });
  });

  app.post('/', async context => {
    const actor = context.get('actor');
    const input = await body(context, sheetInput);
    const { warehouseId, notes, items } = input;
    const id = randomUUID();
    await write(async () => {
      const home = await warehouseFor(db, actor, warehouseId);
      const price = await priceSheet(db, home.partnerId, input);
      await checkItems(db, input);
      const sheet = { id, warehouseId, notes, ...price, createdBy: actor.id, createdAt: Date.now() };
      await db.batch([
        db.insert(settlementSheets).values(sheet),
        insertItems(db, id, items),
        auditChange(db, actor, 'settlementSheet', id, 'create', { ...sheet, items }),
      ]);
    });
    return context.json({ id }, 201);
  });

  app.patch('/:id', async context => {
    const actor = context.get('actor');
    const id = idInput.parse(context.req.param('id'));
    const input = await body(context, editInput);
    await write(async () => {
      const sheet = await currentSheet(db, actor, id, input.revision);
      requireEditor(actor, sheet);
      if (input.warehouseId !== sheet.warehouseId) fail(409, 'Cannot move a settlement');
      await checkItems(db, input);
      const home = await warehouseFor(db, actor, sheet.warehouseId);
      const price = await priceSheet(db, home.partnerId, input);
      const previous = await db.select(itemFields)
        .from(settlementItems).where(eq(settlementItems.sheetId, id)).orderBy(settlementItems.productId);
      if (previous.some(item => item.availableQuantity !== null) && input.items[0].availableQuantity === undefined) {
        fail(409, 'Status quantities required');
      }
      const update = { ...price, notes: input.notes, revision: sheet.revision + 1 };
      const items = quantities(input.items).sort((a, b) => a.productId.localeCompare(b.productId));
      await db.batch([
        db.update(settlementSheets).set(update).where(eq(settlementSheets.id, id)),
        db.delete(settlementItems).where(eq(settlementItems.sheetId, id)),
        insertItems(db, id, input.items),
        auditUpdate(db, actor, 'settlementSheet', id, 'edit', { ...sheet, items: previous }, { ...update, items }),
      ]);
    });
    return context.json({ ok: true });
  });

  app.post('/:id/:action', async context => {
    const actor = context.get('actor');
    const id = idInput.parse(context.req.param('id'));
    const action = actionInput.parse(context.req.param('action'));
    const { revision } = await body(context, z.object({ revision: revisionInput, confirmed: z.literal(true) }).strict());
    await write(async () => {
      const sheet = await currentSheet(db, actor, id, revision);
      const update = { ...transition(actor, sheet, action), revision: revision + 1 };
      const batch: StockBatch = { db, actor, statements: [] };
      if (action === 'complete') {
        await allocate(batch, sheet);
        await applySheetCash(batch, sheet, false);
      }
      if (sheet.completedAt !== null && (action === 'reopen' || action === 'reverse')) {
        await release(batch, sheet);
        await applySheetCash(batch, sheet, true);
      }
      await db.batch([
        db.update(settlementSheets).set(update).where(eq(settlementSheets.id, id)),
        auditUpdate(db, actor, 'settlementSheet', id, action, sheet, update),
        ...batch.statements,
      ]);
    });
    return context.json({ ok: true });
  });
  return app;
}
