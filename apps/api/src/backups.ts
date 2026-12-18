import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, readdir, rename, stat, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';
import type { Client } from '@libsql/client';
import { and, max, ne, notInArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from './auth.ts';
import { auditChange, auditUpdate, isAdmin } from './database.ts';
import type { Actor, Database, Write } from './database.ts';
import { sourceOf } from './debug.ts';
import { fail } from './errors.ts';
import type { FileCap } from './files.ts';
import { requireAdmin } from './operations/shared.ts';
import { audit } from './schema.ts';
import { capBytes, readStorageSettings, saveStorageSettings, storageInput } from './storage-settings.ts';
import { body } from './validation.ts';

export type Backup = { name: string; time: number; size: number };
export type BackupStore = {
  list(): Promise<Backup[]>; take(): Promise<Backup>; path(name: string): string; remove(name: string): Promise<void>;
};

// BKP-02: owner-only SQLite snapshots of one data set, named `home-erp-<data set>-<UTC time>.sqlite`, newest first.
export function configureBackups(client: Client, dataDirectory: string, folder = resolve('.file', 'db_cp')): BackupStore {
  const directory = resolve(dataDirectory);
  const dataset = sourceOf(directory) ?? createHash('sha256').update(directory).digest('hex').slice(0, 12);
  const prefix = 'home-erp-' + dataset + '-';
  const timeOf = (name: string) => {
    const match = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})\.(\d{3})Z\.sqlite$/.exec(name.slice(prefix.length));
    return name.startsWith(prefix) && match ? Date.parse(`${match[1]}T${match[2]}:${match[3]}:${match[4]}.${match[5]}Z`) : NaN;
  };
  return {
    async list() {
      const result: Backup[] = [];
      for (const name of await readdir(folder).catch(() => [])) {
        const time = timeOf(name);
        const info = Number.isFinite(time) ? await stat(join(folder, name)).catch(() => null) : null;
        if (info?.isFile()) result.push({ name, time, size: info.size });
      }
      return result.sort((a, b) => b.time - a.time);
    },
    async take() {
      await mkdir(folder, { recursive: true, mode: 0o700 });
      const time = Date.now();
      const name = prefix + new Date(time).toISOString().replaceAll(':', '-') + '.sqlite';
      const temporary = join(folder, '.home-erp-' + randomUUID() + '.tmp');
      try {
        await client.execute({ sql: 'VACUUM INTO ?', args: [temporary] });
        await rename(temporary, join(folder, name));
      } finally {
        await unlink(temporary).catch(() => {});
      }
      return { name, time, size: (await stat(join(folder, name))).size };
    },
    path: (name) => join(folder, name),
    remove: (name) => unlink(join(folder, name)),
  };
}

// BKP-02: newest first; the newest always stays, and from the first backup that no longer fits, all older ones go.
export function overflow(list: Backup[], cap: number) {
  let total = 0;
  return list.filter((backup, index) => {
    total += backup.size;
    return index > 0 && total > cap;
  });
}

export async function pruneBackups(db: Database, store: BackupStore, capMb: number) {
  const doomed = overflow(await store.list(), capBytes(capMb));
  for (const backup of doomed) {
    await store.remove(backup.name);
    await auditChange(db, null, 'backup', backup.name, 'delete', { size: backup.size, reason: 'cap' });
  }
  return doomed.length;
}

// BKP-04: the latest scheduled moment at or before `now`: 03:00 today, or Sunday 03:00 for weekly.
export function scheduledAt(now: number, every: 1 | 7) {
  const at = new Date(now);
  at.setHours(3, 0, 0, 0);
  if (every === 7) at.setDate(at.getDate() - at.getDay());
  if (at.getTime() > now) at.setDate(at.getDate() - every);
  return at.getTime();
}

type Row = Record<string, unknown>;
const jsonColumns: Record<string, string[]> = { records: ['details'], stock_processing: ['steps'], audit: ['payload'] };
const accountColumns = ['id', 'username', 'alias', 'role', 'active', 'language', 'theme', 'default_warehouse_id', 'email'];

// BKP-05: a partner's own rows from one snapshot, following the same visibility as the API (FILE-03, visibleRecord).
async function partnerExport(path: string, userId: string) {
  const client = createClient({ url: pathToFileURL(path).href });
  try {
    const names = new Set((await client.execute(`select name from sqlite_master where type = 'table'`)).rows.map((row) => String(row.name)));
    const read = async (name: string): Promise<Row[]> => {
      if (!names.has(name)) return [];
      const { columns, rows } = await client.execute(`select * from "${name}" order by rowid`);
      return rows.map((row) => Object.fromEntries(columns.map((column, at) => {
        const value = row[at];
        return [column, jsonColumns[name]?.includes(column) && typeof value === 'string' ? JSON.parse(value) : value];
      })));
    };
    const all = Object.fromEntries(await Promise.all(['users', 'warehouses', 'products', 'receipts', 'stock_processing', 'stock_lines',
      'settlements', 'records', 'order_fields', 'order_field_values', 'files', 'audit'].map(async (name) => [name, await read(name)] as const)));
    const homes = all.warehouses.filter((row) => row.partner_id === userId);
    const homeIds = new Set(homes.map((row) => row.id));
    const atHome = (row: Row) => homeIds.has(row.warehouse_id);
    const records = all.records.filter((row) => row.kind === 'outboundOrder' ? atHome(row) : row.owner_id === userId);
    const recordIds = new Set(records.map((row) => row.id));
    const fields = all.order_fields.filter((row) => row.visibility !== 'admin' && (row.warehouse_id == null || atHome(row)));
    const fieldIds = new Set(fields.map((row) => row.id));
    const tables: Record<string, Row[]> = {
      users: all.users.filter((row) => row.id === userId).map((row) => Object.fromEntries(accountColumns.filter((key) => key in row).map((key) => [key, row[key]]))),
      warehouses: homes,
      products: all.products,
      receipts: all.receipts.filter(atHome),
      stock_processing: all.stock_processing.filter(atHome),
      stock_lines: all.stock_lines.filter(atHome),
      settlements: all.settlements.filter(atHome),
      records,
      order_fields: fields,
      order_field_values: all.order_field_values.filter((row) => recordIds.has(row.record_id) && fieldIds.has(row.field_id)),
      files: all.files.filter((row) => recordIds.has(row.rec)).map(({ storage_key: _key, ...row }) => row),
    };
    const ids = new Set<unknown>(Object.values(tables).flat().map((row) => row.id).filter((id) => id != null));
    tables.audit = all.audit.filter((row) => ids.has(row.record_id));
    return tables;
  } finally {
    client.close();
  }
}

