import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readdir, rename, stat, unlink } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import type { Client } from '@libsql/client';
import { and, eq, max, ne, notInArray, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from './auth.ts';
import { auditChange, auditUpdate, isAdmin } from './database.ts';
import type { Actor, Database, Write } from './database.ts';
import { fail } from './errors.ts';
import type { FileCap } from './files.ts';
import { requireAdmin } from './operations/shared.ts';
import { requireCapability } from './permissions.ts';
import { audit, settings } from './schema.ts';
import { capBytes, readStorageSettings, saveStorageSettings, storageInput } from './storage-settings.ts';
import { body } from './validation.ts';

export type Backup = { name: string; time: number; size: number };
export type BackupStore = {
  list(): Promise<Backup[]>; take(): Promise<Backup>; path(name: string): string; remove(name: string): Promise<void>;
};

// BKP-02: owner-only SQLite snapshots of one data set, named `home-erp-<data set>-<UTC time>.sqlite`, newest first.
export function configureBackups(client: Client, dataDirectory: string, folder = resolve('.file', 'db_cp')): BackupStore {
  const directory = resolve(dataDirectory);
  const dataset = directory === resolve('.data') ? 'real' : createHash('sha256').update(directory).digest('hex').slice(0, 12);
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

const tenMinutes = 10 * 60 * 1000;
const quietActions = ['actAs', 'stopActing'];
const settingsInput = storageInput.extend({ confirm: z.boolean().optional() });

export function createBackups(db: Database, write: Write, fileCap: FileCap, store?: BackupStore) {
  const app = new Hono<ApiEnv>();
  const backups = () => store ? store.list() : Promise.resolve([]);
  // The write queue serializes manual backups, scheduled checks and removals.
  async function take(actor: Actor | null) {
    if (!store) fail(503, 'Backups are not set up for this data directory');
    const backup = await store.take();
    if (actor) await auditChange(db, actor, 'backup', backup.name, 'create', { size: backup.size });
    await pruneBackups(db, store, (await readStorageSettings(db)).backupCapMb);
    return backup;
  }
  let running = false;
  // Called every minute by the server; returns the backup it took, if any.
  async function tick(now = Date.now()) {
    if (!store || running) return null;
    running = true;
    try {
      return await write(async () => {
        const { backupEvery } = await readStorageSettings(db);
        const latest = (await store.list())[0]?.time ?? 0;
        // Log entries can be deleted. Keep the last removed snapshot's time independently.
        const removed = await db.select().from(settings).where(eq(settings.key, 'lastRemovedBackupAt')).get();
        const last = Math.max(latest, removed?.value ?? 0);
        const row = await db.select({ time: max(audit.time) }).from(audit)
          .where(and(ne(audit.entity, 'backup'), notInArray(audit.action, quietActions))).get();
        const changed = row?.time ?? 0;
        if (changed <= last) return null;
        if (backupEvery === 0 ? now - changed < tenMinutes : last >= scheduledAt(now, backupEvery)) return null;
        return take(null);
      });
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
      if (doomed.length) requireCapability(actor, 'backups.manage');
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
    const actor = context.get('actor');
    requireAdmin(actor);
    return context.json(await write(() => take(actor)), 201);
  });
  app.delete('/backups/:name', async (context) => {
    const actor = context.get('actor');
    requireCapability(actor, 'backups.manage');
    const name = context.req.param('name');
    await write(async () => {
      // Use only the canonical name from this data set, never a request path.
      const backup = (await backups()).find((row) => row.name === name);
      if (!store || !backup) fail(404, 'Backup not found');
      await store.remove(backup.name);
      await db.batch([
        db.insert(settings).values({ key: 'lastRemovedBackupAt', value: backup.time }).onConflictDoUpdate({
          target: settings.key, set: { value: sql`max(${settings.value}, ${backup.time})` },
        }),
        auditChange(db, actor, 'backup', backup.name, 'delete', { size: backup.size, takenAt: backup.time, reason: 'manual' }),
      ]);
    });
    return context.json({ ok: true });
  });
  app.get('/backups/:name', async (context) => {
    const actor = context.get('actor');
    requireCapability(actor, 'backups.manage');
    // Open the file before a concurrent deletion can remove it. Stream outside the queue.
    const { backup, file } = await write(async () => {
      const backup = (await backups()).find((row) => row.name === context.req.param('name'));
      if (!store || !backup) fail(404, 'Backup not found');
      await auditChange(db, actor, 'backup', backup.name, 'download', { full: true });
      return { backup, file: await open(store.path(backup.name), 'r') };
    });
    return new Response(Readable.toWeb(file.createReadStream()) as ReadableStream<Uint8Array>, { headers: {
      'Cache-Control': 'private, no-store', 'Content-Type': 'application/vnd.sqlite3', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `attachment; filename="${backup.name}"`,
    } });
  });
  return { app, tick };
}
