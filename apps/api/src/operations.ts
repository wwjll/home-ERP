import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, inArray, ne, notInArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from './auth.ts';
import { formatAddress, homeInput, homeName } from './address.ts';
import type { HomeAddress } from './address.ts';
import { auditChange, isAdmin, signedInUser } from './database.ts';
import type { Actor, Database, Write } from './database.ts';
import { fail } from './errors.ts';
import { hashPassword } from './password.ts';
import { can, requireCapability } from './permissions.ts';
import { audit, processing, products, receipts, records, sessions, settlements, stockLines, users, warehouses } from './schema.ts';
import type { Box, OrderLine } from './schema.ts';
import {
  body, currencyInput, idInput, importInput, optionalText, passwordInput, recordKind, referenceInput, required, usernameInput,
} from './validation.ts';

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
export function requireAdmin(actor: Actor) {
  if (!isAdmin(actor)) fail(403, 'Administrator access required');
}
function importTime(actor: Actor, at: number | undefined) {
  if (at === undefined) return undefined;
  if (!can(signedInUser(actor), 'records.import')) fail(403, 'Only the super admin can import past records');
  if (at > Date.now() + 24 * 60 * 60 * 1000) fail(400, 'An import date cannot be in the future');
  return at;
}
const offStock: StockLine['status'][] = ['shipped', 'disposed'];

const quantityInput = z.number().int().min(1).max(100000);
const countInput = z.number().int().min(0).max(100000);
const centsInput = z.number().int().min(0).max(100000000);
const peopleInput = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), alias: required(80), username: usernameInput, password: passwordInput }),
  z.object({
    role: z.literal('partner'), alias: required(80), username: usernameInput, password: passwordInput,
    warehouses: z.array(homeInput).min(1).max(10),
  }),
]);
const categoryLabels = [["Mask","面罩"], ["Nebulizer","雾化器"], ["Accessory","配件"], ["Battery","电池"], ["Humidifier","湿化器"]];
const productInput = z.object({
  code: required(48).transform((code) => code.toUpperCase()), category: optionalText(60), categoryZh: optionalText(60),
  importedAt: importInput,
}).strict().transform(input => {
  if (Boolean(input.category) === Boolean(input.categoryZh)) return input;
  const name = (input.category || input.categoryZh).toLowerCase();
  const labels = categoryLabels.find(([en, zh]) => en.toLowerCase() === name || zh === name);
  if (!labels) fail(400, 'Enter both category translations');
  return { ...input, category: labels[0], categoryZh: labels[1] };
});
const profileInput = z.object({ alias: required(80) }).strict();
const homeRow = (alias: string, home: HomeAddress, taken: string[]) => ({ ...home, name: homeName(alias, home.city, taken), location: formatAddress(home) });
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
const stockLineInput = z.object({ notes: optionalText(4000).optional(), multipleReturns: z.boolean().optional(), settled: z.boolean().optional() })
  .strict().refine((input) => Object.values(input).some((value) => value !== undefined), 'Nothing to change');
const stockLineView = z.enum(['active', 'shipped', 'all']).default('active');
const boxInput = z.object({
  items: z.array(z.object({ productId: idInput, quantity: quantityInput })).min(1).max(50),
  sizeCm: optionalText(40), weightKg: z.number().positive().max(1000).optional(),
  label: optionalText(200),
}).strict();
const orderInput = z.object({
  destination: optionalText(200), tracking: optionalText(100), boxes: z.array(boxInput).min(1).max(100),
});
function orderDetails(input: z.output<typeof orderInput>) {
  const totals = new Map<string, number>();
  const boxes: Box[] = input.boxes.map(({ items, sizeCm, weightKg, label }) => {
    if (new Set(items.map((item) => item.productId)).size !== items.length) fail(400, 'Add each product to a box once');
    for (const item of items) totals.set(item.productId, (totals.get(item.productId) ?? 0) + item.quantity);
    return { items, sizeCm, ...(weightKg === undefined ? {} : { weightKg }), ...(label ? { label } : {}) };
  });
  const items: OrderLine[] = [...totals].map(([productId, quantity]) => ({ productId, quantity }));
  return { destination: input.destination, tracking: input.tracking, items, boxes };
}
const recordInput = z.discriminatedUnion('kind', [
  orderInput.extend({
    kind: z.literal('outboundOrder'), warehouseId: idInput, title: required(120), notes: optionalText(4000), importedAt: importInput,
  }),
  z.object({
    kind: z.literal('task'), warehouseId: idInput, title: required(120), notes: optionalText(4000),
    due: z.iso.date().optional(), referenceUrl: referenceInput, rewardCents: centsInput, currency: currencyInput,
  }),
  z.object({
    kind: z.literal('request'), warehouseId: idInput.optional(), title: required(120), notes: optionalText(4000), date: z.iso.date(),
    category: z.enum(['reimbursement', 'workClaim']), amountCents: centsInput.min(1), currency: currencyInput,
  }),
]);
const actionInput = z.object({
  action: z.enum(['submit', 'recall', 'complete', 'cancel', 'start', 'approve', 'reject', 'withdraw']),
  reason: optionalText(1000), result: optionalText(4000), amountCents: centsInput.optional(),
});