const tenMinutes = 10 * 60 * 1000;
const quietActions = ['actAs', 'stopActing'];
const settingsInput = storageInput.extend({ confirm: z.boolean().optional() });

export function createBackups(db: Database, write: Write, fileCap: FileCap, store?: BackupStore) {
  const app = new Hono<ApiEnv>();
  const backups = () => store ? store.list() : Promise.resolve([]);
  // BKP-04: the newest audited change; acting as a partner and backup actions do not count.
  async function lastChange() {
    const row = await db.select({ time: max(audit.time) }).from(audit)
      .where(and(ne(audit.entity, 'backup'), notInArray(audit.action, quietActions))).get();
    return row?.time ?? 0;
  }
  function take(actor: Actor | null) {
    if (!store) fail(503, 'Backups are not set up for this data directory');
    return write(async () => {
      const backup = await store.take();
      if (actor) await auditChange(db, actor, 'backup', backup.name, 'create', { size: backup.size });
      await pruneBackups(db, store, (await readStorageSettings(db)).backupCapMb);
      return backup;
    });
  }
  let running = false;
  // Called every minute by the server; returns the backup it took, if any.
  async function tick(now = Date.now()) {
    if (!store || running) return null;
    running = true;
    try {
      const { backupEvery } = await readStorageSettings(db);
      const last = (await store.list())[0]?.time ?? 0;
      const changed = await lastChange();
      if (changed <= last) return null;
      if (backupEvery === 0 ? now - changed < tenMinutes : last >= scheduledAt(now, backupEvery)) return null;
      return await take(null);
    } finally {
      running = false;
    }
  }

  app.get('/storage-settings', async (context) => {
    requireAdmin(context.get('actor'));
    const list = await backups();
    return context.json({ ...await readStorageSettings(db), fileBytes: await fileCap.used(), backupBytes: list.reduce((sum, row) => sum + row.size, 0) });
  });
  // FILE-07, BKP-02: a change that would clear files or delete backups only reports them until it is sent again with `confirm`.
  app.patch('/storage-settings', async (context) => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const { confirm, ...input } = await body(context, settingsInput);
    const result = await write(async () => {
      const files = await fileCap.preview(input.fileCapMb);
      const doomed = overflow(await backups(), capBytes(input.backupCapMb));
      const preview = { files, backups: { count: doomed.length, bytes: doomed.reduce((sum, row) => sum + row.size, 0) } };
      if ((files.count || doomed.length) && !confirm) return { saved: false, confirm: preview };
      const before = await readStorageSettings(db);
      await db.batch([auditUpdate(db, actor, 'storageSettings', 'storage', 'update', before, input), ...saveStorageSettings(db, input)]);
      const cleared = await fileCap.apply(input.fileCapMb);
      const deleted = store ? await pruneBackups(db, store, input.backupCapMb) : 0;
      return { saved: true, cleared, deleted };
    });
    return context.json(result);
  });
  app.get('/backups', async (context) => {
    const admin = isAdmin(context.get('actor'));
    return context.json((await backups()).map(({ name, time, size }) => admin ? { name, time, size } : { name, time }));
  });
  app.post('/backups', async (context) => {
    requireAdmin(context.get('actor'));
    return context.json(await take(context.get('actor')), 201);
  });
  // BKP-05: admins get the snapshot itself; a partner, or an admin acting as one, gets their own rows as JSON.
  app.get('/backups/:name', async (context) => {
    const actor = context.get('actor');
    const backup = (await backups()).find((row) => row.name === context.req.param('name'));
    if (!store || !backup) fail(404, 'Backup not found');
    const admin = isAdmin(actor);
    await write(async () => { await auditChange(db, actor, 'backup', backup.name, 'download', { full: admin }); });
    const headers = (name: string, type: string) => ({
      'Cache-Control': 'private, no-store', 'Content-Type': type, 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename="${name}"`,
    });
    if (admin) {
      return new Response(Readable.toWeb(createReadStream(store.path(backup.name))) as ReadableStream<Uint8Array>,
        { headers: headers(backup.name, 'application/vnd.sqlite3') });
    }
    const tables = await partnerExport(store.path(backup.name), actor.id);
    const name = `home-erp-${actor.username.replace(/[^\w.-]/g, '_')}-${new Date(backup.time).toISOString().replaceAll(':', '-')}.json`;
    const payload = { backup: backup.name, takenAt: backup.time, user: { id: actor.id, username: actor.username }, tables };
    return new Response(JSON.stringify(payload, null, 2) + '\n', { headers: headers(name, 'application/json; charset=utf-8') });
  });
  return { app, tick };
}
