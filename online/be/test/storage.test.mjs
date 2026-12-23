import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.ts';
import { configureBackups, overflow, scheduledAt } from '../src/backups.ts';
import { openDatabase } from '../src/database.ts';
import { configureFileStore } from '../src/file-store.ts';
import { hashPassword } from '../src/password.ts';
import { audit, files, products, receiptItems, receipts, records, stockLines, users, warehouses } from '../src/schema.ts';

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
  const people = Object.fromEntries(['partner', 'other', 'admin'].map((role) => [role, randomUUID()]));
  await db.insert(users).values(Object.entries(people).map(([role, id]) => ({
    id, alias: role, username: role, role: role === 'admin' ? 'admin' : 'partner', passwordHash,
  })));
  const home = randomUUID();
  const away = randomUUID();
  await db.insert(warehouses).values([
    { id: home, partnerId: people.partner, name: 'A', location: 'Ontario' },
    { id: away, partnerId: people.other, name: 'B', location: 'BC' },
  ]);
  const productId = randomUUID();
  await db.insert(products).values({ id: productId, code: 'F5' });
  const ids = { task: randomUUID(), order: randomUUID(), otherOrder: randomUUID() };
  const order = { kind: 'outboundOrder', notes: '', state: 'planned', details: { destination: 'YYZ', items: [], boxes: [], batches: [] }, createdAt: 1, updatedAt: 1 };
  await db.insert(records).values([
    { id: ids.task, kind: 'task', warehouseId: home, ownerId: people.partner, title: 'Task', notes: '', state: 'assigned',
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
  await db.insert(files).values(old);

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
  const [partner, other, admin] = await Promise.all(['partner', 'other', 'admin'].map(login));
  return { db, ids, old, people, partner, other, admin, backupTick, home, away, productId };
}

test('the working database has no routes for data switching, JSON saves or resets', async (t) => {
  const { admin } = await fixture(t);
  await admin('GET', '/debug', undefined, 404);
  for (const path of ['use', 'save', 'reset']) {
    await admin('POST', '/debug/' + path, {}, 404);
  }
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
  data.set('rec', ids.task);
  data.set('entity', 'task');
  data.set('category', 'evidence');
  data.set('file', new File([Buffer.from('%PDF-1.4 test')], 'proof.pdf'));
  const upload = await partner('POST', '/files', data, 201);
  assert.equal(upload.expiresAt, undefined);
  assert.equal(await state(upload.id), 'stored');
  assert.equal(await state(old[10].id), 'cleared');
  assert.equal(await state(old[11].id), 'stored');
});

test('backups: admins take and download the snapshot, partners get only their own rows', async (t) => {
  const { db, ids, people, partner, other, admin, backupTick, home, away, productId } = await fixture(t);
  // RCV-02: the receipt row keeps the first product and the total; its items hold the quantity per product.
  const secondProduct = randomUUID();
  await db.insert(products).values({ id: secondProduct, code: 'P2' });
  const [receipt, otherReceipt] = [randomUUID(), randomUUID()];
  const received = { productId, kind: 'purchase', notes: '', createdAt: 1 };
  await db.insert(receipts).values([
    { ...received, id: receipt, warehouseId: home, quantity: 65, createdBy: people.partner },
    { ...received, id: otherReceipt, warehouseId: away, quantity: 7, createdBy: people.other },
  ]);
  await db.insert(receiptItems).values([
    { id: randomUUID(), receiptId: receipt, productId, quantity: 40 },
    { id: randomUUID(), receiptId: receipt, productId: secondProduct, quantity: 25 },
    { id: randomUUID(), receiptId: otherReceipt, productId, quantity: 7 },
  ]);
  await partner('POST', '/backups', undefined, 403);
  const backup = await admin('POST', '/backups', undefined, 201);
  assert.match(backup.name, /^home-erp-[0-9a-f]{12}-.+\.sqlite$/);
  assert.deepEqual(Object.keys((await admin('GET', '/backups'))[0]).sort(), ['name', 'size', 'time']);
  assert.deepEqual(Object.keys((await partner('GET', '/backups'))[0]).sort(), ['name', 'time']);
  await partner('GET', '/backups/nothing.sqlite', undefined, 404);

  const full = await admin.raw('GET', '/backups/' + backup.name);
  assert.equal(full.status, 200);
  assert.equal(Buffer.from(await full.arrayBuffer()).subarray(0, 15).toString(), 'SQLite format 3');

  const own = await partner.raw('GET', '/backups/' + backup.name);
  assert.match(own.headers.get('content-disposition'), /home-erp-partner-.+\.json/);
  const { tables } = await own.json();
  assert.deepEqual(tables.users.map((row) => row.id), [people.partner]);
  assert.equal('password_hash' in tables.users[0], false);
  assert.deepEqual(tables.warehouses.map((row) => row.id), [home]);
  assert.deepEqual(tables.records.map((row) => row.id).sort(), [ids.task, ids.order].sort());
  assert.deepEqual(tables.records.find((row) => row.id === ids.task).details, { rewardCents: 100, currency: 'CAD' });
  assert.ok(tables.stock_lines.every((row) => row.warehouse_id === home));
  assert.deepEqual(tables.receipts.map((row) => row.id), [receipt]);
  assert.deepEqual(tables.receipt_items.map((row) => [row.receipt_id, row.product_id, row.quantity]),
    [[receipt, productId, 40], [receipt, secondProduct, 25]]);
  assert.equal(tables.files.length, 60);
  assert.ok(tables.files.every((row) => !('storage_key' in row)));
  assert.equal('audit' in tables, false);
  const theirs = await (await other.raw('GET', '/backups/' + backup.name)).json();
  assert.deepEqual(theirs.tables.records.map((row) => row.id), [ids.otherOrder]);
  assert.deepEqual(theirs.tables.receipt_items.map((row) => [row.receipt_id, row.quantity]), [[otherReceipt, 7]]);

  // Nothing changed since the backup: no scheduled backup. Switching to "on change" is a change; it is taken ten minutes later.
  assert.equal(await backupTick(), null);
  await admin('PATCH', '/storage-settings', { fileCapMb: 1024, backupCapMb: 500, backupEvery: 0 });
  assert.equal(await backupTick(), null);
  const next = await backupTick(Date.now() + 11 * 60 * 1000);
  assert.ok(next && next.name !== backup.name);
  assert.equal((await admin('GET', '/backups')).length, 2);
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
