import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, truncate } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.ts';
import { configureBackups, overflow, scheduledAt } from '../src/backups.ts';
import { openDatabase } from '../src/database.ts';
import { configureFileStore } from '../src/file-store.ts';
import { hashPassword } from '../src/password.ts';
import { audit, files, products, records, stockLines, users, warehouses } from '../src/schema.ts';

const mb = 1024 * 1024;

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'erp-storage-'));
  const { db, client } = await openDatabase(folder);
  t.after(async () => {
    client.close();
    await rm(folder, { recursive: true, force: true });
  });
  const password = randomUUID();
  const passwordHash = await hashPassword(password);
  const people = Object.fromEntries(['partner', 'other', 'admin', 'owner'].map((role) => [role, randomUUID()]));
  await db.insert(users).values(Object.entries(people).map(([role, id]) => ({
    id, alias: role, username: role, role: role === 'owner' ? 'superAdmin' : role === 'admin' ? 'admin' : 'partner', passwordHash,
  })));
  const home = randomUUID();
  const away = randomUUID();
  await db.insert(warehouses).values([
    { id: home, partnerId: people.partner, name: 'A', location: 'Ontario' },
    { id: away, partnerId: people.other, name: 'B', location: 'BC' },
  ]);
  const productId = randomUUID();
  await db.insert(products).values({ id: productId, code: 'F5' });
  const ids = { archived: randomUUID(), box: randomUUID(), order: randomUUID(), otherOrder: randomUUID() };
  const order = { kind: 'outboundOrder', notes: '', state: 'planned', details: { destination: 'YYZ', items: [], boxes: [{ id: ids.box, items: [], stockLineIds: [] }], batches: [] }, createdAt: 1, updatedAt: 1 };
  await db.insert(records).values([
    { id: ids.archived, kind: 'task', warehouseId: home, ownerId: people.partner, title: 'Task', notes: '', state: 'assigned',
      details: { rewardCents: 100, currency: 'CAD' }, createdAt: 1, updatedAt: 1 },
    { ...order, id: ids.order, warehouseId: home, ownerId: people.partner, title: 'Mine' },
    { ...order, id: ids.otherOrder, warehouseId: away, ownerId: people.other, title: 'Theirs' },
  ]);
  await db.insert(stockLines).values([
    { id: randomUUID(), warehouseId: home, productId, quantity: 3, status: 'available', createdAt: 1 },
    { id: randomUUID(), warehouseId: away, productId, quantity: 9, status: 'available', createdAt: 1 },
  ]);
  // 60 stored labels of 10 MB on the partner's order, uploaded at times 1..60; their objects need not exist.
  const old = Array.from({ length: 60 }, (_, index) => ({
    id: randomUUID(), entity: 'outboundOrder', rec: ids.order, category: 'label', name: `old-${index + 1}.pdf`, contentType: 'application/pdf',
    size: 10 * mb, storageKey: 'local:' + randomUUID(), uploadedBy: people.partner, uploadedAt: index + 1, state: 'stored',
  }));
  // Old snapshots can still contain metadata for retired records.
  await db.insert(files).values([...old, { ...old[0], id: randomUUID(), rec: ids.archived,
    entity: 'task', category: 'evidence', uploadedAt: 0, storageKey: 'local:' + randomUUID() }]);

  const store = configureBackups(client, folder, join(folder, 'db_cp'));
  const { app, backupTick } = createApp(db, configureFileStore(folder), false, undefined, store);
  async function login(username) {
    const response = await app.request('/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const raw = (method, path, data) => app.request('/api' + path, {
      method, headers: { cookie, ...(data instanceof FormData || data === undefined ? {} : { 'content-type': 'application/json' }) },
      body: data instanceof FormData ? data : data === undefined ? undefined : JSON.stringify(data),
    });
    const call = async (method, path, data, expected = 200) => {
      const res = await raw(method, path, data);
      const result = await res.json();
      assert.equal(res.status, expected, method + ' ' + path + ': ' + JSON.stringify(result));
      return result;
    };
    return Object.assign(call, { raw });
  }
  const [partner, other, admin, owner] = await Promise.all(['partner', 'other', 'admin', 'owner'].map(login));
  return { db, ids, old, people, partner, other, admin, owner, store, backupTick, home, away, productId };
}

test('the working database has no routes for data switching, JSON saves or resets', async (t) => {
  const { admin } = await fixture(t);
  await admin('GET', '/debug', undefined, 404);
  for (const path of ['use', 'save', 'reset']) {
    await admin('POST', '/debug/' + path, {}, 404);
  }
});

