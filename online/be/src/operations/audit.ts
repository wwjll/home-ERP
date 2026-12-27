import { randomUUID } from 'node:crypto';
import { desc, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../auth.ts';
import { auditChange } from '../database.ts';
import type { Database, Write } from '../database.ts';
import { fail } from '../errors.ts';
import { requireCapability } from '../permissions.ts';
import { audit, users } from '../schema.ts';
import { body, idInput } from '../validation.ts';

const limit = 200;
const selection = z.object({
  ids: z.array(idInput).min(1).max(limit).refine(ids => new Set(ids).size === ids.length, 'Duplicate log entry'),
}).strict();
const deletion = selection.extend({ confirmed: z.literal(true) });
const newest = [desc(audit.time), desc(audit.id)];

export function createAuditRoutes(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
  app.get('/audit', async (context) => {
    requireCapability(context.get('actor'), 'audit.read');
    return context.json(await db.select().from(audit).orderBy(...newest).limit(limit));
  });

  // Resolve the displayed IDs, even if newer writes have changed the latest 200.
  async function selected(ids: string[]) {
    const entries = await db.select().from(audit).where(inArray(audit.id, ids)).orderBy(...newest);
    if (entries.length !== ids.length) fail(409, 'The log selection has changed');
    return entries;
  }

  app.post('/audit/export', async context => {
    requireCapability(context.get('actor'), 'audit.manage');
    const { ids } = await body(context, selection);
    const entries = await selected(ids);
    const actors = [...new Set(entries.flatMap(row => [row.actor, row.onBehalfOf]).filter(id => id !== null))];
    const people = actors.length ? await db.select({ id: users.id, alias: users.alias }).from(users).where(inArray(users.id, actors)) : [];
    const names = new Map(people.map(person => [person.id, person.alias]));
    context.header('Content-Disposition', 'attachment; filename="home-erp-audit.json"');
    return context.json(entries.map(row => ({
      ...row, actorName: row.actor ? names.get(row.actor) ?? null : null,
      onBehalfOfName: row.onBehalfOf ? names.get(row.onBehalfOf) ?? null : null,
    })));
  });

  app.post('/audit/bulk-delete', async context => {
    const actor = context.get('actor');
    requireCapability(actor, 'audit.manage');
    const { ids } = await body(context, deletion);
    await write(async () => {
      await selected(ids);
      // AUD-02: leave one deletion event without retaining copies of the deleted payloads.
      await db.batch([
        db.delete(audit).where(inArray(audit.id, ids)),
        auditChange(db, actor, 'audit', randomUUID(), 'delete', { count: ids.length, ids }),
      ]);
    });
    return context.json({ deleted: ids.length });
  });
  return app;
}
