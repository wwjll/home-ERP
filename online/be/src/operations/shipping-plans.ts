import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../auth.ts';
import { allKeys, auditChange, updatePayload } from '../database.ts';
import type { Actor, Database, Write } from '../database.ts';
import { fail } from '../errors.ts';
import { records, stockLines } from '../schema.ts';
import type { PackedBox, ShipmentBatch, ShippingPlan } from '../schema.ts';
import { body, idInput, importInput, required } from '../validation.ts';
import type { StockChange } from './packing.ts';
import { boxInput, boxLines, moveBox, orderTotals, packBoxes } from './packing.ts';
import { getRecord, importTime, requirePartner, warehouseFor } from './shared.ts';
import type { RecordRow } from './shared.ts';

const fields = z.object({
  title: required(120), notes: z.string().trim().max(4000), destination: z.string().trim().max(200),
}).strict();
const createInput = fields.extend({
  notes: fields.shape.notes.default(''), destination: fields.shape.destination.default(''),
  warehouseId: idInput, boxes: z.array(boxInput).min(1).max(100), importedAt: importInput,
});
const editInput = fields.partial().refine(input => Object.keys(input).length > 0, 'Nothing to change');
const shipmentFields = z.object({
  date: z.iso.date().optional(),
  inboundNumber: z.string().trim().max(100).optional(),
}).strict();
const batchInput = shipmentFields.extend({
  boxIds: z.array(idInput).min(1).max(100).refine(ids => new Set(ids).size === ids.length, 'Select each box once'),
}).strict();
const editBatchInput = shipmentFields.extend({
  date: z.union([z.iso.date(), z.literal('')]).optional(),
  title: fields.shape.title.optional(),
  notes: fields.shape.notes.optional(),
}).refine(input => Object.keys(input).length > 0, 'Nothing to change');
const completeBatchInput = z.object({ confirmed: z.literal(true), boxIds: batchInput.shape.boxIds }).strict();
const selectionInput = completeBatchInput.extend({
  action: z.enum(['complete', 'return', 'restore']), from: z.enum(['processing', 'completed', 'returned']),
  updatedAt: z.number().int().nonnegative(),
});
const actionInput = z.object({ action: z.enum(['complete', 'return']), confirmed: z.boolean().optional() }).strict();

type PlanRow = RecordRow & { details: ShippingPlan };
async function getPlan(db: Database, actor: Actor, id: string): Promise<PlanRow> {
  const record = await getRecord(db, actor, id);
  if (record.state !== 'planned' || !('batches' in record.details)) {
    fail(409, 'This record is not a shipping plan');
  }
  return { ...record, details: record.details };
}

function activeAssignments(plan: ShippingPlan) {
  const active = new Map<string, { batchId: string; status: string }>();
  for (const batch of plan.batches) {
    for (const box of batch.boxes) {
      if (box.status !== 'returned') active.set(box.id, { batchId: batch.id, status: box.status });
    }
  }
  return active;
}

function snapshot({ stockLineIds: _lines, ...box }: PackedBox) {
  return box;
}

type BatchBox = ShipmentBatch['boxes'][number];

// Never overwrite a historical snapshot with the contents of a repacked box.
function restoreBlock(entry: BatchBox, box: PackedBox | undefined, assigned: boolean) {
  if (!box) return 'released';
  if (assigned) return 'assigned';
  const counts = new Map(box.items.map(item => [item.productId, item.quantity]));
  if (entry.sizeCm !== box.sizeCm || entry.weightKg !== box.weightKg || entry.items.length !== counts.size ||
    entry.items.some(item => counts.get(item.productId) !== item.quantity)) return 'edited';
  return null;
}