export function recordActions(actor: Actor, record: RecordRow) {
  if (!visibleRecord(actor, record)) return [];
  const admin = isAdmin(actor);
  if (record.kind === 'outboundOrder') {
    if (record.state === 'draft') return admin ? [] : ['submit', 'cancel'];
    if (record.state === 'submitted') return admin ? ['complete', 'recall', 'cancel'] : ['recall', 'cancel'];
  }
  if (record.kind === 'task') {
    if (record.state === 'assigned') return admin ? ['cancel'] : ['start'];
    if (record.state === 'inProgress') return admin ? ['cancel'] : ['submit'];
    if (record.state === 'submitted' && admin) return ['approve', 'reject', 'cancel'];
  }
  if (record.kind === 'request' && record.state === 'submitted') return admin ? ['approve', 'reject'] : ['withdraw'];
  return [];
}

async function warehouseFor(db: Database, actor: Actor, id: string) {
  if (!isAdmin(actor) && !actor.warehouseIds.includes(id)) fail(404, 'Warehouse not found');
  const warehouse = await db.select().from(warehouses).where(eq(warehouses.id, id)).get();
  if (!warehouse) fail(404, 'Warehouse not found');
  return warehouse;
}

async function validateOrder(db: Database, items: OrderLine[]) {
  const productIds = new Set(items.map((item) => item.productId));
  if (items.length !== productIds.size) fail(400, 'Add each product to the order once');
  for (const productId of productIds) {
    if (!await db.select({ id: products.id }).from(products).where(eq(products.id, productId)).get()) fail(404, 'Product not found');
  }
}

type StockLine = typeof stockLines.$inferSelect;

function splitLine(db: Database, line: StockLine, quantity: number, changes: Partial<StockLine>) {
  if (quantity === line.quantity) return { id: line.id, statements: [db.update(stockLines).set(changes).where(eq(stockLines.id, line.id))] };
  const id = randomUUID();
  return { id, statements: [
    db.update(stockLines).set({ quantity: line.quantity - quantity }).where(eq(stockLines.id, line.id)),
    db.insert(stockLines).values({ ...line, ...changes, id, quantity }),
  ] };
}

async function shiftOrderStock(db: Database, record: RecordRow, productId: string, quantity: number, target: 'boxed' | 'available' | 'shipped') {
  const statements = [];
  const releasing = target === 'available';
  const lines = await db.select().from(stockLines).where(and(eq(stockLines.warehouseId, record.warehouseId),
    eq(stockLines.productId, productId), eq(stockLines.status, releasing ? 'shipped' : 'available'),
    releasing ? eq(stockLines.recordId, record.id) : undefined)).orderBy(asc(stockLines.createdAt), asc(stockLines.id));
  let left = quantity;
  for (const line of lines) {
    if (!left) break;
    const take = Math.min(left, line.quantity);
    statements.push(...splitLine(db, line, take, { status: target, recordId: releasing ? null : record.id }).statements);
    left -= take;
  }
  if (left) fail(409, releasing ? 'Not enough shipped stock on this order' : 'Not enough available stock for this order');
  return statements;
}

