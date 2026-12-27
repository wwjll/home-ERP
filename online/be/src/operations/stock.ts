import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, inArray, ne, notInArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../auth.ts';
import { auditChange, isAdmin } from '../database.ts';
import type { Actor, Database, Write } from '../database.ts';
import { fail } from '../errors.ts';
import { processing, products, receiptItems, receipts, records, settlementSupplements, stockLines, warehouses } from '../schema.ts';
import { body, idInput, importInput, optionalText } from '../validation.ts';
import { confirmationInput, editStock } from './supplements.ts';
import type { StockBatch } from './stock-batch.ts';
import type { StockLine } from './shared.ts';
import { countInput, importTime, quantityInput, requirePartner, warehouseFor } from './shared.ts';

const offStock: StockLine['status'][] = ['shipped', 'disposed'];
// INV-10: pending and available lines can be disposed and disposed lines restored, as a batch or unit by unit; boxed lines belong to an order.
const disposable: StockLine['status'][] = ['pending', 'available'];
const editableUnits: StockLine['status'][] = [...disposable, 'disposed'];

const receiveInput = z.object({
  warehouseId: idInput,
  items: z.array(z.object({ productId: idInput, quantity: quantityInput }).strict()).min(1).max(100),
  kind: z.enum(['return', 'transfer', 'purchase', 'other']), notes: optionalText(1000),
  importedAt: importInput,
}).strict().superRefine((input, context) => {
  const seen = new Set<string>();
  input.items.forEach((item, index) => {
    if (seen.has(item.productId)) context.addIssue({ code: 'custom', path: ['items', index, 'productId'], message: 'Each product can appear only once' });
    seen.add(item.productId);
  });
});
const processingInput = z.object({
  stockLineId: idInput, quantity: countInput, disposed: countInput.default(0), notes: optionalText(1000),
  steps: z.array(z.enum(['inspect', 'accessories', 'label', 'package'])).min(1).max(4),
  importedAt: importInput, confirmation: confirmationInput,
}).strict().refine((input) => input.quantity + input.disposed > 0, 'Enter a quantity to process or dispose');
const stockLineInput = z.object({
  expectedQuantity: quantityInput.optional(),
  notes: optionalText(4000).optional(), confirmation: confirmationInput, status: z.enum(['disposed', 'available']).optional(),
})
  .strict().refine(input => input.notes !== undefined || input.status !== undefined, 'Nothing to change');
const unitsInput = z.object({
  confirmation: confirmationInput,
  units: z.array(z.object({ disposed: z.boolean(), notes: optionalText(4000) }).strict()).min(1).max(100000),
}).strict();
const stockLineView = z.enum(['active', 'shipped', 'disposed', 'all']).default('active');

async function saveEdit(batch: StockBatch) {
  const [first, ...rest] = batch.statements;
  if (first) await batch.db.batch([first, ...rest]);
}

async function stockLineFor(db: Database, actor: Actor, id: string) {
  const line = await db.select().from(stockLines).where(eq(stockLines.id, id)).get();
  if (!line || (!isAdmin(actor) && !actor.warehouseIds.includes(line.warehouseId))) fail(404, 'Stock line not found');
  return line;
}

