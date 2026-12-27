import { attachment, downloadAttachment, fileLimit } from './attachments.ts';
import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { ApiEnv } from './auth.ts';
import { auditChange, isAdmin } from './database.ts';
import type { Actor, Database, Write } from './database.ts';
import { fail } from './errors.ts';
import type { FileStore } from './file-store.ts';
import { getRecord, isFinal, requireAdmin } from './operations/shared.ts';
import { files, records } from './schema.ts';
import { capBytes, readStorageSettings } from './storage-settings.ts';
import { body, idInput, recordKind } from './validation.ts';

const boxLabels = and(eq(files.entity, 'outboundOrder'), eq(files.category, 'label'));
type FileRow = typeof files.$inferSelect;

function expose(file: FileRow, actor: Actor, finalized: boolean) {
  const { storageKey: _storageKey, ...visible } = file;
  return { ...visible, canDelete: file.state === 'stored' && (isAdmin(actor) || (!finalized && file.uploadedBy === actor.id)) };
}

export function createFiles(db: Database, write: Write, storage: FileStore) {
  const app = new Hono<ApiEnv>();
  async function readFile(actor: Actor, id: string) {
    const file = await db.select().from(files).where(and(boxLabels, eq(files.id, id))).get();
    if (!file) fail(404, 'File not found');
    const record = await getRecord(db, actor, file.rec);
    return { file, record, finalized: isFinal(record) };
  }
  async function remove(actor: Actor, id: string) {
    const { file, record, finalized } = await readFile(actor, id);
    if (!expose(file, actor, finalized).canDelete) fail(403, 'This attachment cannot be deleted');
    const details = record.details;
    const changes = [];
    const time = Date.now();
    if (file.category === 'label' && 'boxes' in details) {
      const snapshots = details.batches.flatMap(batch => batch.boxes);
      const boxes = [...details.boxes, ...snapshots];
      // Prefer exact ids. Fall back to filenames only for labels on legacy orders.
      let matching = boxes.filter(box => box.label === file.id);
      if (!matching.length && !z.uuid().safeParse(file.name).success) {
        matching = boxes.filter(box => box.label === file.name);
      }
      if (matching.length) {
        for (const box of matching) delete box.label;
        changes.push(db.update(records).set({ details, updatedAt: time }).where(eq(records.id, record.id)));
      }
    }
    await storage.delete(file.storageKey);
    await db.batch([
      db.update(files).set({ state: 'deleted', deletedBy: actor.id, deletedAt: time }).where(eq(files.id, file.id)),
      ...changes,
      auditChange(db, actor, 'file', file.id, 'delete', { rec: file.rec, name: file.name }),
    ]);
  }
  // FILE-02: the oldest stored uploads that must go for the stored total to fit `cap` bytes; `keep` (a new upload) never goes.
  async function overCap(cap: number, keep?: string) {
    const stored = await db.select().from(files).where(and(boxLabels, eq(files.state, 'stored'))).orderBy(asc(files.uploadedAt), asc(files.id));
    const used = stored.reduce((sum, file) => sum + file.size, 0);
    let total = used;
    const chosen: FileRow[] = [];
    for (const file of stored) {
      if (total <= cap) break;
      if (file.id === keep) continue;
      chosen.push(file);
      total -= file.size;
    }
    return { used, chosen, bytes: chosen.reduce((sum, file) => sum + file.size, 0) };
  }
  // FILE-07: the object goes first, then the row becomes `cleared` with a system audit entry; a missing object counts as removed.
  async function clear(chosen: FileRow[]) {
    for (const file of chosen) {
      await storage.delete(file.storageKey);
      await db.batch([
        db.update(files).set({ state: 'cleared' }).where(eq(files.id, file.id)),
        auditChange(db, null, 'file', file.id, 'clear', { rec: file.rec, name: file.name, size: file.size, reason: 'cap' }),
      ]);
    }
    return chosen.length;
  }
  // Callers run these inside the write queue.
  const fileCap = {
    used: async () => (await overCap(Infinity)).used,
    preview: async (capMb: number) => {
      const { chosen, bytes } = await overCap(capBytes(capMb));
      return { count: chosen.length, bytes };
    },
    apply: async (capMb: number, keep?: string) => clear((await overCap(capBytes(capMb), keep)).chosen),
  };

  app.get('/files', async (context) => {
    const actor = context.get('actor');
    const rec = context.req.query('rec');
    let finalized = false;
    if (rec) {
      const record = await getRecord(db, actor, rec);
      finalized = isFinal(record);
    } else requireAdmin(actor);
    const rows = await db.select().from(files).where(and(boxLabels, rec ? eq(files.rec, rec) : undefined)).orderBy(desc(files.uploadedAt));
    return context.json(rows.map((file) => expose(file, actor, finalized)));
  });
  app.post('/files', bodyLimit({ maxSize: fileLimit + 65536, onError: () => fail(413, 'File must be at most 10 MB') }), async (context) => {
    const actor = context.get('actor');
    const form = await context.req.formData().catch(() => fail(400, 'Expected a multipart file upload'));
    // `box` names an outbound order box (by ID) whose label this file becomes.
    const input = z.object({ rec: idInput, entity: recordKind, category: z.literal('label'), box: z.string().min(1).max(64) })
      .parse({ rec: form.get('rec'), entity: form.get('entity'), category: form.get('category'), box: form.get('box') });
    const { box: boxKey, ...fileInput } = input;
    const blob = form.get('file');
    const { name, bytes, contentType } = await attachment(blob);
    const id = randomUUID();
    const result = await write(async () => {
      const record = await getRecord(db, actor, input.rec);
      if (isFinal(record)) fail(409, 'Attachments cannot be uploaded to this record');
      const details = record.details;
      const box = details.boxes.find(entry => entry.id === boxKey);
      if (!box) fail(404, 'Box not found');
      const previous = box.label
        ? await db.select().from(files).where(and(boxLabels, eq(files.id, box.label), eq(files.rec, record.id), eq(files.state, 'stored'))).get()
        : undefined;
      const storageKey = await storage.put(id, bytes, contentType);
      const time = Date.now();
      const row: FileRow = {
        id, ...fileInput, name, contentType, size: bytes.byteLength, storageKey, state: 'stored',
        uploadedBy: actor.id, uploadedAt: time, deletedAt: null, deletedBy: null,
      };
      const labelStatements = [];
      box.label = id;
      // Shipment batches keep box snapshots; they show the same label.
      for (const batch of details.batches) {
        for (const entry of batch.boxes) if (entry.id === box.id) entry.label = id;
      }
      labelStatements.push(db.update(records).set({ details, updatedAt: time }).where(eq(records.id, record.id)));
      if (previous) {
        labelStatements.push(
          db.update(files).set({ state: 'deleted', deletedBy: actor.id, deletedAt: time }).where(eq(files.id, previous.id)),
          auditChange(db, actor, 'file', previous.id, 'delete', { rec: record.id, name: previous.name, replacedBy: id }),
        );
      }
      try {
        await db.batch([db.insert(files).values(row), auditChange(db, actor, 'file', id, 'upload', { rec: input.rec, name, box: boxKey }),
          ...labelStatements]);
      } catch (error) {
        await storage.delete(storageKey).catch(() => console.error('Unable to remove uncommitted file', id));
        throw error;
      }
      if (previous) await storage.delete(previous.storageKey).catch(() => console.error('Unable to remove replaced label file', previous.id));
      // FILE-02: the upload is saved; going over the cap clears older uploads, and a failure there does not undo it.
      await fileCap.apply((await readStorageSettings(db)).fileCapMb, id).catch(() => console.error('Storage cap cleanup failed after upload', id));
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
    if (file.state === 'cleared') fail(410, 'File cleared');
    if (file.state !== 'stored') fail(404, 'File not found');
    return downloadAttachment(storage, file);
  });
  app.delete('/files/:id', async (context) => {
    await write(() => remove(context.get('actor'), context.req.param('id')));
    return context.json({ ok: true });
  });
  return { app, fileCap };
}

export type FileCap = ReturnType<typeof createFiles>['fileCap'];