async function reconcileShipment(db: Database, record: RecordRow, previous: OrderLine[], next: OrderLine[]) {
  const changes = new Map(previous.map(item => [item.productId, -item.quantity]));
  for (const item of next) changes.set(item.productId, (changes.get(item.productId) ?? 0) + item.quantity);
  const statements = [];
  for (const [productId, delta] of changes) {
    if (delta) statements.push(...await shiftOrderStock(db, record, productId, Math.abs(delta), delta > 0 ? 'shipped' : 'available'));
  }
  return statements;
}

async function moveStock(db: Database, record: RecordRow, items: OrderLine[], action: 'submit' | 'release' | 'complete') {
  const statements = [];
  if (action === 'submit') {
    for (const item of items) statements.push(...await shiftOrderStock(db, record, item.productId, item.quantity, 'boxed'));
    return statements;
  }
  const boxed = await db.select().from(stockLines).where(and(eq(stockLines.recordId, record.id), eq(stockLines.status, 'boxed')));
  for (const item of items) {
    const total = boxed.filter((line) => line.productId === item.productId).reduce((sum, line) => sum + line.quantity, 0);
    if (total !== item.quantity) fail(409, 'Boxed stock no longer matches this order');
  }
  if (boxed.length) {
    statements.push(db.update(stockLines).set(action === 'complete' ? { status: 'shipped' } : { status: 'available', recordId: null })
      .where(inArray(stockLines.id, boxed.map((line) => line.id))));
  }
  return statements;
}

async function stockLineFor(db: Database, actor: Actor, id: string) {
  const line = await db.select().from(stockLines).where(eq(stockLines.id, id)).get();
  if (!line || (!isAdmin(actor) && !actor.warehouseIds.includes(line.warehouseId))) fail(404, 'Stock line not found');
  return line;
}

