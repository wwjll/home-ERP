import { desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import type { ApiEnv } from '../auth.ts';
import { isAdmin } from '../database.ts';
import type { Database } from '../database.ts';
import { records, settlements } from '../schema.ts';

export function createSettlementRoutes(db: Database) {
  const app = new Hono<ApiEnv>();
  app.get('/settlements', async (context) => {
    const actor = context.get('actor');
    const scope = !isAdmin(actor) ? inArray(settlements.warehouseId, actor.warehouseIds) : undefined;
    return context.json(await db.select({
      id: settlements.id, recordId: settlements.recordId, title: records.title, warehouseId: settlements.warehouseId,
      amountCents: settlements.amountCents, currency: settlements.currency, createdAt: settlements.createdAt,
    }).from(settlements).innerJoin(records, eq(records.id, settlements.recordId)).where(scope).orderBy(desc(settlements.createdAt)));
  });
  return app;
}
