import { and, desc, eq, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import type { ApiEnv } from '../auth.ts';
import { isAdmin } from '../database.ts';
import type { Database } from '../database.ts';
import { records } from '../schema.ts';
import { recordKind } from '../validation.ts';
import { getRecord } from './shared.ts';
import { planViews } from './shipping-plans.ts';

// The records table can contain historical rows. Only expose outbound orders.
export function createRecordRoutes(db: Database) {
  const app = new Hono<ApiEnv>();
  app.get('/records', async (context) => {
    const actor = context.get('actor');
    const kind = recordKind.parse(context.req.query('kind'));
    const scope = isAdmin(actor) ? undefined : inArray(records.warehouseId, actor.warehouseIds);
    const rows = await db.select().from(records).where(and(eq(records.kind, kind), scope)).orderBy(desc(records.updatedAt));
    return context.json(await planViews(db, rows));
  });
  app.get('/records/:id', async (context) => {
    const record = await getRecord(db, context.get('actor'), context.req.param('id'));
    const [view] = await planViews(db, [record]);
    return context.json(view);
  });
  return app;
}