test('retired modules cannot list, read, create or act on records, link stock or upload files', async t => {
  const { db, ids, admin, partner, home, people } = await fixture(t);
  const request = randomUUID();
  const [line] = await db.select().from(stockLines);
  await db.insert(records).values({
    id: request, kind: 'request', warehouseId: home, ownerId: people.partner, title: 'Old claim', notes: '',
    state: 'submitted', details: { category: 'workClaim', requestedCents: 100 }, createdAt: 1, updatedAt: 1,
  });
  const before = await db.select().from(records);
  const archivedFile = (await db.select().from(files)).find(file => file.rec === ids.archived);
  assert.ok(!(await admin('GET', '/files')).some(file => file.id === archivedFile.id));
  await admin('GET', '/files/' + archivedFile.id, undefined, 404);
  await admin('DELETE', '/files/' + archivedFile.id, undefined, 404);
  for (const user of [partner, admin]) {
    await user('GET', '/task-stock', undefined, 404);
    for (const [kind, id] of [['task', ids.archived], ['request', request]]) {
      const path = '/records/' + id;
      await user('GET', '/records?kind=' + kind, undefined, 400);
      await user('POST', '/records', { kind }, 404);
      await user('GET', path, undefined, 404);
      await user('POST', path + '/actions', { action: 'approve' }, 404);
      await user('POST', path + '/stock', { stockLineId: line.id, quantity: 1 }, 404);
      await user('DELETE', path + '/stock/' + line.id, undefined, 404);
      await user('GET', '/files?rec=' + id, undefined, 404);
      await user('GET', '/order-fields?rec=' + id, undefined, 404);
      const data = new FormData();
      data.set('rec', id);
      data.set('file', new File(['%PDF-one'], 'file.pdf'));
      data.set('entity', kind);
      data.set('category', 'evidence');
      await user('POST', '/files', data, 400);
      data.set('entity', 'outboundOrder');
      data.set('category', 'label');
      data.set('box', ids.box);
      await user('POST', '/files', data, 404);
    }
  }
  assert.deepEqual(await db.select().from(records), before);
  assert.equal((await db.select().from(stockLines)).every(row => !row.settled), true);
});

test('the document cap clears the oldest uploads, after confirmation when lowered', async (t) => {
  const { db, ids, old, partner, admin } = await fixture(t);
  const state = async (id) => (await db.select().from(files).all()).find((row) => row.id === id).state;
  const settings = await admin('GET', '/storage-settings');
  assert.deepEqual([settings.fileCapMb, settings.backupCapMb, settings.backupEvery, settings.fileBytes], [1024, 500, 1, 600 * mb]);
  await partner('GET', '/storage-settings', undefined, 403);
  await partner('PATCH', '/storage-settings', { fileCapMb: 500, backupCapMb: 500, backupEvery: 1 }, 403);
  await admin('PATCH', '/storage-settings', { fileCapMb: 300, backupCapMb: 500, backupEvery: 1 }, 400);

  const preview = await admin('PATCH', '/storage-settings', { fileCapMb: 500, backupCapMb: 500, backupEvery: 1 });
  assert.deepEqual(preview, { saved: false, confirm: { files: { count: 10, bytes: 100 * mb }, backups: { count: 0, bytes: 0 } } });
  assert.equal((await admin('GET', '/storage-settings')).fileCapMb, 1024);
  assert.equal(await state(old[0].id), 'stored');

  const saved = await admin('PATCH', '/storage-settings', { fileCapMb: 500, backupCapMb: 500, backupEvery: 1, confirm: true });
  assert.deepEqual(saved, { saved: true, cleared: 10, deleted: 0 });
  for (const row of old.slice(0, 10)) assert.equal(await state(row.id), 'cleared');
  assert.equal(await state(old[10].id), 'stored');
  const clears = (await db.select().from(audit).all()).filter((row) => row.action === 'clear');
  assert.equal(clears.length, 10);
  assert.ok(clears.every((row) => row.channel === 'system' && row.payload.reason === 'cap'));
  await admin('GET', '/files/' + old[0].id, undefined, 410);

  // The stored total is exactly 500 MB; one more upload goes over and clears the oldest remaining file, never itself.
  const data = new FormData();
  data.set('rec', ids.order);
  data.set('entity', 'outboundOrder');
  data.set('category', 'label');
  data.set('box', ids.box);
  data.set('file', new File([Buffer.from('%PDF-1.4 test')], 'label.pdf'));
  const upload = await partner('POST', '/files', data, 201);
  assert.equal(upload.expiresAt, undefined);
  assert.equal(await state(upload.id), 'stored');
  assert.equal(await state(old[10].id), 'cleared');
  assert.equal(await state(old[11].id), 'stored');
});