// OUT-10: only unassigned boxes use stock line dates. A batch has its own
// ship date, even if it is empty. Keep stock line IDs out of the response.
export async function planViews(db: Database, rows: RecordRow[]) {
  const ids = rows.map(row => row.id);
  const dates = new Map<string, Map<string, number>>();
  if (ids.length) {
    const lines = await db.select({ id: stockLines.id, order: stockLines.recordId, shipDate: stockLines.shipDate })
      .from(stockLines).where(and(inArray(stockLines.recordId, ids), isNotNull(stockLines.shipDate)));
    for (const { id, order, shipDate } of lines) {
      if (!order || shipDate === null) continue;
      const values = dates.get(order) ?? new Map<string, number>();
      values.set(id, shipDate);
      dates.set(order, values);
    }
  }
  return rows.map(row => planView(row, dates.get(row.id)));
}

// Summaries are derived on read. A returned box remains in the old batch's
// snapshot even when it is edited, reassigned or unpacked later.
export function planView(record: RecordRow, dates?: Map<string, number>) {
  const plan = record.details;
  if (!('batches' in plan)) return record;
  const active = activeAssignments(plan);
  const boxes = plan.boxes.map(box => ({ ...snapshot(box), ...(active.get(box.id) ?? { status: 'planned' }) }));
  const packed = new Map(plan.boxes.map(box => [box.id, box]));
  const shipDates = new Set<number>();
  for (const box of plan.boxes) {
    if (active.has(box.id)) continue;
    for (const id of box.stockLineIds) {
      const date = dates?.get(id);
      if (date != null) shipDates.add(date);
    }
  }
  const batches = plan.batches.map(batch => {
    const completed = batch.boxes.filter(box => box.status === 'completed').length;
    const returned = batch.boxes.filter(box => box.status === 'returned').length;
    const processing = batch.boxes.length - completed - returned;
    const entries = batch.boxes.map(entry => entry.status === 'returned'
      ? { ...entry, restoreBlocked: restoreBlock(entry, packed.get(entry.id), active.has(entry.id)) } : entry);
    return { ...batch, boxes: entries, state: processing ? 'processing' : 'completed', completed, returned, processing };
  });
  return { ...record, details: { ...plan, boxes, batches, shipDates: [...shipDates].sort((a, b) => a - b),
    progress: { assigned: active.size, total: boxes.length } } };
}

function pendingBox(plan: ShippingPlan, id: string, active = activeAssignments(plan)) {
  const box = plan.boxes.find(box => box.id === id);
  if (!box) fail(404, 'Box not found');
  if (active.has(id)) fail(409, 'Return the box to the plan first');
  return box;
}