export function createOperations(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
  app.get('/people', async (context) => {
    requireAdmin(context.get('actor'));
    const people = await db.select({
      id: users.id, alias: users.alias, username: users.username, role: users.role, active: users.active,
    }).from(users).orderBy(users.alias);
    const homes = await db.select().from(warehouses).orderBy(warehouses.name);
    return context.json(people.map(person => {
      const owned = homes.filter(home => home.partnerId === person.id);
      const single = owned.length === 1 ? owned[0] : null;
      return { ...person, warehouses: owned, warehouse: single?.name ?? null, location: single?.location ?? null };
    }));
  });
  app.post('/people', async (context) => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const input = await body(context, peopleInput);
    if (input.role === 'admin' && !can(actor, 'accounts.admins')) fail(403, 'Only the owner can create an administrator');
    const id = randomUUID();
    await write(async () => {
      if (await db.select({ id: users.id }).from(users).where(eq(users.username, input.username)).get()) fail(409, 'Username already exists');
      const passwordHash = await hashPassword(input.password);
      const statements = [];
      if (input.role === 'partner') {
        const taken: string[] = [];
        for (const home of input.warehouses) {
          const warehouseId = randomUUID();
          const row = homeRow(input.alias, home, taken);
          taken.push(row.name);
          statements.push(db.insert(warehouses).values({ id: warehouseId, ...row, partnerId: id }),
            auditChange(db, actor, 'warehouse', warehouseId, 'create', row));
        }
      }
      await db.batch([
        db.insert(users).values({ id, username: input.username, alias: input.alias, role: input.role, passwordHash }),
        ...statements, auditChange(db, actor, 'user', id, 'create', { username: input.username, role: input.role }),
      ]);
    });
    return context.json({ id }, 201);
  });
  app.patch('/people/:id', async (context) => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const id = context.req.param('id');
    const input = await body(context, z.union([
      z.object({ password: passwordInput }).strict(), z.object({ active: z.boolean() }).strict(), profileInput,
    ]));
    await write(async () => {
      const target = await db.select().from(users).where(eq(users.id, id)).get();
      if (!target) fail(404, 'Account not found');
      if (!('password' in input) && !('active' in input)) {
        requireCapability(actor, 'accounts.edit');
        if (target.role !== 'partner' && !can(actor, 'accounts.admins')) fail(403, 'You cannot edit this account');
        const statements = [];
        if (input.alias !== target.alias) {
          const taken = await db.select({ id: users.id }).from(users)
            .where(and(sql`lower(${users.alias}) = lower(${input.alias})`, ne(users.id, target.id))).get();
          if (taken) fail(409, 'Another account already uses that alias');
          statements.push(db.update(users).set({ alias: input.alias }).where(eq(users.id, target.id)),
            auditChange(db, actor, 'user', target.id, 'edit', { alias: { from: target.alias, to: input.alias } }));
          const homes = await db.select().from(warehouses).where(eq(warehouses.partnerId, target.id)).orderBy(warehouses.name);
          const names: string[] = [];
          for (const home of homes.filter((row) => row.city)) {
            const name = homeName(input.alias, home.city, names);
            names.push(name);
            if (name !== home.name) {
              statements.push(db.update(warehouses).set({ name }).where(eq(warehouses.id, home.id)),
                auditChange(db, actor, 'warehouse', home.id, 'edit', { name: { from: home.name, to: name } }));
            }
          }
        }
        const [first, ...rest] = statements;
        if (first) await db.batch([first, ...rest]);
        return;
      }
      if (target.id === actor.id || target.role === 'superAdmin' || (target.role === 'admin' && !can(actor, 'accounts.admins'))) {
        fail(403, 'You cannot manage this account here');
      }
      const changes = 'password' in input ? { passwordHash: await hashPassword(input.password), failures: 0, lockedUntil: null } : input;
      await db.batch([
        db.update(users).set(changes).where(eq(users.id, target.id)),
        db.delete(sessions).where(eq(sessions.userId, target.id)),
        auditChange(db, actor, 'user', target.id, 'password' in input ? 'resetPassword' : input.active ? 'activate' : 'deactivate'),
      ]);
    });
    return context.json({ ok: true });
  });
  app.post('/warehouses', async context => {
    const actor = context.get('actor');
    requireCapability(actor, 'warehouses.edit');
    const { partnerId, home } = await body(context, z.object({ partnerId: idInput, home: homeInput }).strict());
    const id = randomUUID();
    await write(async () => {
      const partner = await db.select().from(users).where(and(eq(users.id, partnerId), eq(users.role, 'partner'), eq(users.active, true))).get();
      if (!partner) fail(404, 'Active partner not found');
      const taken = (await db.select({ name: warehouses.name }).from(warehouses).where(eq(warehouses.partnerId, partnerId))).map((row) => row.name);
      const row = homeRow(partner.alias, home, taken);
      await db.batch([db.insert(warehouses).values({ id, ...row, partnerId }), auditChange(db, actor, 'warehouse', id, 'create', row)]);
    });
    return context.json({ id }, 201);
  });
  app.patch('/warehouses/:id', async context => {
    const actor = context.get('actor');
    requireCapability(actor, 'warehouses.edit');
    const id = context.req.param('id');
    const input = await body(context, homeInput);
    await write(async () => {
      const home = await db.select().from(warehouses).where(eq(warehouses.id, id)).get();
      if (!home) fail(404, 'Warehouse not found');
      const partner = await db.select({ alias: users.alias }).from(users).where(eq(users.id, home.partnerId)).get();
      const taken = (await db.select({ name: warehouses.name }).from(warehouses).where(and(eq(warehouses.partnerId, home.partnerId), ne(warehouses.id, id))))
        .map((row) => row.name);
      const row = homeRow(partner?.alias ?? '', input, taken);
      const { id: _id, partnerId: _partner, ...before } = home;
      await db.batch([db.update(warehouses).set(row).where(eq(warehouses.id, id)),
        auditChange(db, actor, 'warehouse', id, 'edit', { from: before, to: row })]);
    });
    return context.json({ ok: true });
  });
  app.get('/warehouses', async (context) => {
    const actor = context.get('actor');
    return context.json(await db.select().from(warehouses)
      .where(isAdmin(actor) ? undefined : eq(warehouses.partnerId, actor.id)).orderBy(warehouses.name));
  });
  app.get('/products', async (context) => context.json(await db.select().from(products).orderBy(products.code)));
  app.post('/products', async (context) => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const { importedAt, ...input } = await body(context, productInput);
    const at = importTime(actor, importedAt);
    const id = randomUUID();
    await write(async () => {
      if (await db.select({ id: products.id }).from(products).where(eq(products.code, input.code)).get()) fail(409, 'Code already exists');
      const row = { ...input, createdAt: at ?? Date.now(), imported: at !== undefined };
      await db.batch([db.insert(products).values({ id, ...row }), auditChange(db, actor, 'product', id, 'create', { ...row, ...(at ? { import: true } : {}) })]);
    });
    return context.json({ id }, 201);
  });
  app.patch('/products/:id', async (context) => {
    const actor = context.get('actor');
    requireCapability(actor, 'products.edit');
    const id = context.req.param('id');
    const { importedAt: _importedAt, ...input } = await body(context, productInput);
    await write(async () => {
      const current = await db.select().from(products).where(eq(products.id, id)).get();
      if (!current) fail(404, 'Product not found');
      if (await db.select({ id: products.id }).from(products).where(and(eq(products.code, input.code), ne(products.id, id))).get()) fail(409, 'Code already exists');
      const { id: _id, createdAt: _created, imported: _imported, ...before } = current;
      await db.batch([
        db.update(products).set(input).where(eq(products.id, id)),
        auditChange(db, actor, 'product', id, 'edit', { from: before, to: input }),
      ]);
    });
    return context.json({ ok: true });
  });
  app.get('/inventory', async (context) => {
    const actor = context.get('actor');
    if (!isAdmin(actor) && !actor.warehouseIds.length) return context.json([]);
    const total = (status?: StockLine['status']) => sql<number>`coalesce(sum(case when ${status ? sql`${stockLines.status} = ${status}` : sql`1`} then ${stockLines.quantity} end), 0)`.mapWith(Number);
    return context.json(await db.select({
      warehouseId: stockLines.warehouseId, warehouse: warehouses.name, productId: stockLines.productId, code: products.code, category: products.category, categoryZh: products.categoryZh,
      onHand: total(), pending: total('pending'), available: total('available'), boxed: total('boxed'),
    }).from(stockLines).innerJoin(products, eq(stockLines.productId, products.id)).innerJoin(warehouses, eq(stockLines.warehouseId, warehouses.id))
      .where(and(notInArray(stockLines.status, offStock), isAdmin(actor) ? undefined : inArray(stockLines.warehouseId, actor.warehouseIds)))
      .groupBy(stockLines.warehouseId, stockLines.productId).orderBy(warehouses.name, products.code));
  });
  app.get('/stock-lines', async (context) => {
    const actor = context.get('actor');
    if (!isAdmin(actor) && !actor.warehouseIds.length) return context.json([]);
    const view = stockLineView.parse(context.req.query('view'));
    const status = view === 'all' ? undefined : view === 'shipped' ? eq(stockLines.status, 'shipped') : notInArray(stockLines.status, offStock);
    return context.json(await db.select({
      id: stockLines.id, warehouseId: stockLines.warehouseId, warehouse: warehouses.name, productId: stockLines.productId, code: products.code,
      category: products.category, categoryZh: products.categoryZh, receiptId: stockLines.receiptId, recordId: stockLines.recordId, record: records.title,
      quantity: stockLines.quantity, status: stockLines.status, settled: stockLines.settled, multipleReturns: stockLines.multipleReturns,
      notes: stockLines.notes, createdAt: stockLines.createdAt,
    }).from(stockLines).innerJoin(products, eq(stockLines.productId, products.id)).innerJoin(warehouses, eq(stockLines.warehouseId, warehouses.id))
      .leftJoin(records, eq(stockLines.recordId, records.id))
      .where(and(status, isAdmin(actor) ? undefined : inArray(stockLines.warehouseId, actor.warehouseIds)))
      .orderBy(warehouses.name, products.code, asc(stockLines.createdAt), asc(stockLines.id)));
  });
  app.patch('/stock-lines/:id', async (context) => {
    const actor = context.get('actor');
    const input = await body(context, stockLineInput);
    if (input.settled !== undefined) requireAdmin(actor);
    await write(async () => {
      const line = await stockLineFor(db, actor, context.req.param('id'));
      const from: Record<string, unknown> = {};
      const to: Record<string, unknown> = {};
      for (const key of ['notes', 'multipleReturns', 'settled'] as const) {
        if (input[key] !== undefined && input[key] !== line[key]) {
          from[key] = line[key];
          to[key] = input[key];
        }
      }
      if (!Object.keys(to).length) return;
      await db.batch([
        db.update(stockLines).set(to).where(eq(stockLines.id, line.id)),
        auditChange(db, actor, 'stockLine', line.id, 'edit', { from, to }),
      ]);
    });
    return context.json({ ok: true });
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
  app.get('/records', async (context) => {
    const actor = context.get('actor');
    const kind = recordKind.parse(context.req.query('kind'));
    const scope = !isAdmin(actor)
      ? kind === 'outboundOrder' ? inArray(records.warehouseId, actor.warehouseIds) : eq(records.ownerId, actor.id)
      : undefined;
    const rows = await db.select().from(records).where(and(eq(records.kind, kind), scope)).orderBy(desc(records.updatedAt));
    return context.json(rows.map((row) => ({ ...row, actions: recordActions(actor, row) })));
  });
  app.get('/records/:id', async (context) => {
    const actor = context.get('actor');
    const record = await getRecord(db, actor, context.req.param('id'));
    const history = await db.select().from(audit).where(and(eq(audit.entity, record.kind), eq(audit.recordId, record.id))).orderBy(desc(audit.time));
    return context.json({
      ...record, actions: recordActions(actor, record),
      history: isAdmin(actor) ? history : history.filter((event) => event.payload.visibility !== 'admin'),
    });
  });
  app.post('/records', async (context) => {
    const actor = context.get('actor');
    const input = await body(context, recordInput);
    const id = randomUUID();
    await write(async () => {
      if (input.kind === 'task') requireAdmin(actor);
      if (input.kind === 'outboundOrder' && isAdmin(actor)) fail(403, 'Act as the partner to create an outbound order');
      if (input.kind === 'request' && isAdmin(actor)) fail(403, 'A partner account is required to submit a request');
      const warehouseId = input.warehouseId ?? actor.warehouseId;
      if (!warehouseId) fail(400, 'Select a warehouse');
      const warehouse = await warehouseFor(db, actor, warehouseId);
      const at = input.kind === 'outboundOrder' ? importTime(actor, input.importedAt) : undefined;
      const time = at ?? Date.now();
      const common = { id, warehouseId: warehouse.id, title: input.title, notes: input.notes, createdAt: time, updatedAt: time, imported: at !== undefined };
      const order = input.kind === 'outboundOrder' ? orderDetails(input) : null;
      const record: typeof records.$inferInsert = input.kind === 'outboundOrder'
        ? { ...common, kind: input.kind, ownerId: warehouse.partnerId, state: 'draft', details: order! }
        : input.kind === 'task'
          ? { ...common, kind: input.kind, ownerId: warehouse.partnerId, state: 'assigned',
            details: { rewardCents: input.rewardCents, currency: input.currency, due: input.due, referenceUrl: input.referenceUrl } }
          : { ...common, kind: input.kind, ownerId: actor.id, state: 'submitted',
            details: { category: input.category, currency: input.currency, requestedCents: input.amountCents, date: input.date } };
      if (order) await validateOrder(db, order.items);
      await db.batch([
        db.insert(records).values(record),
        auditChange(db, actor, record.kind, id, 'create', { state: record.state, ...(at ? { import: true, date: at } : {}) }),
      ]);
    });
    return context.json({ id }, 201);
  });
  app.patch('/records/:id', async (context) => {
    const actor = context.get('actor');
    const input = await body(context, orderInput.extend({ title: required(120), notes: optionalText(4000) }));
    await write(async () => {
      const record = await getRecord(db, actor, context.req.param('id'));
      if (record.kind !== 'outboundOrder' || !('items' in record.details) || !['draft', 'completed'].includes(record.state)) {
        fail(409, 'Only draft and completed orders can be edited');
      }
      if (record.state === 'draft' && isAdmin(actor)) fail(403, 'Act as the partner to edit a draft order');
      if (record.state === 'completed') requireCapability(actor, 'orders.editCompleted');
      const details = orderDetails(input);
      await validateOrder(db, details.items);
      const stockChanges = record.state === 'completed' ? await reconcileShipment(db, record, record.details.items, details.items) : [];
      await db.batch([
        db.update(records).set({ title: input.title, notes: input.notes, details, updatedAt: Date.now() }).where(eq(records.id, record.id)),
        ...stockChanges,
        auditChange(db, actor, record.kind, record.id, 'edit', {
          from: { title: record.title, notes: record.notes, ...record.details },
          to: { title: input.title, notes: input.notes, ...details },
        }),
      ]);
    });
    return context.json({ ok: true });
  });
  app.post('/records/:id/actions', async (context) => {
    const actor = context.get('actor');
    const input = await body(context, actionInput);
    const state = await write(async () => {
      const record = await getRecord(db, actor, context.req.param('id'));
      if (!recordActions(actor, record).includes(input.action)) fail(409, 'This action is unavailable in the current state');
      if ((input.action === 'reject' || (input.action === 'cancel' && record.state !== 'draft')) && !input.reason) fail(400, 'A reason is required');
      let details = record.details;
      const statements = [];
      let next: string = record.state;
      if (record.kind === 'outboundOrder' && 'items' in details) {
        if (input.action === 'submit' || input.action === 'complete') {
          statements.push(...await moveStock(db, record, details.items, input.action));
          next = input.action === 'submit' ? 'submitted' : 'completed';
        } else {
          if (record.state === 'submitted') statements.push(...await moveStock(db, record, details.items, 'release'));
          next = input.action === 'recall' ? 'draft' : 'cancelled';
        }
      } else if (record.kind === 'task' && 'rewardCents' in details) {
        if (input.action === 'start' || input.action === 'reject') next = 'inProgress';
        if (input.action === 'submit') {
          next = 'submitted';
          details = { ...details, result: input.result };
        }
        if (input.action === 'cancel') next = 'cancelled';
        if (input.action === 'approve') {
          next = 'approved';
          if (details.rewardCents) statements.push(
            db.insert(settlements).values({ id: randomUUID(), recordId: record.id, warehouseId: record.warehouseId,
              amountCents: details.rewardCents, currency: details.currency, createdAt: Date.now() }),
          );
        }
      } else if (record.kind === 'request' && 'requestedCents' in details) {
        if (input.action === 'approve') {
          next = 'approved';
          const approvedCents = input.amountCents ?? details.requestedCents;
          if (approvedCents) statements.push(
            db.insert(settlements).values({ id: randomUUID(), recordId: record.id, warehouseId: record.warehouseId,
              amountCents: approvedCents, currency: details.currency, createdAt: Date.now() }),
          );
          details = { ...details, approvedCents };
        }
        if (input.action === 'reject') next = 'rejected';
        if (input.action === 'withdraw') next = 'withdrawn';
      }
      if (record.state === next) fail(409, 'Invalid record transition');
      await db.batch([
        db.update(records).set({ state: next, reason: input.reason || null, details, updatedAt: Date.now() }).where(eq(records.id, record.id)),
        ...statements,
        auditChange(db, actor, record.kind, record.id, input.action, { from: record.state, to: next, reason: input.reason || undefined }),
      ]);
      return next;
    });
    return context.json({ state });
  });
  app.get('/settlements', async (context) => {
    const actor = context.get('actor');
    const scope = !isAdmin(actor) ? inArray(settlements.warehouseId, actor.warehouseIds) : undefined;
    return context.json(await db.select({
      id: settlements.id, recordId: settlements.recordId, title: records.title, warehouseId: settlements.warehouseId,
      amountCents: settlements.amountCents, currency: settlements.currency, createdAt: settlements.createdAt,
    }).from(settlements).innerJoin(records, eq(records.id, settlements.recordId)).where(scope).orderBy(desc(settlements.createdAt)));
  });
  app.get('/audit', async (context) => {
    requireAdmin(context.get('actor'));
    return context.json(await db.select().from(audit).orderBy(desc(audit.time)).limit(200));
  });
  return app;
}
