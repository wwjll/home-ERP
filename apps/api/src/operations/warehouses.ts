import { randomUUID } from 'node:crypto';
import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../auth.ts';
import { homeInput } from '../address.ts';
import { auditChange, isAdmin } from '../database.ts';
import type { Database, Write } from '../database.ts';
import { fail } from '../errors.ts';
import { requireCapability } from '../permissions.ts';
import { users, warehouses } from '../schema.ts';
import { body, idInput } from '../validation.ts';
import { homeRow } from './shared.ts';

export function createWarehouseRoutes(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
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
  return app;
}