test('only the super admin downloads snapshots, including those created by ordinary admins', async t => {
  const { owner, people, partner, admin, backupTick } = await fixture(t);
  await partner('POST', '/backups', undefined, 403);
  const backup = await admin('POST', '/backups', undefined, 201);
  assert.match(backup.name, /^home-erp-[0-9a-f]{12}-.+\.sqlite$/);
  assert.deepEqual((await admin('GET', '/backups'))[0], backup);
  assert.deepEqual(Object.keys((await partner('GET', '/backups'))[0]).sort(), ['name', 'time']);
  const path = '/backups/' + backup.name;
  for (const account of [admin, partner]) {
    await account('GET', path, undefined, 403);
    await account('DELETE', path, undefined, 403);
  }
  await owner('POST', '/auth/act-as', { userId: people.partner });
  await owner('GET', path, undefined, 403);
  await owner('DELETE', path, undefined, 403);
  await owner('DELETE', '/auth/act-as');
  const full = await owner.raw('GET', path);
  assert.equal(full.status, 200);
  assert.equal(Buffer.from(await full.arrayBuffer()).subarray(0, 15).toString(), 'SQLite format 3');

  // Nothing changed since the backup: no scheduled backup. Switching to "on change" is a change; it is taken ten minutes later.
  assert.equal(await backupTick(), null);
  await admin('PATCH', '/storage-settings', { fileCapMb: 1024, backupCapMb: 500, backupEvery: 0 });
  assert.equal(await backupTick(), null);
  const next = await backupTick(Date.now() + 11 * 60 * 1000);
  assert.ok(next && next.name !== backup.name);
  assert.equal((await admin('GET', '/backups')).length, 2);
});

test('only the super admin in their own account can delete a listed backup, with an audit entry and updated usage', async t => {
  const { db, owner, partner, people } = await fixture(t);
  const first = await owner('POST', '/backups', undefined, 201);
  const second = await owner('POST', '/backups', undefined, 201);
  const path = '/backups/' + first.name;
  await partner('DELETE', path, undefined, 403);
  await owner('POST', '/auth/act-as', { userId: people.partner });
  await owner('DELETE', path, undefined, 403);
  await owner('DELETE', '/auth/act-as');
  await owner('DELETE', '/backups/home-erp.sqlite', undefined, 404);
  assert.deepEqual(await owner('GET', '/backups'), [second, first]);
  const download = await owner.raw('GET', path);
  assert.equal(download.status, 200);
  await owner('DELETE', path);
  assert.equal((await download.arrayBuffer()).byteLength, first.size);
  await owner('DELETE', path, undefined, 404);
  await owner('GET', path, undefined, 404);
  assert.deepEqual(await owner('GET', '/backups'), [second]);
  assert.equal((await owner('GET', '/storage-settings')).backupBytes, second.size);
  const deletions = (await db.select().from(audit)).filter(row => row.entity === 'backup' && row.action === 'delete');
  assert.deepEqual(deletions.map(row => [row.actor, row.recordId, row.payload]), [
    [people.owner, first.name, { size: first.size, takenAt: first.time, reason: 'manual' }],
  ]);
});

test('daily backups wait for a change, run once per period and do not replay a deleted snapshot', async t => {
  const { owner, backupTick } = await fixture(t);
  const now = Date.now();
  const day = 86400000;
  assert.equal(await backupTick(now), null);
  await owner('PATCH', '/storage-settings', { fileCapMb: 1024, backupCapMb: 100, backupEvery: 1 });
  const backup = await backupTick();
  assert.ok(backup);
  await owner('DELETE', '/backups/' + backup.name);
  assert.deepEqual(await owner('GET', '/backups'), []);
  assert.equal(await backupTick(Date.now() + day), null);
  await owner('PATCH', '/storage-settings', { fileCapMb: 1024, backupCapMb: 500, backupEvery: 1 });
  assert.equal(await backupTick(backup.time), null);
  assert.ok(await backupTick(Date.now() + day));
});

test('backup cap keeps the newest and drops everything older from the first that does not fit', () => {
  const list = [{ name: 'c', time: 3, size: 60 * mb }, { name: 'b', time: 2, size: 50 * mb }, { name: 'a', time: 1, size: 10 * mb }];
  assert.deepEqual(overflow(list, 100 * mb).map((row) => row.name), ['b', 'a']);
  assert.deepEqual(overflow(list, 120 * mb).map((row) => row.name), []);
  assert.deepEqual(overflow([{ name: 'big', time: 1, size: 200 * mb }], 100 * mb), []);
  assert.deepEqual(overflow(list, Infinity), []);
});

test('daily and weekly backups are due from the latest 03:00 and Sunday 03:00', () => {
  const wednesdayNoon = new Date(2026, 11, 16, 12).getTime();
  assert.equal(scheduledAt(wednesdayNoon, 1), new Date(2026, 11, 16, 3).getTime());
  assert.equal(scheduledAt(wednesdayNoon, 7), new Date(2026, 11, 13, 3).getTime());
  const early = new Date(2026, 11, 16, 2).getTime();
  assert.equal(scheduledAt(early, 1), new Date(2026, 11, 15, 3).getTime());
  const sundayEarly = new Date(2026, 11, 20, 1).getTime();
  assert.equal(scheduledAt(sundayEarly, 7), new Date(2026, 11, 13, 3).getTime());
});

