import { randomUUID } from 'node:crypto';
import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import { resolveCategory } from '../../../shared/product-categories.ts';
import type { ApiEnv } from '../auth.ts';
import { auditChange, auditUpdate } from '../database.ts';
import type { Database, Write } from '../database.ts';
import { fail } from '../errors.ts';
import { products } from '../schema.ts';
import { body, optionalText, required } from '../validation.ts';
import { requirePartner } from './shared.ts';

// Older clients can still send just one label for these non-preset categories.
const legacyLabels = [['Nebulizer', '雾化器'], ['Accessory', '配件'], ['Battery', '电池'], ['Humidifier', '湿化器']];
const productInput = z.object({
  code: required(48).transform((code) => code.toUpperCase()), category: optionalText(60), categoryZh: optionalText(60),
}).strict().transform(input => {
  const labels = resolveCategory(input.category, input.categoryZh);
  if (labels) return { code: input.code, ...labels };
  if (input.category && input.categoryZh) fail(400, 'Category translations do not match');
  const name = (input.category || input.categoryZh).toLowerCase();
  const legacy = legacyLabels.find(([en, zh]) => en.toLowerCase() === name || zh === name);
  if (!legacy) fail(400, 'Enter both category translations');
  return { code: input.code, category: legacy[0], categoryZh: legacy[1] };
});

export function createProductRoutes(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
  app.get('/products', async (context) => context.json(await db.select().from(products).orderBy(products.code)));
  app.post('/products', async (context) => {
    const actor = context.get('actor');
    // CAT-01: the partner adds and edits products; admins act as the partner (2026-12-21).
    requirePartner(actor);
    const input = await body(context, productInput);
    const id = randomUUID();
    await write(async () => {
      if (await db.select({ id: products.id }).from(products).where(eq(products.code, input.code)).get()) fail(409, 'Code already exists');
      const row = { ...input, createdAt: Date.now() };
      await db.batch([db.insert(products).values({ id, ...row }), auditChange(db, actor, 'product', id, 'create', row)]);
    });
    return context.json({ id }, 201);
  });
  app.patch('/products/:id', async (context) => {
    const actor = context.get('actor');
    requirePartner(actor);
    const id = context.req.param('id');
    const input = await body(context, productInput);
    await write(async () => {
      const current = await db.select().from(products).where(eq(products.id, id)).get();
      if (!current) fail(404, 'Product not found');
      if (await db.select({ id: products.id }).from(products).where(and(eq(products.code, input.code), ne(products.id, id))).get()) fail(409, 'Code already exists');
      const { id: _id, createdAt: _created, ...before } = current;
      await db.batch([
        db.update(products).set(input).where(eq(products.id, id)),
        auditUpdate(db, actor, 'product', id, 'edit', before, input),
      ]);
    });
    return context.json({ ok: true });
  });
  return app;
}
