import { randomUUID } from 'node:crypto';
import { and, eq, inArray, isNull, ne, or } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from './auth.ts';
import { auditChange, isAdmin } from './database.ts';
import type { Database, Write } from './database.ts';
import { fail } from './errors.ts';
import { getRecord } from './operations/shared.ts';
import { orderFields, orderFieldValues, records, warehouses } from './schema.ts';
import { body, idInput, required } from './validation.ts';

const definitionInput = z.object({
  name: required(60), nameZh: required(60), warehouseId: idInput.optional(), visibility: z.enum(['admin', 'view', 'edit']).default('edit'),
});
const valueInput = z.object({ fieldId: idInput, value: z.string().trim().max(500) });
const normalize = (text: string) => text.normalize('NFKC').toLowerCase();

// Partners may define and delete their own warehouse's columns once the owner approves the admin flow.
export const partnerColumns = false;

export function createOrderFields(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
  app.get('/order-fields', async (context) => {
    const actor = context.get('actor');
    const rec = context.req.query('rec');
    const order = rec ? await getRecord(db, actor, rec) : undefined;
    if (order && order.kind !== 'outboundOrder') fail(404, 'Order not found');
    const warehouseIds = order ? [order.warehouseId] : actor.warehouseIds;
    const scope = !isAdmin(actor) || order
      ? or(isNull(orderFields.warehouseId), inArray(orderFields.warehouseId, warehouseIds))
      : undefined;
    const visibility = isAdmin(actor) ? undefined : ne(orderFields.visibility, 'admin');
    const definitions = await db.select({
      id: orderFields.id, name: orderFields.name, nameZh: orderFields.nameZh, warehouseId: orderFields.warehouseId, visibility: orderFields.visibility,
    }).from(orderFields).where(and(scope, visibility)).orderBy(orderFields.name);
    const values = await db.select({
      fieldId: orderFieldValues.fieldId, recordId: orderFieldValues.recordId, value: orderFieldValues.value,
    }).from(orderFieldValues).innerJoin(orderFields, eq(orderFields.id, orderFieldValues.fieldId))
      .innerJoin(records, eq(records.id, orderFieldValues.recordId))
      .where(and(
        scope, visibility,
        rec ? eq(records.id, rec) : undefined,
        isAdmin(actor) ? undefined : inArray(records.warehouseId, actor.warehouseIds),
      ));
    return context.json({ definitions, values });
  });
  app.post('/order-fields', async (context) => {
    const actor = context.get('actor');
    if (!isAdmin(actor) && !partnerColumns) fail(403, 'Only administrators can add custom columns for now');
    const input = await body(context, definitionInput);
    const warehouseId = input.warehouseId ?? (isAdmin(actor) ? null : actor.warehouseId);
    if (!isAdmin(actor) && (!warehouseId || !actor.warehouseIds.includes(warehouseId))) fail(403, 'You may add fields only for your warehouse');
    const id = randomUUID();
    const { name, nameZh } = input;
    const scope = warehouseId ?? 'global';
    const normalizedName = normalize(name);
    const visibility = isAdmin(actor) ? input.visibility : 'edit';
    await write(async () => {
      if (warehouseId && !await db.select().from(warehouses).where(eq(warehouses.id, warehouseId)).get()) fail(404, 'Warehouse not found');
      const existing = await db.select({ normalizedName: orderFields.normalizedName, nameZh: orderFields.nameZh }).from(orderFields)
        .where(warehouseId ? or(isNull(orderFields.warehouseId), eq(orderFields.warehouseId, warehouseId)) : undefined);
      if (existing.some((field) => field.normalizedName === normalizedName || normalize(field.nameZh) === normalize(nameZh))) {
        fail(409, 'A field with that name already shows on the same orders');
      }
      await db.batch([
        db.insert(orderFields).values({ id, name, nameZh, normalizedName, scope, warehouseId, visibility }),
        auditChange(db, actor, 'orderField', id, 'create', { name, nameZh, warehouseId, visibility }),
      ]);
    });
    return context.json({ id }, 201);
  });
  app.delete('/order-fields/:id', async (context) => {
    const actor = context.get('actor');
    const id = context.req.param('id');
    let deleted = 0;
    await write(async () => {
      const field = await db.select().from(orderFields).where(eq(orderFields.id, id)).get();
      const own = partnerColumns && !isAdmin(actor) && field?.warehouseId != null && actor.warehouseIds.includes(field.warehouseId);
      if (!field || (!isAdmin(actor) && !own)) fail(404, 'Field not found');
      const values = await db.select({ recordId: orderFieldValues.recordId }).from(orderFieldValues).where(eq(orderFieldValues.fieldId, id));
      deleted = values.length;
      await db.batch([
        db.delete(orderFieldValues).where(eq(orderFieldValues.fieldId, id)),
        db.delete(orderFields).where(eq(orderFields.id, id)),
        auditChange(db, actor, 'orderField', id, 'delete', {
          name: field.name, nameZh: field.nameZh, warehouseId: field.warehouseId, visibility: field.visibility, values: deleted,
        }),
      ]);
    });
    return context.json({ deleted });
  });
  app.put('/records/:id/fields', async (context) => {
    const actor = context.get('actor');
    const { fieldId, value } = await body(context, valueInput);
    await write(async () => {
      const order = await getRecord(db, actor, context.req.param('id'));
      if (order.kind !== 'outboundOrder') fail(404, 'Order not found');
      if (!isAdmin(actor) && order.state !== 'draft') fail(409, 'Only draft orders can be edited');
      const field = await db.select().from(orderFields).where(eq(orderFields.id, fieldId)).get();
      if (!field || (field.warehouseId && field.warehouseId !== order.warehouseId) || (!isAdmin(actor) && field.visibility !== 'edit')) {
        fail(404, 'Editable field not found');
      }
      const filter = and(eq(orderFieldValues.fieldId, fieldId), eq(orderFieldValues.recordId, order.id));
      const previous = await db.select().from(orderFieldValues).where(filter).get();
      if ((previous?.value ?? '') === value) return;
      const change = value
        ? db.insert(orderFieldValues).values({ fieldId, recordId: order.id, value })
          .onConflictDoUpdate({ target: [orderFieldValues.fieldId, orderFieldValues.recordId], set: { value } })
        : db.delete(orderFieldValues).where(filter);
      await db.batch([
        change,
        db.update(records).set({ updatedAt: Date.now() }).where(eq(records.id, order.id)),
        auditChange(db, actor, order.kind, order.id, 'setCustomField', {
          field: field.name, visibility: field.visibility, from: previous?.value ?? null, to: value || null,
        }),
      ]);
    });
    return context.json({ ok: true });
  });
  return app;
}
