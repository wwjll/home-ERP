import { desc } from 'drizzle-orm';
import { Hono } from 'hono';
import type { ApiEnv } from '../auth.ts';
import type { Database } from '../database.ts';
import { audit } from '../schema.ts';
import { requireCapability } from '../permissions.ts';

export function createAuditRoutes(db: Database) {
  const app = new Hono<ApiEnv>();
  app.get('/audit', async (context) => {
    requireCapability(context.get('actor'), 'audit.read');
    return context.json(await db.select().from(audit).orderBy(desc(audit.time)).limit(200));
  });
  return app;
}
