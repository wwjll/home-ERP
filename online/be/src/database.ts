import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { migrateCompletedOrders } from './migrations/completed-orders.ts';
import * as schema from './schema.ts';

export const dataDirectory = () => resolve(process.env.DATA_DIR || '.data');

export async function openDatabase(directory: string) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const client = createClient({ url: pathToFileURL(join(directory, 'home-erp.sqlite')).href });
  const db = drizzle(client, { schema });
  try {
    await client.execute('PRAGMA foreign_keys = ON');
    await client.execute('PRAGMA journal_mode = WAL');
    await client.execute('PRAGMA busy_timeout = 5000');
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
    await migrateCompletedOrders(db);
    return { db, client };
  } catch (error) {
    client.close();
    throw error;
  }
}

export type Database = Awaited<ReturnType<typeof openDatabase>>['db'];
export type UserRole = typeof schema.users.$inferSelect.role;
type Person = { id: string; alias: string; username: string; role: UserRole };
export type Actor = Person & { warehouseId: string | null; warehouseIds: string[]; operator?: Person };
export const isAdmin = (actor: Actor) => actor.role !== 'partner';
export const signedInUser = (actor: Actor): Actor => actor.operator ? { ...actor.operator, warehouseId: null, warehouseIds: [] } : actor;

export function auditChange(db: Database, actor: Actor | null, entity: string, recordId: string, action: string, payload: Record<string, unknown> = {}) {
  return db.insert(schema.audit).values({
    id: randomUUID(), actor: actor?.operator?.id ?? actor?.id ?? null, onBehalfOf: actor?.operator ? actor.id : null, channel: actor ? 'web' : 'system',
    entity, recordId, action, payload, time: Date.now(),
  });
}

type Fields = Record<string, unknown>;
// AUD-01: an update records only the fields that changed, as `changes: { field: { from, to } }`, next to any context such as a reason.
// `keys` defaults to the fields in `after`, so a partial update ignores fields it did not send; pass both sides' keys for a full replacement.
export function updatePayload(before: Fields, after: Fields, context: Fields = {}, keys = Object.keys(after)) {
  const changes = Object.fromEntries(keys.filter((key) => JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null))
    .map((key) => [key, { from: before[key] ?? null, to: after[key] ?? null }]));
  return { ...context, changes };
}
export const allKeys = (before: Fields, after: Fields) => [...new Set([...Object.keys(before), ...Object.keys(after)])];
export function auditUpdate(db: Database, actor: Actor | null, entity: string, recordId: string, action: string, before: Fields, after: Fields,
  context: Fields = {}, keys?: string[]) {
  return auditChange(db, actor, entity, recordId, action, updatePayload(before, after, context, keys));
}

export function writeQueue() {
  let pending: Promise<unknown> = Promise.resolve();
  return function write<Result>(operation: () => Promise<Result>): Promise<Result> {
    const result = pending.then(operation);
    pending = result.catch(() => {});
    return result;
  };
}

export type Write = ReturnType<typeof writeQueue>;
