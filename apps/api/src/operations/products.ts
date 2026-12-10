import { randomUUID } from 'node:crypto';
import { and, eq, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../auth.ts';
import { auditChange } from '../database.ts';
import type { Database, Write } from '../database.ts';
import { fail } from '../errors.ts';
import { requireCapability } from '../permissions.ts';
import { products } from '../schema.ts';
import { body, importInput, optionalText, required } from '../validation.ts';
import { importTime, requireAdmin } from './shared.ts';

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

export function createProductRoutes(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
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
  return app;
}