test('ordinary admins cannot force backup deletion by lowering the cap', async t => {
  const { admin, owner, store } = await fixture(t);
  const first = await admin('POST', '/backups', undefined, 201);
  await admin('POST', '/backups', undefined, 201);
  await truncate(store.path(first.name), 101 * mb);
  const settings = { fileCapMb: 1024, backupEvery: 1, backupCapMb: 100 };
  await admin('PATCH', '/storage-settings', { ...settings, confirm: true }, 403);
  assert.equal((await store.list()).length, 2);
  assert.equal((await owner('PATCH', '/storage-settings', settings)).confirm.backups.count, 1);
  assert.equal((await owner('PATCH', '/storage-settings', { ...settings, confirm: true })).deleted, 1);
});

test('audit selection exports one JSON file and deletes only the confirmed selection atomically', async t => {
  const { db, owner, admin, partner, people } = await fixture(t);
  const rows = [1, 2, 3].map(time => ({
    id: randomUUID(), actor: people.admin, onBehalfOf: people.partner, channel: 'web',
    entity: 'stockLine', recordId: randomUUID(), action: 'edit', time, payload: { changes: { quantity: { from: time, to: time + 1 } } },
  }));
  await db.insert(audit).values(rows);
  const ids = [rows[0].id, rows[2].id];
  const deny = async account => {
    await account('GET', '/audit', undefined, 403);
    await account('POST', '/audit/export', { ids }, 403);
    await account('POST', '/audit/bulk-delete', { ids, confirmed: true }, 403);
  };
  await deny(admin);
  await deny(partner);
  await owner('POST', '/auth/act-as', { userId: people.partner });
  await deny(owner);
  await owner('DELETE', '/auth/act-as');
  const res = await owner.raw('POST', '/audit/export', { ids });
  assert.match(res.headers.get('content-disposition'), /attachment.*\.json/);
  assert.deepEqual(await res.json(), [rows[2], rows[0]].map(row => ({ ...row, actorName: 'admin', onBehalfOfName: 'partner' })));
  for (const bad of [[], [ids[0], ids[0]], Array.from({ length: 201 }, () => randomUUID())]) {
    await owner('POST', '/audit/export', { ids: bad }, 400);
    await owner('POST', '/audit/bulk-delete', { ids: bad, confirmed: true }, 400);
  }
  await owner('POST', '/audit/bulk-delete', { ids }, 400);
  const stale = [ids[0], randomUUID()];
  await owner('POST', '/audit/bulk-delete', { ids: stale, confirmed: true }, 409);
  await owner('POST', '/audit/export', { ids: stale }, 409);
  assert.equal((await owner('POST', '/audit/export', { ids })).length, 2);
  const result = await owner('POST', '/audit/bulk-delete', { ids, confirmed: true });
  assert.equal(result.deleted, 2);
  const remaining = await owner('GET', '/audit');
  assert.deepEqual(remaining.filter(row => row.entity === 'stockLine'), [rows[1]]);
  const events = remaining.filter(row => row.entity === 'audit' && row.action === 'delete');
  assert.equal(events.length, 1);
  assert.equal(events[0].actor, people.owner);
  assert.deepEqual(events[0].payload, { ids, count: 2 });
  await owner('POST', '/audit/bulk-delete', { ids, confirmed: true }, 409);
});

test('selecting the latest 200 entries leaves earlier history and the backup schedule intact', async t => {
  const { db, owner, backupTick } = await fixture(t);
  const entries = Array.from({ length: 201 }, (_, index) => ({
    id: randomUUID(), time: index + 1, channel: 'system', entity: 'product', action: 'edit', recordId: randomUUID(), payload: {},
  }));
  await db.insert(audit).values(entries);
  const snapshot = await owner('POST', '/backups', undefined, 201);
  await owner('DELETE', '/backups/' + snapshot.name);
  const list = await owner('GET', '/audit');
  assert.equal(list.length, 200);
  assert.ok(list.some(row => row.entity === 'backup' && row.action === 'delete'));
  const ids = list.map(row => row.id);
  assert.equal((await owner('POST', '/audit/export', { ids })).length, 200);
  assert.deepEqual(await owner('POST', '/audit/bulk-delete', { ids, confirmed: true }), { deleted: 200 });
  const after = await owner('GET', '/audit');
  assert.equal(after.length, 4);
  assert.ok(after.some(row => row.id === entries[0].id));
  assert.equal(await backupTick(snapshot.time), null);
  assert.deepEqual(await owner('GET', '/backups'), []);
});