export function createShippingPlanRoutes(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();

  async function save(actor: Actor, row: PlanRow, action: string, payload: Record<string, unknown>,
    stock: StockChange[] = []) {
    const { id, title, notes, details } = row;
    details.items = orderTotals(details.boxes);
    await db.batch([
      db.update(records).set({ title, notes, details, updatedAt: Math.max(Date.now(), row.updatedAt + 1) }).where(eq(records.id, id)),
      ...stock, auditChange(db, actor, 'outboundOrder', id, action, payload),
    ]);
  }

  app.post('/', async context => {
    const actor = context.get('actor');
    requirePartner(actor);
    const input = await body(context, createInput);
    const { warehouseId, title, notes, destination } = input;
    const id = randomUUID();
    await write(async () => {
      const warehouse = await warehouseFor(db, actor, warehouseId);
      const at = importTime(actor, input.importedAt);
      const time = at ?? Date.now();
      const { boxes, statements } = await packBoxes(db, { id, warehouseId }, input.boxes);
      const details: ShippingPlan = { destination, boxes, batches: [], items: orderTotals(boxes) };
      await db.batch([
        db.insert(records).values({
          id, kind: 'outboundOrder', ownerId: warehouse.partnerId, warehouseId, title, notes, state: 'planned',
          details, createdAt: time, updatedAt: time, imported: at !== undefined,
        }),
        ...statements,
        auditChange(db, actor, 'outboundOrder', id, 'create', {
          state: 'planned', warehouseId, title, notes, ...details, ...(at !== undefined ? { import: true, date: at } : {}),
        }),
      ]);
    });
    return context.json({ id }, 201);
  });

  app.patch('/:id', async context => {
    const actor = context.get('actor');
    requirePartner(actor);
    const input = await body(context, editInput);
    await write(async () => {
      const row = await getPlan(db, actor, context.req.param('id'));
      const { title, notes, details: { destination } } = row;
      const from = { title, notes, destination };
      const to = { ...from, ...input };
      row.title = to.title;
      row.notes = to.notes;
      row.details.destination = to.destination;
      await save(actor, row, 'editPlan', updatePayload(from, to));
    });
    return context.json({ ok: true });
  });

  app.post('/:id/boxes', async context => {
    const actor = context.get('actor');
    requirePartner(actor);
    const input = await body(context, boxInput);
    const id = await write(async () => {
      const row = await getPlan(db, actor, context.req.param('id'));
      if (row.details.boxes.length >= 100) fail(409, 'A plan can contain at most 100 boxes');
      const { boxes: [box], statements } = await packBoxes(db, row, [input]);
      row.details.boxes.push(box);
      await save(actor, row, 'addBox', { box }, statements);
      return box.id;
    });
    return context.json({ id }, 201);
  });

  app.put('/:id/boxes/:boxId', async context => {
    const actor = context.get('actor');
    requirePartner(actor);
    const input = await body(context, boxInput);
    await write(async () => {
      const row = await getPlan(db, actor, context.req.param('id'));
      const from = pendingBox(row.details, context.req.param('boxId'));
      const { boxes: [to], statements } = await packBoxes(db, row, [input], from);
      row.details.boxes[row.details.boxes.indexOf(from)] = to;
      await save(actor, row, 'editBox', updatePayload(from, to, { boxId: from.id }, allKeys(from, to)), statements);
    });
    return context.json({ ok: true });
  });

  app.post('/:id/boxes/:boxId/release', async context => {
    const actor = context.get('actor');
    requirePartner(actor);
    await body(context, z.object({ confirmed: z.literal(true) }).strict());
    await write(async () => {
      const row = await getPlan(db, actor, context.req.param('id'));
      const box = pendingBox(row.details, context.req.param('boxId'));
      const statements = await moveBox(db, row, box, 'available');
      row.details.boxes.splice(row.details.boxes.indexOf(box), 1);
      await save(actor, row, 'releaseBox', { box }, statements);
    });
    return context.json({ ok: true });
  });

  app.post('/:id/batches', async context => {
    const actor = context.get('actor');
    requirePartner(actor);
    const { boxIds, date, inboundNumber } = await body(context, batchInput);
    const id = randomUUID();
    await write(async () => {
      const row = await getPlan(db, actor, context.req.param('id'));
      const active = activeAssignments(row.details);
      const batch: ShipmentBatch = {
        id, date, ...(inboundNumber ? { inboundNumber } : {}), createdAt: Date.now(),
        boxes: boxIds.map(boxId => ({ ...snapshot(pendingBox(row.details, boxId, active)), status: 'processing' })),
      };
      row.details.batches.push(batch);
      await save(actor, row, 'assignBatch', { batch });
    });
    return context.json({ id }, 201);
  });

  // OUT-08: History edits shared plan fields and batch fields in one audited write.
  app.patch('/:id/batches/:batchId', async context => {
    const actor = context.get('actor');
    requirePartner(actor);
    const input = await body(context, editBatchInput);
    const { id, batchId } = context.req.param();
    await write(async () => {
      const row = await getPlan(db, actor, id);
      const batch = row.details.batches.find(batch => batch.id === batchId);
      if (!batch) fail(404, 'Shipment batch not found');
      if ((input.title !== undefined || input.notes !== undefined) && batch.boxes.some(box => box.status === 'processing')) {
        fail(409, 'Edit the title and notes on the plan while this batch is processing');
      }
      const from = { title: row.title, notes: row.notes, date: batch.date ?? '', inboundNumber: batch.inboundNumber ?? '' };
      const to = { ...from, ...input };
      row.title = to.title;
      row.notes = to.notes;
      if (to.date) batch.date = to.date;
      else delete batch.date;
      if (to.inboundNumber) batch.inboundNumber = to.inboundNumber;
      else delete batch.inboundNumber;
      await save(actor, row, 'editBatch', updatePayload(from, to, { batchId }));
    });
    return context.json({ ok: true });
  });

  // All three entry points check the live batch and commit the selection exactly once.
  async function changeBoxes(actor: Actor, id: string, batchId: string, input: {
    boxIds: string[]; action: 'complete' | 'return' | 'restore'; confirmed?: boolean;
    from?: BatchBox['status']; updatedAt?: number; all?: boolean; single?: boolean;
  }) {
    const { action, boxIds } = input;
    requirePartner(actor);
    return write(async () => {
      const row = await getPlan(db, actor, id);
      const batch = row.details.batches.find(batch => batch.id === batchId);
      if (!batch) fail(404, 'Shipment batch not found');
      const selected = new Set(boxIds);
      const entries = batch.boxes.filter(box => selected.has(box.id));
      if (input.single && !entries.length) fail(404, 'Batch box not found');
      if (input.updatedAt !== undefined && input.updatedAt !== row.updatedAt) fail(409, 'Shipment changed');
      const from = input.from ?? entries[0]?.status;
      if (!from || entries.length !== boxIds.length || entries.some(box => box.status !== from) ||
          (input.all && batch.boxes.some(box => box.status === 'processing' && !selected.has(box.id)))) {
        fail(409, 'Shipment changed');
      }
      if (action === 'restore') {
        if (from !== 'returned') fail(409, 'Box is not returned');
      } else {
        if (from === 'returned' || (action === 'complete' && from !== 'processing')) fail(409, 'Box already processed');
        if (from === 'completed' && !input.confirmed) fail(400, 'Confirm the goods are still in the warehouse before restoring boxed stock');
      }
      const to = action === 'restore' ? 'processing' : action === 'complete' ? 'completed' : 'returned';
      const active = activeAssignments(row.details);
      const stock: StockChange[] = [];
      let units = 0;
      for (const entry of entries) {
        const box = row.details.boxes.find(box => box.id === entry.id);
        if (!box) fail(409, 'Box no longer belongs to this plan');
        if (action === 'restore') {
          if (restoreBlock(entry, box, active.has(entry.id))) fail(409, 'Box cannot be restored');
          await boxLines(db, row, box, 'boxed');
        } else if (action === 'complete' || from === 'completed') {
          stock.push(...await moveBox(db, row, box, action === 'complete' ? 'shipped' : 'boxed'));
        }
        units += box.items.reduce((sum, item) => sum + item.quantity, 0);
        entry.status = to;
      }
      const event = input.single ? (action === 'complete' ? 'completeBox' : 'returnBox')
        : action === 'complete' ? 'completeBatch' : action === 'restore' ? 'restoreBoxes' : 'returnBoxes';
      const scope = input.single ? { batchId, boxId: boxIds[0] } : { batchId, boxIds, quantity: units };
      await save(actor, row, event, updatePayload({ status: from }, { status: to }, scope), stock);
      return { count: entries.length, units };
    });
  }

  app.post('/:id/batches/:batchId/actions', async context => {
    const { id, batchId } = context.req.param();
    const input = await body(context, selectionInput);
    return context.json(await changeBoxes(context.get('actor'), id, batchId, input));
  });

  app.post('/:id/batches/:batchId/complete', async context => {
    const { id, batchId } = context.req.param();
    const input = await body(context, completeBatchInput);
    const result = await changeBoxes(context.get('actor'), id, batchId, { ...input, action: 'complete', all: true });
    return context.json({ completed: result.count, units: result.units });
  });

  app.post('/:id/batches/:batchId/boxes/:boxId/actions', async context => {
    const { id, batchId, boxId } = context.req.param();
    const input = await body(context, actionInput);
    await changeBoxes(context.get('actor'), id, batchId, { ...input, boxIds: [boxId], single: true });
    return context.json({ ok: true });
  });
  return app;
}