export function createStockRoutes(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
  app.get('/inventory', async (context) => {
    const actor = context.get('actor');
    if (!isAdmin(actor) && !actor.warehouseIds.length) return context.json([]);
    const total = (status?: StockLine['status']) => sql<number>`coalesce(sum(case when ${status ? sql`${stockLines.status} = ${status}` : sql`${stockLines.status} <> 'disposed'`} then ${stockLines.quantity} end), 0)`.mapWith(Number);
    return context.json(await db.select({
      warehouseId: stockLines.warehouseId, warehouse: warehouses.name, productId: stockLines.productId, code: products.code, category: products.category, categoryZh: products.categoryZh,
      onHand: total(), pending: total('pending'), available: total('available'), boxed: total('boxed'), disposed: total('disposed'),
    }).from(stockLines).innerJoin(products, eq(stockLines.productId, products.id)).innerJoin(warehouses, eq(stockLines.warehouseId, warehouses.id))
      .where(and(ne(stockLines.status, 'shipped'), isAdmin(actor) ? undefined : inArray(stockLines.warehouseId, actor.warehouseIds)))
      .groupBy(stockLines.warehouseId, stockLines.productId).orderBy(warehouses.name, products.code));
  });
  app.get('/stock-lines', async (context) => {
    const actor = context.get('actor');
    if (!isAdmin(actor) && !actor.warehouseIds.length) return context.json([]);
    const warehouseId = idInput.optional().parse(context.req.query('warehouseId'));
    if (warehouseId) await warehouseFor(db, actor, warehouseId);
    const view = stockLineView.parse(context.req.query('view'));
    const status = view === 'all' ? undefined : view === 'active' ? notInArray(stockLines.status, offStock) : eq(stockLines.status, view);
    return context.json(await db.select({
      id: stockLines.id, warehouseId: stockLines.warehouseId, warehouse: warehouses.name, productId: stockLines.productId, code: products.code,
      category: products.category, categoryZh: products.categoryZh, receiptId: stockLines.receiptId, recordId: stockLines.recordId, record: records.title,
      quantity: stockLines.quantity, status: stockLines.status, settled: stockLines.settled, notes: stockLines.notes, createdAt: stockLines.createdAt,
      shipDate: stockLines.shipDate, supplementRemaining: settlementSupplements.remaining,
      offsetAvailable: sql<number>`sum(case when ${stockLines.status} = 'available' and not ${stockLines.settled}
        then ${stockLines.quantity} else 0 end) over (partition by ${stockLines.warehouseId}, ${stockLines.productId})`,
    }).from(stockLines).innerJoin(products, eq(stockLines.productId, products.id)).innerJoin(warehouses, eq(stockLines.warehouseId, warehouses.id))
      .leftJoin(settlementSupplements, eq(settlementSupplements.id, stockLines.supplementId))
      .leftJoin(records, eq(stockLines.recordId, records.id))
      .where(and(status, warehouseId ? eq(stockLines.warehouseId, warehouseId) : undefined,
        isAdmin(actor) ? undefined : inArray(stockLines.warehouseId, actor.warehouseIds)))
      .orderBy(warehouses.name, products.code, asc(stockLines.createdAt), asc(stockLines.id)));
  });
  app.patch('/stock-lines/:id', async (context) => {
    const actor = context.get('actor');
    requirePartner(actor);
    const input = await body(context, stockLineInput);
    await write(async () => {
      const line = await stockLineFor(db, actor, context.req.param('id'));
      if (input.expectedQuantity !== undefined && input.expectedQuantity !== line.quantity) fail(409, 'Supplement preview changed');
      if (input.status === 'disposed' && !disposable.includes(line.status)) fail(409, 'Only pending or available stock can be disposed');
      if (input.status === 'disposed' && !input.notes?.trim()) fail(400, 'A disposal note is required');
      if (input.status === 'available' && line.status !== 'disposed') fail(409, 'Only disposed stock can be restored');
      const batch: StockBatch = { db, actor, statements: [] };
      await editStock(batch, line, [{
        status: input.status ?? line.status, quantity: line.quantity, notes: input.notes ?? line.notes,
      }], input.confirmation);
      await saveEdit(batch);
    });
    return context.json({ ok: true });
  });
  app.post('/stock-lines/:id/units', async (context) => {
    const actor = context.get('actor');
    requirePartner(actor);
    const input = await body(context, unitsInput);
    const created = await write(async () => {
      const line = await stockLineFor(db, actor, context.req.param('id'));
      if (!editableUnits.includes(line.status)) fail(409, 'Only pending, available or disposed stock can be edited unit by unit');
      if (input.units.length !== line.quantity) fail(409, 'The stock line has changed; reload and try again');
      const undisposed = line.status === 'disposed' ? 'available' : line.status;
      const groups = new Map<string, Pick<StockLine, 'status' | 'quantity' | 'notes'>>();
      for (const unit of input.units) {
        const status = unit.disposed ? 'disposed' : undisposed;
        const key = JSON.stringify([status, unit.notes]);
        const group = groups.get(key);
        if (group) group.quantity++;
        else groups.set(key, { status, quantity: 1, notes: unit.notes });
      }
      const batch: StockBatch = { db, actor, statements: [] };
      const result = await editStock(batch, line, [...groups.values()], input.confirmation);
      await saveEdit(batch);
      return result.map(row => row.id).filter(id => id !== line.id);
    });
    return context.json({ ok: true, created });
  });
  app.get('/receipts', async (context) => {
    const actor = context.get('actor');
    if (!isAdmin(actor) && !actor.warehouseIds.length) return context.json([]);
    return context.json(await db.select().from(receipts)
      .where(isAdmin(actor) ? undefined : inArray(receipts.warehouseId, actor.warehouseIds)).orderBy(desc(receipts.createdAt)).limit(100));
  });
  app.post('/receipts', async (context) => {
    const actor = context.get('actor');
    if (isAdmin(actor)) fail(403, 'Act as the partner to receive stock');
    const input = await body(context, receiveInput);
    const id = randomUUID();
    const stockLineIds = input.items.map(() => randomUUID());
    await write(async () => {
      await warehouseFor(db, actor, input.warehouseId);
      const found = await db.select({ id: products.id }).from(products).where(inArray(products.id, input.items.map((item) => item.productId)));
      if (found.length !== input.items.length) fail(404, 'Product not found');
      const { importedAt, items, ...receipt } = input;
      const at = importTime(actor, importedAt);
      const time = at ?? Date.now();
      const total = items.reduce((sum, item) => sum + item.quantity, 0);
      const stock = items.map((item, index) => ({
        id: stockLineIds[index], warehouseId: input.warehouseId, productId: item.productId, receiptId: id, quantity: item.quantity,
        status: 'pending' as const, notes: input.notes, createdAt: time,
      }));
      await db.batch([
        db.insert(receipts).values({ id, ...receipt, productId: items[0].productId, quantity: total, createdBy: actor.id, createdAt: time, imported: at !== undefined }),
        db.insert(receiptItems).values(items.map((item, index) => ({ id: randomUUID(), receiptId: id, ...item }))),
        db.insert(stockLines).values(stock),
        auditChange(db, actor, 'receipt', id, 'receive', {
          ...receipt, items, stockLineIds, totalUnits: total, ...(at ? { import: true, date: at } : {}),
        }),
      ]);
    });
    return context.json({ id, stockLineIds, ...(stockLineIds.length === 1 ? { stockLineId: stockLineIds[0] } : {}) }, 201);
  });
  app.post('/processing', async (context) => {
    const actor = context.get('actor');
    if (isAdmin(actor)) fail(403, 'Act as the partner to process stock');
    const input = await body(context, processingInput);
    const id = randomUUID();
    const stockLineId = await write(async () => {
      const line = await stockLineFor(db, actor, input.stockLineId);
      if (line.status !== 'pending') fail(409, 'This stock line is not pending');
      if (line.quantity < input.quantity + input.disposed) fail(409, 'Not enough pending stock on this line');
      const at = importTime(actor, input.importedAt);
      const statements: StockBatch['statements'] = [];
      const pending = line.quantity - input.quantity - input.disposed;
      const changes = [
        { status: 'pending' as const, quantity: pending, notes: line.notes },
        { status: 'available' as const, quantity: input.quantity, notes: line.notes },
        { status: 'disposed' as const, quantity: input.disposed, notes: line.notes },
      ].filter(part => part.quantity);
      const parts = await editStock({ db, actor, statements }, line, changes, input.confirmation, input.notes);
      const availableId = parts.find(p => p.status === 'available')?.id ?? null;
      const disposedId = parts.find(p => p.status === 'disposed')?.id ?? null;
      const { stockLineId: _line, importedAt: _at, confirmation: _confirmation, ...details } = input;
      await db.batch([
        db.insert(processing).values({
          id, ...details, warehouseId: line.warehouseId, productId: line.productId, stockLineId: availableId ?? disposedId,
          steps: [...new Set(input.steps)], createdBy: actor.id, createdAt: at ?? Date.now(), imported: at !== undefined,
        }),
        ...statements,
        auditChange(db, actor, 'stockLine', line.id, 'process', {
          ...details, stockLineId: line.id, warehouseId: line.warehouseId, availableLineId: availableId, disposedLineId: disposedId,
          ...(at ? { import: true, date: at } : {}),
        }),
      ]);
      return availableId;
    });
    return context.json({ id, stockLineId }, 201);
  });
  return app;
}
