import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, inArray, ne, notInArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../auth.ts';
import { auditChange, auditUpdate, isAdmin } from '../database.ts';
import type { Actor, Database, Write } from '../database.ts';
import { fail } from '../errors.ts';
import { processing, products, receipts, records, stockLines, warehouses } from '../schema.ts';
import { body, idInput, importInput, optionalText } from '../validation.ts';
import type { StockLine } from './shared.ts';
import { countInput, importTime, quantityInput, requireAdmin, splitLine, warehouseFor } from './shared.ts';

const offStock: StockLine['status'][] = ['shipped', 'disposed'];
// INV-10: pending and available lines can be disposed and disposed lines restored, as a batch or unit by unit; boxed lines belong to an order.
const disposable: StockLine['status'][] = ['pending', 'available'];
const editableUnits: StockLine['status'][] = [...disposable, 'disposed'];

const receiveInput = z.object({
  warehouseId: idInput, productId: idInput, quantity: quantityInput,
  kind: z.enum(['return', 'transfer', 'purchase', 'other']), notes: optionalText(1000), multipleReturns: z.boolean().default(false),
  importedAt: importInput,
});
const processingInput = z.object({
  stockLineId: idInput, quantity: countInput, disposed: countInput.default(0), notes: optionalText(1000),
  steps: z.array(z.enum(['inspect', 'accessories', 'label', 'package'])).min(1).max(4),
  importedAt: importInput,
}).refine((input) => input.quantity + input.disposed > 0, 'Enter a quantity to process or dispose');
const stockLineInput = z.object({
  notes: optionalText(4000).optional(), multipleReturns: z.boolean().optional(), settled: z.boolean().optional(), status: z.enum(['disposed', 'available']).optional(),
})
  .strict().refine((input) => Object.values(input).some((value) => value !== undefined), 'Nothing to change');
const unitsInput = z.object({
  units: z.array(z.object({ disposed: z.boolean(), multipleReturns: z.boolean(), notes: optionalText(4000) }).strict()).min(1).max(100000),
}).strict();
const stockLineView = z.enum(['active', 'shipped', 'disposed', 'all']).default('active');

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
      quantity: stockLines.quantity, status: stockLines.status, settled: stockLines.settled, multipleReturns: stockLines.multipleReturns,
      notes: stockLines.notes, createdAt: stockLines.createdAt,
    }).from(stockLines).innerJoin(products, eq(stockLines.productId, products.id)).innerJoin(warehouses, eq(stockLines.warehouseId, warehouses.id))
      .leftJoin(records, eq(stockLines.recordId, records.id))
      .where(and(status, warehouseId ? eq(stockLines.warehouseId, warehouseId) : undefined,
        isAdmin(actor) ? undefined : inArray(stockLines.warehouseId, actor.warehouseIds)))
      .orderBy(warehouses.name, products.code, asc(stockLines.createdAt), asc(stockLines.id)));
  });
  app.patch('/stock-lines/:id', async (context) => {
    const actor = context.get('actor');
    const input = await body(context, stockLineInput);
    if (input.settled !== undefined) requireAdmin(actor);
    await write(async () => {
      const line = await stockLineFor(db, actor, context.req.param('id'));
      if (input.status === 'disposed' && !disposable.includes(line.status)) fail(409, 'Only pending or available stock can be disposed');
      if (input.status === 'available' && line.status !== 'disposed') fail(409, 'Only disposed stock can be restored');
      const to: Record<string, unknown> = {};
      for (const key of ['notes', 'multipleReturns', 'settled', 'status'] as const) {
        if (input[key] !== undefined && input[key] !== line[key]) to[key] = input[key];
      }
      if (!Object.keys(to).length) return;
      await db.batch([
        db.update(stockLines).set(to).where(eq(stockLines.id, line.id)),
        auditUpdate(db, actor, 'stockLine', line.id, 'edit', line, to),
      ]);
    });
    return context.json({ ok: true });
  });
  // INV-10: one entry per unit; units that differ from the line move to new lines, one per distinct combination.
  app.post('/stock-lines/:id/units', async (context) => {
    const actor = context.get('actor');
    const input = await body(context, unitsInput);
    const created = await write(async () => {
      const line = await stockLineFor(db, actor, context.req.param('id'));
      if (!editableUnits.includes(line.status)) fail(409, 'Only pending, available or disposed stock can be edited unit by unit');
      if (input.units.length !== line.quantity) fail(409, 'The stock line has changed; reload and try again');
      const undisposed = line.status === 'disposed' ? 'available' : line.status;
      type Part = Pick<StockLine, 'status' | 'multipleReturns' | 'notes' | 'quantity'>;
      const parts = new Map<string, Part>();
      for (const unit of input.units) {
        const values = { status: unit.disposed ? 'disposed' as const : undisposed, multipleReturns: unit.multipleReturns, notes: unit.notes };
        const key = JSON.stringify(values);
        const part = parts.get(key);
        if (part) part.quantity += 1;
        else parts.set(key, { ...values, quantity: 1 });
      }
      const list = [...parts.values()];
      const unchanged = (part: Part) => part.status === line.status && part.multipleReturns === line.multipleReturns && part.notes === (line.notes ?? '');
      const kept = list.find(unchanged) ?? list[0];
      const to: Record<string, unknown> = {};
      for (const key of ['quantity', 'status', 'multipleReturns', 'notes'] as const) {
        if (kept[key] !== (key === 'notes' ? line.notes ?? '' : line[key])) to[key] = kept[key];
      }
      const statements = [];
      const ids: string[] = [];
      if (Object.keys(to).length) {
        statements.push(db.update(stockLines).set(to).where(eq(stockLines.id, line.id)), auditUpdate(db, actor, 'stockLine', line.id, 'edit', line, to));
      }
      for (const part of list.filter((item) => item !== kept)) {
        const id = randomUUID();
        ids.push(id);
        statements.push(db.insert(stockLines).values({ ...line, ...part, id }), auditChange(db, actor, 'stockLine', id, 'split', { splitFrom: line.id, ...part }));
      }
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      return ids;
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
    const stockLineId = randomUUID();
    await write(async () => {
      await warehouseFor(db, actor, input.warehouseId);
      if (!await db.select({ id: products.id }).from(products).where(eq(products.id, input.productId)).get()) fail(404, 'Product not found');
      const { multipleReturns, importedAt, ...receipt } = input;
      const at = importTime(actor, importedAt);
      const time = at ?? Date.now();
      await db.batch([
        db.insert(receipts).values({ id, ...receipt, createdBy: actor.id, createdAt: time, imported: at !== undefined }),
        db.insert(stockLines).values({
          id: stockLineId, warehouseId: input.warehouseId, productId: input.productId, receiptId: id, quantity: input.quantity,
          status: 'pending', multipleReturns, notes: input.notes, createdAt: time,
        }),
        auditChange(db, actor, 'receipt', id, 'receive', { ...receipt, multipleReturns, stockLineId, ...(at ? { import: true, date: at } : {}) }),
      ]);
    });
    return context.json({ id, stockLineId }, 201);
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
      const statements = [];
      let rest = line;
      let disposedId: string | null = null;
      if (input.disposed) {
        const part = splitLine(db, rest, input.disposed, { status: 'disposed' });
        statements.push(...part.statements);
        disposedId = part.id;
        rest = { ...rest, quantity: rest.quantity - input.disposed };
      }
      let availableId: string | null = null;
      if (input.quantity) {
        const part = splitLine(db, rest, input.quantity, { status: 'available' });
        statements.push(...part.statements);
        availableId = part.id;
      }
      const { stockLineId: _line, importedAt: _at, ...details } = input;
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
