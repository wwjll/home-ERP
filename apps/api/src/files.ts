import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, lte } from 'drizzle-orm';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { ApiEnv } from './auth.ts';
import { auditChange, isAdmin } from './database.ts';
import type { Actor, Database, Write } from './database.ts';
import { fail } from './errors.ts';
import type { FileStore } from './file-store.ts';
import { getRecord, isFinal, requireAdmin } from './operations/shared.ts';
import { can } from './permissions.ts';
import { files, settings } from './schema.ts';
import { body, idInput, recordKind } from './validation.ts';

const categoryInput = z.enum(['label', 'evidence']);
const day = 24 * 60 * 60 * 1000;
const fileLimit = 10 * 1024 * 1024;
const defaults = { label: 30, evidence: 365 };
type FileRow = typeof files.$inferSelect;
const retentionInput = z.object({ label: z.number().int().min(1).max(36500), evidence: z.number().int().min(1).max(36500) });
const expiryInput = z.object({ expiresAt: z.number().int().min(1).max(8.64e15).nullable() });

function mimeType(bytes: Uint8Array) {
  const header = Buffer.from(bytes.subarray(0, 12));
  if (header.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (header.length > 2 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return 'image/jpeg';
  if (header.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (header.subarray(0, 6).toString('ascii').match(/^GIF8[79]a$/)) return 'image/gif';
  if (header.subarray(0, 4).toString('ascii') === 'RIFF' && header.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  fail(415, 'Upload a PDF or a JPEG, PNG, GIF or WebP image');
}

function expose(file: FileRow, actor: Actor, finalized: boolean) {
  const { storageKey: _storageKey, ...visible } = file;
  return { ...visible, canDelete: file.state === 'stored' && (isAdmin(actor) || (!finalized && file.uploadedBy === actor.id)) };
}

export function createFiles(db: Database, write: Write, storage: FileStore) {
  const app = new Hono<ApiEnv>();
  async function retention() {
    const result = { ...defaults };
    for (const row of await db.select().from(settings)) {
      if (row.key === 'label' || row.key === 'evidence') result[row.key] = row.value;
    }
    return result;
  }
  async function readFile(actor: Actor, id: string) {
    const file = await db.select().from(files).where(eq(files.id, id)).get();
    if (!file) fail(404, 'File not found');
    const record = await getRecord(db, actor, file.rec);
    return { file, finalized: isFinal(record) };
  }
  async function remove(actor: Actor, id: string) {
    const { file, finalized } = await readFile(actor, id);
    if (!expose(file, actor, finalized).canDelete) fail(403, 'This attachment cannot be deleted');
    await storage.delete(file.storageKey);
    await db.batch([
      db.update(files).set({ state: 'deleted', deletedBy: actor.id, deletedAt: Date.now() }).where(eq(files.id, file.id)),
      auditChange(db, actor, 'file', file.id, 'delete', { rec: file.rec, name: file.name }),
    ]);
  }

  app.get('/file-settings', async (context) => {
    requireAdmin(context.get('actor'));
    return context.json(await retention());
  });
  app.patch('/file-settings', async (context) => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const input = await body(context, retentionInput);
    const save = (key: 'label' | 'evidence') => db.insert(settings).values({ key, value: input[key] })
      .onConflictDoUpdate({ target: settings.key, set: { value: input[key] } });
    await write(() => db.batch([save('label'), save('evidence'), auditChange(db, actor, 'fileSettings', 'defaults', 'update', input)]));
    return context.json(input);
  });
  app.get('/files', async (context) => {
    const actor = context.get('actor');
    const rec = context.req.query('rec');
    let finalized = false;
    if (rec) {
      const record = await getRecord(db, actor, rec);
      finalized = isFinal(record);
    } else requireAdmin(actor);
    const rows = await db.select().from(files).where(rec ? eq(files.rec, rec) : undefined).orderBy(desc(files.uploadedAt));
    return context.json(rows.map((file) => expose(file, actor, finalized)));
  });
  app.post('/files', bodyLimit({ maxSize: fileLimit + 65536, onError: () => fail(413, 'File must be at most 10 MB') }), async (context) => {
    const actor = context.get('actor');
    const form = await context.req.formData().catch(() => fail(400, 'Expected a multipart file upload'));
    const input = z.object({ rec: idInput, entity: recordKind, category: categoryInput })
      .parse({ rec: form.get('rec'), entity: form.get('entity'), category: form.get('category') });
    const blob = form.get('file');
    if (!(blob instanceof File) || !blob.size) fail(400, 'Choose a non-empty file');
    if (blob.size > fileLimit) fail(413, 'File must be at most 10 MB');
    const name = blob.name.replace(/[\u0000-\u001f\u007f/\\]/gu, '_').trim().slice(0, 180) || 'attachment';
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const contentType = mimeType(bytes);
    const id = randomUUID();
    const result = await write(async () => {
      const record = await getRecord(db, actor, input.rec);
      const editCompleted = record.kind === 'outboundOrder' && record.state === 'completed' && can(actor, 'orders.editCompleted');
      if (record.kind !== input.entity || (isFinal(record) && !editCompleted)) fail(409, 'Attachments cannot be uploaded to this record');
      const count = await db.$count(files, and(eq(files.rec, record.id), eq(files.state, 'stored')));
      if (count >= 10) fail(409, 'A record can have up to 10 stored files');
      const days = (await retention())[input.category];
      const storageKey = await storage.put(id, bytes, contentType);
      const time = Date.now();
      const row: FileRow = {
        id, ...input, name, contentType, size: bytes.byteLength, storageKey, state: 'stored',
        uploadedBy: actor.id, uploadedAt: time, expiresAt: time + days * day, deletedAt: null, deletedBy: null,
      };
      try {
        await db.batch([db.insert(files).values(row), auditChange(db, actor, 'file', id, 'upload', { rec: input.rec, name })]);
      } catch (error) {
        await storage.delete(storageKey).catch(() => console.error('Unable to remove uncommitted file', id));
        throw error;
      }
      return expose(row, actor, false);
    });
    return context.json(result, 201);
  });
  app.post('/files/bulk-delete', async (context) => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const { ids } = await body(context, z.object({ ids: z.array(idInput).min(1).max(100) }));
    const result = await write(async () => {
      const deleted: string[] = [];
      const failed: string[] = [];
      for (const id of new Set(ids)) {
        try {
          await remove(actor, id);
          deleted.push(id);
        } catch {
          failed.push(id);
        }
      }
      return { deleted, failed };
    });
    return context.json(result);
  });
  app.get('/files/:id', async (context) => {
    const { file } = await readFile(context.get('actor'), context.req.param('id'));
    if (file.state === 'expired' || (file.expiresAt != null && file.expiresAt <= Date.now())) fail(410, 'File expired');
    if (file.state !== 'stored') fail(404, 'File not found');
    const object = await storage.get(file.storageKey);
    if (!object) fail(404, 'File unavailable');
    const name = encodeURIComponent(file.name).replace(/['()*]/g, (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase());
    return new Response(object.stream, { headers: {
      'Cache-Control': 'private, no-store', 'Content-Type': file.contentType, 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': "attachment; filename*=UTF-8''" + name,
    } });
  });
  app.patch('/files/:id', async (context) => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const { expiresAt } = await body(context, expiryInput);
    await write(async () => {
      const { file } = await readFile(actor, context.req.param('id'));
      if (file.state !== 'stored') fail(409, 'Only stored files have editable expiry');
      await db.batch([
        db.update(files).set({ expiresAt }).where(eq(files.id, file.id)),
        auditChange(db, actor, 'file', file.id, 'changeExpiry', { rec: file.rec, from: file.expiresAt, to: expiresAt }),
      ]);
    });
    return context.json({ ok: true });
  });
  app.delete('/files/:id', async (context) => {
    await write(() => remove(context.get('actor'), context.req.param('id')));
    return context.json({ ok: true });
  });

  async function expireDue(time = Date.now()) {
    return write(async () => {
      const due = await db.select().from(files).where(and(eq(files.state, 'stored'), lte(files.expiresAt, time)))
        .orderBy(asc(files.expiresAt)).limit(10);
      let count = 0;
      for (const file of due) {
        try {
          await storage.delete(file.storageKey);
          await db.batch([
            db.update(files).set({ state: 'expired' }).where(eq(files.id, file.id)),
            auditChange(db, null, 'file', file.id, 'expire', { rec: file.rec, name: file.name }),
          ]);
          count++;
        } catch {
          console.error('Attachment cleanup failed', file.id);
        }
      }
      return count;
    });
  }
  return { app, expireDue };
}
