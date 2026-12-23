import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../auth.ts';
import { auditChange, auditUpdate, isAdmin } from '../database.ts';
import type { Actor, Database, Write } from '../database.ts';
import { fail } from '../errors.ts';
import { can } from '../permissions.ts';
import { audit, products, records, stockLines, users } from '../schema.ts';
import { body, currencyInput, idInput, optionalText, recordKind, referenceInput, required } from '../validation.ts';
import type { RecordRow } from './shared.ts';
import { centsInput, getRecord, quantityInput, requireAdmin, requirePartner, splitLine, visibleRecord, warehouseFor } from './shared.ts';
import { planViews } from './shipping-plans.ts';

// TSK-07: a task links stock lines; linking part of a line links a split-off part.
const taskStockInput = z.object({ stockLineId: idInput, quantity: quantityInput });
const taskStockList = z.array(taskStockInput).max(100).default([])
  .refine((entries) => new Set(entries.map((entry) => entry.stockLineId)).size === entries.length, 'Link each stock line once');
const recordInput = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('task'), warehouseId: idInput, title: required(120), notes: optionalText(4000),
    due: z.iso.date().optional(), referenceUrl: referenceInput, rewardCents: centsInput, currency: currencyInput,
    stock: taskStockList,
  }),
  z.object({
    kind: z.literal('request'), warehouseId: idInput.optional(), title: required(120), notes: optionalText(4000), date: z.iso.date(),
    category: z.enum(['reimbursement', 'workClaim']), amountCents: centsInput.min(1), currency: currencyInput,
  }),
]);
const actionInput = z.object({
  action: z.enum(['submit', 'cancel', 'start', 'approve', 'reject', 'withdraw']),
  reason: optionalText(1000), result: optionalText(4000), amountCents: centsInput.optional(),
});

const openTaskStates = ['assigned', 'inProgress', 'submitted'];
const linkedLines = (record: RecordRow) => 'rewardCents' in record.details ? record.details.stockLineIds ?? [] : [];
const stockEditable = (record: RecordRow) => record.kind === 'task' && openTaskStates.includes(record.state);
// Stock lines linked to open tasks, mapped to the task that links them.
async function taskLinks(db: Database, warehouseIds?: string[]) {
  const tasks = await db.select().from(records).where(and(eq(records.kind, 'task'), inArray(records.state, openTaskStates),
    warehouseIds ? inArray(records.warehouseId, warehouseIds) : undefined));
  return new Map(tasks.flatMap((task) => linkedLines(task).map((id) => [id, task.id] as const)));
}
const stockLineView = { id: stockLines.id, warehouseId: stockLines.warehouseId, productId: stockLines.productId, code: products.code,
  quantity: stockLines.quantity, status: stockLines.status, settled: stockLines.settled, recordId: stockLines.recordId,
  notes: stockLines.notes, dueDate: stockLines.dueDate };
async function linkStock(db: Database, actor: Actor, task: { id: string; warehouseId: string }, taken: Map<string, string>,
  entry: z.output<typeof taskStockInput>) {
  const found = await db.select({ line: stockLines, code: products.code }).from(stockLines).innerJoin(products, eq(stockLines.productId, products.id))
    .where(eq(stockLines.id, entry.stockLineId)).get();
  if (!found || found.line.warehouseId !== task.warehouseId) fail(404, 'Stock line not found in the task\'s warehouse');
  const { line, code } = found;
  if (line.settled) fail(409, 'This stock line is already settled');
  const holder = taken.get(line.id);
  if (holder) fail(409, holder === task.id ? 'This stock line is already linked to the task' : 'Another open task already links this stock line');
  if (entry.quantity > line.quantity) fail(400, 'The quantity is more than the stock line holds');
  if (line.recordId && entry.quantity !== line.quantity) fail(409, 'A stock line of an outbound order can only be linked whole');
  const split = entry.quantity < line.quantity ? splitLine(db, line, entry.quantity, {}) : { id: line.id, statements: [] };
  taken.set(split.id, task.id);
  return { id: split.id, statements: [...split.statements, auditChange(db, actor, 'task', task.id, 'linkStock', {
    stockLine: split.id, code, quantity: entry.quantity, status: line.status, ...(split.id === line.id ? {} : { splitFrom: line.id }),
  })] };
}

function recordActions(actor: Actor, record: RecordRow) {
  if (!visibleRecord(actor, record)) return [];
  const admin = isAdmin(actor);
  if (record.kind === 'task') {
    if (record.state === 'assigned') return admin ? ['cancel'] : ['start'];
    if (record.state === 'inProgress') return admin ? ['cancel'] : ['submit'];
    if (record.state === 'submitted' && admin) return ['approve', 'reject', 'cancel'];
  }
  if (record.kind === 'request' && record.state === 'submitted') return admin ? ['approve', 'reject'] : ['withdraw'];
  return [];
}

export function createRecordRoutes(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
  app.get('/records', async (context) => {
    const actor = context.get('actor');
    const kind = recordKind.parse(context.req.query('kind'));
    const scope = !isAdmin(actor)
      ? kind === 'outboundOrder' ? inArray(records.warehouseId, actor.warehouseIds) : eq(records.ownerId, actor.id)
      : undefined;
    const rows = await db.select().from(records).where(and(eq(records.kind, kind), scope)).orderBy(desc(records.updatedAt));
    const views = await planViews(db, rows);
    return context.json(views.map((view, index) => ({ ...view, actions: recordActions(actor, rows[index]) })));
  });
  app.get('/records/:id', async (context) => {
    const actor = context.get('actor');
    const record = await getRecord(db, actor, context.req.param('id'));
    const ids = linkedLines(record);
    const stock = ids.length ? await db.select(stockLineView).from(stockLines).innerJoin(products, eq(stockLines.productId, products.id))
      .where(inArray(stockLines.id, ids)).orderBy(asc(products.code), asc(stockLines.createdAt)) : [];
    const [view] = await planViews(db, [record]);
    const result = { ...view, actions: recordActions(actor, record),
      ...(record.kind === 'task' ? { stock, stockEditable: stockEditable(record) } : {}) };
    if (record.kind === 'outboundOrder' || !can(actor, 'audit.read')) return context.json({ ...result, history: [] });
    const visible = await db.select().from(audit).where(and(eq(audit.entity, record.kind), eq(audit.recordId, record.id))).orderBy(desc(audit.time));
    const people = [...new Set(visible.flatMap((event) => [event.actor, event.onBehalfOf]).filter((id) => id !== null))];
    const aliases = new Map((people.length ? await db.select({ id: users.id, alias: users.alias }).from(users).where(inArray(users.id, people)) : [])
      .map((row) => [row.id, row.alias]));
    return context.json({
      ...result,
      history: visible.map((event) => ({
        ...event, actorName: event.actor ? aliases.get(event.actor) ?? null : null,
        onBehalfOfName: event.onBehalfOf ? aliases.get(event.onBehalfOf) ?? null : null,
      })),
    });
  });
  // TSK-07: stock lines that a task can link: unsettled and not linked to another open task.
  app.get('/task-stock', async (context) => {
    const actor = context.get('actor');
    const warehouseIds = isAdmin(actor) ? undefined : actor.warehouseIds;
    if (warehouseIds && !warehouseIds.length) return context.json([]);
    const taken = await taskLinks(db, warehouseIds);
    const rows = await db.select(stockLineView).from(stockLines).innerJoin(products, eq(stockLines.productId, products.id))
      .where(and(eq(stockLines.settled, false), warehouseIds ? inArray(stockLines.warehouseId, warehouseIds) : undefined))
      .orderBy(asc(products.code), asc(stockLines.createdAt), asc(stockLines.id));
    return context.json(rows.filter((row) => !taken.has(row.id)));
  });
  app.post('/records/:id/stock', async (context) => {
    const actor = context.get('actor');
    const input = await body(context, taskStockInput);
    const id = await write(async () => {
      const record = await getRecord(db, actor, context.req.param('id'));
      if (!stockEditable(record)) fail(409, 'Stock can be linked only to an open task');
      const link = await linkStock(db, actor, record, await taskLinks(db, [record.warehouseId]), input);
      await db.batch([
        db.update(records).set({ details: { ...record.details, stockLineIds: [...linkedLines(record), link.id] }, updatedAt: Date.now() })
          .where(eq(records.id, record.id)),
        ...link.statements,
      ]);
      return link.id;
    });
    return context.json({ stockLineId: id }, 201);
  });
  app.delete('/records/:id/stock/:lineId', async (context) => {
    const actor = context.get('actor');
    const lineId = context.req.param('lineId');
    await write(async () => {
      const record = await getRecord(db, actor, context.req.param('id'));
      if (!stockEditable(record)) fail(409, 'Stock can be unlinked only from an open task');
      const ids = linkedLines(record);
      if (!ids.includes(lineId)) fail(404, 'This stock line is not linked to the task');
      const line = await db.select(stockLineView).from(stockLines).innerJoin(products, eq(stockLines.productId, products.id))
        .where(eq(stockLines.id, lineId)).get();
      await db.batch([
        db.update(records).set({ details: { ...record.details, stockLineIds: ids.filter((id) => id !== lineId) }, updatedAt: Date.now() })
          .where(eq(records.id, record.id)),
        auditChange(db, actor, 'task', record.id, 'unlinkStock', { stockLine: lineId, code: line?.code ?? null, quantity: line?.quantity ?? null, status: line?.status ?? null }),
      ]);
    });
    return context.json({ ok: true });
  });
  app.post('/records', async (context) => {
    const actor = context.get('actor');
    const input = await body(context, recordInput);
    const id = randomUUID();
    await write(async () => {
      if (input.kind === 'task') requireAdmin(actor);
      if (input.kind === 'request' && isAdmin(actor)) fail(403, 'A partner account is required to submit a request');
      const warehouseId = input.warehouseId ?? actor.warehouseId;
      if (!warehouseId) fail(400, 'Select a warehouse');
      const warehouse = await warehouseFor(db, actor, warehouseId);
      const time = Date.now();
      const common = { id, warehouseId: warehouse.id, title: input.title, notes: input.notes, createdAt: time, updatedAt: time };
      const links = [];
      if (input.kind === 'task' && input.stock.length) {
        const taken = await taskLinks(db, [warehouse.id]);
        for (const entry of input.stock) links.push(await linkStock(db, actor, { id, warehouseId: warehouse.id }, taken, entry));
      }
      const record: typeof records.$inferInsert = input.kind === 'task'
        ? { ...common, kind: input.kind, ownerId: warehouse.partnerId, state: 'assigned',
          details: { rewardCents: input.rewardCents, currency: input.currency, due: input.due, referenceUrl: input.referenceUrl,
            stockLineIds: links.map((link) => link.id) } }
        : { ...common, kind: input.kind, ownerId: actor.id, state: 'submitted',
          details: { category: input.category, currency: input.currency, requestedCents: input.amountCents, date: input.date } };
      await db.batch([
        db.insert(records).values(record),
        auditChange(db, actor, record.kind, id, 'create', { state: record.state }),
        ...links.flatMap((link) => link.statements),
      ]);
    });
    return context.json({ id }, 201);
  });
  app.post('/records/:id/actions', async (context) => {
    const actor = context.get('actor');
    const input = await body(context, actionInput);
    const state = await write(async () => {
      const record = await getRecord(db, actor, context.req.param('id'));
      if (!recordActions(actor, record).includes(input.action)) fail(409, 'This action is unavailable in the current state');
      if ((input.action === 'reject' || input.action === 'cancel') && !input.reason) fail(400, 'A reason is required');
      let details = record.details;
      const statements = [];
      let next: string = record.state;
      if (record.kind === 'task' && 'rewardCents' in details) {
        if (input.action === 'start' || input.action === 'reject') next = 'inProgress';
        if (input.action === 'submit') {
          next = 'submitted';
          details = { ...details, result: input.result };
        }
        if (input.action === 'cancel') next = 'cancelled';
        if (input.action === 'approve') {
          next = 'approved';
          // TSK-07 and INV-04: approval marks the linked stock settled and leaves its status alone.
          const ids = linkedLines(record);
          const open = ids.length ? (await db.select({ id: stockLines.id, settled: stockLines.settled }).from(stockLines).where(inArray(stockLines.id, ids)))
            .filter((line) => !line.settled).map((line) => line.id) : [];
          if (open.length) statements.push(db.update(stockLines).set({ settled: true }).where(inArray(stockLines.id, open)),
            ...open.map((lineId) => auditUpdate(db, actor, 'stockLine', lineId, 'edit', { settled: false }, { settled: true }, { task: record.id })));
        }
      } else if (record.kind === 'request' && 'requestedCents' in details) {
        if (input.action === 'approve') {
          next = 'approved';
          details = { ...details, approvedCents: input.amountCents ?? details.requestedCents };
        }
        if (input.action === 'reject') next = 'rejected';
        if (input.action === 'withdraw') next = 'withdrawn';
      }
      if (record.state === next) fail(409, 'Invalid record transition');
      await db.batch([
        db.update(records).set({ state: next, reason: input.reason || null, details, updatedAt: Date.now() }).where(eq(records.id, record.id)),
        ...statements,
        auditUpdate(db, actor, record.kind, record.id, input.action, { state: record.state }, { state: next }, input.reason ? { reason: input.reason } : {}),
      ]);
      return next;
    });
    return context.json({ state });
  });
  return app;
}
