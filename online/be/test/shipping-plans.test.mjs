import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.ts';
import { openDatabase } from '../src/database.ts';
import { migrateCompletedOrders } from '../src/migrations/completed-orders.ts';
import { configureFileStore } from '../src/file-store.ts';
import { hashPassword } from '../src/password.ts';
import { products, records, stockLines, users, warehouses } from '../src/schema.ts';

const warehouseId = randomUUID();
const otherWarehouse = randomUUID();
const productId = randomUUID();
const secondProduct = randomUUID();
const box = (quantity, id = productId) => ({ items: [{ productId: id, quantity }] });
const plan = (...boxes) => ({ title: 'December', destination: 'YYZ4', notes: 'Keep dry', warehouseId, boxes });

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'erp-plans-'));
  const { db, client } = await openDatabase(folder);
  t.after(async () => {
    client.close();
    await rm(folder, { recursive: true, force: true });
  });
  const password = randomUUID();
  const passwordHash = await hashPassword(password);
  const people = Object.fromEntries(['partner', 'other', 'admin', 'superAdmin'].map(role => [role, randomUUID()]));
  await db.insert(users).values(Object.entries(people).map(([role, id]) => ({
    id, alias: role, username: role.toLowerCase(), role: role === 'other' ? 'partner' : role, passwordHash,
  })));
  await db.insert(warehouses).values([
    { id: warehouseId, partnerId: people.partner, name: 'A', location: 'Ontario' },
    { id: otherWarehouse, partnerId: people.other, name: 'B', location: 'BC' },
  ]);
  await db.insert(products).values([{ id: productId, code: 'F5' }, { id: secondProduct, code: 'N5' }]);
  const stock = { warehouseId, productId, status: 'available' };
  await db.insert(stockLines).values([
    { ...stock, id: randomUUID(), quantity: 5, createdAt: 1, settled: true, notes: 'old' },
    { ...stock, id: randomUUID(), quantity: 10, createdAt: 2, notes: 'new' },
    { ...stock, id: randomUUID(), productId: secondProduct, quantity: 4, createdAt: 3 },
    { ...stock, id: randomUUID(), warehouseId: otherWarehouse, quantity: 99, createdAt: 1 },
  ]);

  const { app } = createApp(db, configureFileStore(folder));
  async function login(role) {
    const response = await app.request('/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: role.toLowerCase(), password }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    return async (method, path, data, expected = 200) => {
      const headers = { cookie };
      const multipart = data instanceof FormData;
      if (!multipart) headers['content-type'] = 'application/json';
      const res = await app.request('/api' + path, { method, headers, body: multipart ? data : JSON.stringify(data) });
      if (res.ok && res.headers.get('content-type')?.startsWith('image/')) return new Uint8Array(await res.arrayBuffer());
      const result = await res.json();
      if (Array.isArray(expected)) {
        assert.ok(expected.includes(res.status), method + ' ' + path + ': ' + JSON.stringify(result));
        return res.status;
      }
      assert.equal(res.status, expected, method + ' ' + path + ': ' + JSON.stringify(result));
      return result;
    };
  }
  const [partner, other, admin, owner] = await Promise.all(Object.keys(people).map(login));
  const inventory = async (onHand, available, boxed) => {
    const rows = await partner('GET', '/inventory');
    const row = rows.find(item => item.productId === productId);
    assert.deepEqual([row.onHand, row.available, row.boxed], [onHand, available, boxed]);
  };
  return { db, people, partner, other, admin, owner, inventory };
}

test('deleting a box label clears batch copies and leaves other labels intact', async t => {
  const { admin, partner, other } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan(box(2), box(1)), 201);
  const read = async () => (await partner('GET', '/records/' + id)).details;
  const [a, b] = (await read()).boxes.map(entry => entry.id);
  await partner('POST', '/shipping-plans/' + id + '/batches', { boxIds: [a] }, 201);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  function upload(actor, boxId) {
    const data = new FormData();
    data.set('rec', id);
    data.set('entity', 'outboundOrder');
    data.set('category', 'label');
    data.set('box', boxId);
    data.set('file', new File([png], 'label.png'));
    return actor('POST', '/files', data, 201);
  }
  const first = await upload(partner, a);
  assert.equal(first.expiresAt, undefined);
  const second = await upload(admin, b);
  assert.equal((await read()).batches[0].boxes[0].label, first.id);
  assert.deepEqual(await admin('GET', '/files/' + first.id), new Uint8Array(png));
  await other('GET', '/files/' + first.id, undefined, 404);
  await partner('DELETE', '/files/' + second.id, undefined, 403);
  await partner('DELETE', '/files/' + first.id);
  const after = await read();
  assert.equal(after.boxes[0].label, undefined);
  assert.equal(after.batches[0].boxes[0].label, undefined);
  assert.equal(after.boxes[1].label, second.id);
  await partner('GET', '/files/' + first.id, undefined, 404);
  const next = await upload(partner, a);
  assert.equal((await read()).batches[0].boxes[0].label, next.id);
  await admin('DELETE', '/files/' + next.id);
});

test('an outbound order takes files only as box labels', async t => {
  const { admin, partner } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan(box(1)), 201);
  const [boxId] = (await partner('GET', '/records/' + id)).details.boxes.map(entry => entry.id);
  function upload(actor, category, target, expected) {
    const data = new FormData();
    data.set('rec', id);
    data.set('entity', 'outboundOrder');
    data.set('category', category);
    if (target) data.set('box', target);
    data.set('file', new File([Buffer.from('%PDF-1.4 test')], 'file.pdf'));
    return actor('POST', '/files', data, expected);
  }
  for (const actor of [partner, admin]) {
    await upload(actor, 'label', undefined, 400);
    await upload(actor, 'evidence', undefined, 400);
  }
  await upload(partner, 'evidence', boxId, 400);
  assert.deepEqual(await partner('GET', '/files?rec=' + id), []);
  const label = await upload(partner, 'label', boxId, 201);
  assert.deepEqual((await partner('GET', '/files?rec=' + id)).map(file => file.id), [label.id]);
});

test('OUT-08: two batches use the current order title and keep their own ship dates and inbound numbers', async t => {
  const { partner, owner, inventory } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan(box(1), box(1)), 201);
  const path = '/shipping-plans/' + id;
  const read = () => partner('GET', '/records/' + id);
  const [a, b] = (await read()).details.boxes.map(entry => entry.id);
  const assign = (input, status = 201) => partner('POST', path + '/batches', input, status);
  await assign({ name: 'Old label', boxIds: [a] }, 400);
  await assign({ date: '2026-02-30', boxIds: [a] }, 400);
  await assign({ inboundNumber: 'x'.repeat(101), boxIds: [a] }, 400);
  const one = await assign({ date: '2026-12-18', inboundNumber: ' IB-1 ', boxIds: [a] });
  const two = await assign({ date: '2026-12-18', inboundNumber: 'IB-2', boxIds: [b] });
  await partner('PATCH', path, { title: 'New title' });
  await partner('PATCH', path + '/batches/' + two.id, { date: '2026-12-19' });
  const detail = await read();
  const [listRow] = await partner('GET', '/records?kind=outboundOrder');
  for (const row of [detail, listRow]) {
    assert.equal(row.title, 'New title');
    assert.deepEqual(row.details.batches.map(batch => [
      batch.id, batch.date, batch.inboundNumber, batch.boxes[0].id, 'name' in batch, 'title' in batch,
    ]), [
      [one.id, '2026-12-18', 'IB-1', a, false, false],
      [two.id, '2026-12-19', 'IB-2', b, false, false],
    ]);
  }
  const events = (await owner('GET', '/audit')).filter(event => event.recordId === id);
  const assigned = events.filter(event => event.action === 'assignBatch');
  assert.equal(assigned.length, 2);
  assert.ok(assigned.every(event => !('name' in event.payload.batch)));
  const edit = events.find(event => event.action === 'editBatch');
  assert.deepEqual(edit.payload.changes, { date: { from: '2026-12-18', to: '2026-12-19' } });
  await inventory(15, 13, 2);
});

test('complete batch ships only confirmed processing boxes once and keeps other batches intact', async t => {
  const { partner, admin, owner, inventory, people } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan(box(1), box(2), box(3), box(4), box(2)), 201);
  const read = async () => (await partner('GET', '/records/' + id)).details;
  const [a, b, c, d, e] = (await read()).boxes.map(entry => entry.id);
  const path = '/shipping-plans/' + id + '/batches';
  const first = await partner('POST', path, { boxIds: [a, b, c, d] }, 201);
  const batch = path + '/' + first.id;
  const complete = batch + '/complete';
  const request = { confirmed: true, boxIds: [c, d] };
  await admin('POST', complete, request, 403);
  await partner('POST', complete, { ...request, confirmed: false }, 400);
  await partner('POST', complete, { ...request, boxIds: [] }, 400);
  await partner('POST', complete, { ...request, boxIds: [c, c] }, 400);
  await partner('POST', batch + '/boxes/' + a + '/actions', { action: 'complete' });
  await partner('POST', batch + '/boxes/' + b + '/actions', { action: 'return' });
  await partner('POST', path, { boxIds: [b, e] }, 201);
  await partner('POST', complete, { ...request, boxIds: [b, c, d] }, 409);
  await partner('POST', complete, { ...request, boxIds: [c, e] }, 409);
  await inventory(14, 3, 11);
  assert.deepEqual(await partner('POST', complete, request), { completed: 2, units: 7 });
  await owner('POST', complete, request, 403);
  await partner('POST', complete, request, 409);
  await inventory(7, 3, 4);
  const [one, two] = (await read()).batches;
  assert.deepEqual([one.state, one.completed, one.returned, two.processing], ['completed', 3, 1, 2]);
  const events = (await owner('GET', '/audit')).filter(event => event.action === 'completeBatch');
  assert.equal(events.length, 1);
  assert.equal(events[0].actor, people.partner);
  assert.deepEqual(events[0].payload.boxIds, [c, d]);
});

test('selection actions are scoped, atomic and can reopen the original batch without re-reserving stock', async t => {
  const { partner, admin, owner, other, inventory, people } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan(box(2), box(3), box(4)), 201);
  const read = () => partner('GET', '/records/' + id);
  const [a, b, c] = (await read()).details.boxes.map(box => box.id);
  const path = '/shipping-plans/' + id + '/batches';
  const batch = await partner('POST', path, { boxIds: [a, b, c] }, 201);
  const url = path + '/' + batch.id + '/actions';
  const input = async (action, from, boxIds) => ({ action, from, boxIds, confirmed: true, updatedAt: (await read()).updatedAt });
  const request = await input('complete', 'processing', [a]);
  await admin('POST', url, request, 403);
  await partner('POST', url, { ...request, confirmed: false }, 400);
  await partner('POST', url, { ...request, boxIds: [a, a] }, 400);
  await partner('POST', url, { ...request, boxIds: [] }, 400);
  assert.deepEqual(await partner('POST', url, request), { count: 1, units: 2 });
  await inventory(13, 6, 7);
  await partner('POST', url, await input('complete', 'processing', [b, a]), 409);
  await admin('POST', url, await input('return', 'processing', [b]), 403);
  await admin('POST', url, await input('return', 'completed', [a]), 403);
  await partner('POST', url, await input('return', 'processing', [b, c]));
  assert.equal((await read()).details.batches[0].state, 'completed');
  const restore = await input('restore', 'returned', [b, c]);
  await other('POST', url, restore, 404);
  await admin('POST', url, restore, 403);
  const retry = () => partner('POST', url, restore, [200, 409]);
  assert.deepEqual((await Promise.all([retry(), retry()])).sort(), [200, 409]);
  await inventory(13, 6, 7);
  const opened = (await read()).details.batches[0];
  assert.deepEqual([opened.state, opened.completed, opened.processing], ['processing', 1, 2]);
  await partner('POST', url, await input('return', 'completed', [a]));
  await partner('POST', url, await input('restore', 'returned', [a]));
  await inventory(15, 6, 9);
  await partner('POST', url, request, 409);
  assert.deepEqual(await partner('POST', url, await input('complete', 'processing', [a, b, c])), { count: 3, units: 9 });
  await inventory(6, 6, 0);
  const logs = (await owner('GET', '/audit')).filter(event => event.action === 'restoreBoxes');
  assert.equal(logs.length, 2);
  assert.ok(logs.every(entry => entry.actor === people.partner));
  const log = logs.find(entry => entry.payload.boxIds.length === 2);
  assert.deepEqual(log.payload.boxIds, [b, c]);
  assert.equal(log.payload.quantity, 7);
});

test('restoration rejects released, changed or reassigned boxes without restoring a subset', async t => {
  const { partner, admin, inventory } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan(box(1), box(2), box(3), box(4)), 201);
  const read = () => partner('GET', '/records/' + id);
  const [a, b, c, d] = (await read()).details.boxes.map(box => box.id);
  const path = '/shipping-plans/' + id;
  const first = await partner('POST', path + '/batches', { boxIds: [a, b, c, d] }, 201);
  const url = path + '/batches/' + first.id + '/actions';
  await partner('POST', url, { action: 'return', from: 'processing', boxIds: [a, b, c, d], updatedAt: (await read()).updatedAt, confirmed: true });
  await partner('POST', path + '/boxes/' + b + '/release', { confirmed: true });
  await partner('PUT', path + '/boxes/' + c, box(2));
  await partner('POST', path + '/batches', { boxIds: [d] }, 201);
  const { updatedAt, details } = await read();
  assert.deepEqual(details.batches[0].boxes.map(entry => entry.restoreBlocked), [null, 'released', 'edited', 'assigned']);
  for (const ineligible of [b, c, d]) {
    await partner('POST', url, { action: 'restore', from: 'returned', boxIds: [a, ineligible], updatedAt, confirmed: true }, 409);
  }
  assert.equal((await read()).details.batches[0].returned, 4);
  await inventory(15, 8, 7);
});

test('per-box shipment, return, reassignment, and confirmed unpacking preserve stock origin', async t => {
  const { admin, owner, partner, other, inventory, people } = await fixture(t);
  const request = plan({ ...box(3), label: 'a.png' }, { items: [...box(6).items, ...box(2, secondProduct).items] }, box(1));
  for (const user of [admin, owner]) await user('POST', '/shipping-plans', request, 403);
  await other('POST', '/shipping-plans', request, 404);
  await admin('POST', '/auth/act-as', { userId: people.partner });
  const { id } = await admin('POST', '/shipping-plans', request, 201);
  const path = '/shipping-plans/' + id;
  const read = async () => (await partner('GET', '/records/' + id)).details;
  const initial = await read();
  const [a, b, c] = initial.boxes.map(item => item.id);
  assert.equal(initial.boxes[0].label, 'a.png');
  assert.equal(initial.boxes[0].stockLineIds, undefined);
  await inventory(15, 5, 10);
  await other('GET', '/records/' + id, undefined, 404);
  await other('POST', path + '/boxes', box(1), 404);
  await partner('POST', '/records/' + id + '/actions', { action: 'submit' }, 404);
  await partner('PATCH', '/records/' + id, request, 404);
  await owner('POST', path + '/batches', { boxIds: [a, b] }, 403);
  await admin('POST', path + '/batches', { boxIds: [a, a] }, 400);
  const first = await admin('POST', path + '/batches', { boxIds: [a, b] }, 201);
  assert.deepEqual((await read()).progress, { assigned: 2, total: 3 });
  const inbound = '/records/' + id + '/inbound-number';
  // CF-10: the partner, or an admin acting as one, sets the inbound number; admins in their own name are refused.
  await partner('PUT', inbound, { batchId: first.id, value: 'IB-0' });
  await owner('PUT', inbound, { batchId: first.id, value: 'X' }, 403);
  await admin('PUT', inbound, { batchId: first.id, value: 'IB-1' });
  await partner('PUT', inbound, { value: 'IB-1' }, 400);
  await other('PUT', inbound, { batchId: first.id, value: 'X' }, 404);
  assert.equal((await read()).batches[0].inboundNumber, 'IB-1');
  assert.equal(typeof (await read()).batches[0].createdAt, 'number');
  const batchPath = path + '/batches/' + first.id;
  await owner('PATCH', batchPath, { date: '2026-12-20' }, 403);
  await other('PATCH', batchPath, { date: '2026-12-20' }, 404);
  await partner('PATCH', path + '/batches/' + randomUUID(), { date: '2026-12-20' }, 404);
  await partner('PATCH', batchPath, { name: 'Old batch name' }, 400);
  await partner('PATCH', batchPath, {}, 400);
  await partner('PATCH', batchPath, { date: '2026-12-20' });
  assert.deepEqual([(await read()).batches[0].date, (await read()).batches[0].inboundNumber], ['2026-12-20', 'IB-1']);
  await partner('PATCH', batchPath, { inboundNumber: 'IB-2' });
  assert.deepEqual([(await read()).batches[0].date, (await read()).batches[0].inboundNumber], ['2026-12-20', 'IB-2']);
  await admin('PATCH', batchPath, { date: '', inboundNumber: '' });
  assert.deepEqual([(await read()).batches[0].date, (await read()).batches[0].inboundNumber], [undefined, undefined]);
  await partner('PUT', inbound, { batchId: first.id, value: 'IB-1' });
  await inventory(15, 5, 10);
  await partner('POST', path + '/batches', { boxIds: [c, b] }, 409);
  await partner('POST', path + '/boxes/' + b + '/release', { confirmed: true }, 409);
  const action = (batch, boxId) => path + '/batches/' + batch.id + '/boxes/' + boxId + '/actions';
  await admin('POST', action(first, b), { action: 'complete' });
  await admin('DELETE', '/auth/act-as');
  await inventory(9, 5, 4);
  const shipped = await partner('GET', '/stock-lines?view=shipped');
  assert.deepEqual(shipped.map(x => [x.notes, x.quantity, x.settled]),
    [['old', 2, true], ['new', 4, false], ['', 2, false]]);
  const shipmentRows = async () => (await owner('GET', '/database?table=stock_shipped')).rows;
  const rows = await shipmentRows();
  assert.deepEqual(rows.map(line => line.stock_line_id).sort(), shipped.map(line => line.id).sort());
  assert.ok(rows.every(line => line.record_id === id && line.ship_date === null));
  await admin('GET', '/database?table=stock_shipped', undefined, 403);
  await partner('POST', action(first, b), { action: 'complete' }, 409);
  await admin('POST', action(first, a), { action: 'return' }, 403);
  await partner('POST', action(first, a), { action: 'return' });
  let batch = (await read()).batches[0];
  assert.deepEqual([batch.state, batch.completed, batch.returned], ['completed', 1, 1]);
  await partner('PUT', inbound, { batchId: first.id, value: 'IB-2' }, 409);
  await owner('PUT', inbound, { batchId: first.id, value: 'IB-2' }, 403);
  await partner('PATCH', batchPath, { inboundNumber: 'IB-2' });
  assert.equal((await read()).batches[0].inboundNumber, 'IB-2');
  await owner('POST', action(first, b), { action: 'return', confirmed: true }, 403);
  await partner('POST', action(first, b), { action: 'return' }, 400);
  await inventory(9, 5, 4);
  assert.deepEqual(await shipmentRows(), rows);
  await partner('POST', action(first, b), { action: 'return', confirmed: true });
  assert.deepEqual(await shipmentRows(), []);
  await inventory(15, 5, 10);
  batch = (await read()).batches[0];
  assert.deepEqual([batch.state, batch.completed, batch.returned], ['completed', 0, 2]);
  const next = await partner('POST', path + '/batches', { boxIds: [b] }, 201);
  await partner('POST', action(first, b), { action: 'complete' }, 409);
  await partner('POST', action(next, b), { action: 'return' });
  await partner('POST', path + '/boxes/' + b + '/release', { confirmed: false }, 400);
  await partner('POST', path + '/boxes/' + b + '/release', { confirmed: true });
  await inventory(15, 11, 4);
  assert.equal((await read()).batches[1].boxes[0].items[0].quantity, 6);
  assert.deepEqual((await read()).progress, { assigned: 0, total: 2 });
  const events = await owner('GET', '/audit');
  const creation = events.find(x => x.action === 'create' && x.recordId === id);
  assert.deepEqual([creation.actor, creation.onBehalfOf], [people.admin, people.partner]);
});

test('plan edits reserve only the difference and failed or concurrent writes cannot double allocate', async t => {
  const { partner, inventory, owner, other } = await fixture(t);
  await partner('POST', '/shipping-plans', plan(box(10), box(6)), 409);
  assert.deepEqual(await partner('GET', '/records?kind=outboundOrder'), []);
  await inventory(15, 15, 0);
  const { id } = await partner('POST', '/shipping-plans', plan(box(4)), 201);
  const path = '/shipping-plans/' + id;
  const read = () => partner('GET', '/records/' + id);
  const first = (await read()).details.boxes[0].id;
  // CF-10: the inbound number of a shipment batch replaced the tracking number (2026-12-22).
  await partner('POST', '/shipping-plans', { ...plan(box(1)), tracking: 'X' }, 400);
  await partner('PATCH', path, { tracking: 'X' }, 400);
  await partner('PATCH', path, { title: 'New title' });
  const row = await read();
  assert.deepEqual([row.title, row.notes, row.details.destination], ['New title', 'Keep dry', 'YYZ4']);
  await owner('PUT', path + '/boxes/' + first, box(2), 403);
  await partner('PUT', path + '/boxes/' + first, box(16), 409);
  await inventory(15, 11, 4);
  await partner('PUT', path + '/boxes/' + first, box(8));
  await inventory(15, 7, 8);
  await partner('PUT', path + '/boxes/' + first, box(2));
  await inventory(15, 13, 2);
  const second = await partner('POST', path + '/boxes', box(7), 201);
  await inventory(15, 6, 9);
  const assign = () => partner('POST', path + '/batches', { boxIds: [second.id] }, [201, 409]);
  assert.deepEqual((await Promise.all([assign(), assign()])).sort(), [201, 409]);
  assert.equal((await read()).details.batches.length, 1);
  const reserve = () => partner('POST', '/shipping-plans', plan(box(5)), [201, 409]);
  assert.deepEqual((await Promise.all([reserve(), reserve()])).sort(), [201, 409]);
  await inventory(15, 1, 14);
  await other('GET', '/stock-lines?warehouseId=' + warehouseId, undefined, 404);
  const rows = await owner('GET', '/stock-lines?warehouseId=' + warehouseId);
  assert.ok(rows.length && rows.every(row => row.warehouseId === warehouseId));
});

test('historical orders migrate to completed batches with exact stock and ship dates', async t => {
  const { db, partner, owner, admin, people, inventory } = await fixture(t);
  const id = randomUUID(), original = randomUUID();
  const input = { ...plan(box(3)), kind: 'outboundOrder' };
  for (const user of [partner, admin, owner]) await user('POST', '/records', input, 404);
  const order = {
    id, kind: 'outboundOrder', warehouseId, ownerId: people.partner, title: 'A（2026/11/26 送仓）', notes: 'old',
    state: 'completed', createdAt: 1, updatedAt: 2, imported: true,
    details: { destination: 'YYZ4', items: box(6).items, inboundNumber: 'IB-9',
      boxes: [{ ...box(2), label: 'label.pdf', sizeCm: '10×10×10', weightKg: 2 }, box(4)] },
  };
  await db.insert(records).values(order);
  const shipped = { warehouseId, productId, status: 'shipped', recordId: id, notes: 'untouched' };
  await db.insert(stockLines).values([
    { ...shipped, id: original, quantity: 5, createdAt: 1, shipDate: 2000 },
    { ...shipped, id: randomUUID(), quantity: 1, createdAt: 2, shipDate: 1000, settled: true },
  ]);
  await migrateCompletedOrders(db);
  const read = () => partner('GET', '/records/' + id);
  const row = await read();
  await migrateCompletedOrders(db);
  assert.deepEqual(await read(), row);
  assert.deepEqual([row.state, row.title, row.createdAt, row.updatedAt, row.imported], ['planned', order.title, 1, 2, true]);
  assert.equal(row.details.inboundNumber, undefined);
  const [batch] = row.details.batches;
  assert.deepEqual([batch.state, batch.date, batch.inboundNumber, batch.completed], ['completed', '2026-11-26', 'IB-9', 2]);
  assert.equal(batch.shipDates, undefined);
  assert.deepEqual(row.details.shipDates, []);
  assert.equal(batch.boxes[0].label, 'label.pdf');
  assert.equal(batch.boxes[0].stockLineIds, undefined);
  assert.deepEqual((await partner('GET', '/records?kind=outboundOrder'))[0].details, row.details);
  const linked = (await partner('GET', '/stock-lines?view=shipped')).filter(line => line.recordId === id && line.shipDate === 2000);
  assert.equal(linked.length, 2);
  assert.equal(linked.reduce((n, line) => n + line.quantity, 0), 5);
  assert.ok(linked.every(line => line.notes === 'untouched' && !line.settled));
  const viewer = await owner('GET', '/database?table=stock_lines');
  assert.ok(viewer.columns.includes('ship_date'));
  for (const line of linked) assert.equal(viewer.rows.find(row => row.id === line.id).ship_date, 2000);
  await inventory(15, 15, 0);
  const path = '/records/' + id;
  for (const user of [partner, admin, owner]) {
    await user('PATCH', path, input, 404);
    for (const action of ['complete', 'recall', 'submit', 'cancel']) await user('POST', path + '/actions', { action }, 404);
    const detail = await user('GET', path);
    assert.equal(detail.actions, undefined);
    assert.equal(detail.history, undefined);
  }
  for (const user of [partner, admin]) await user('GET', '/audit', undefined, 403);
  const changes = (await owner('GET', '/audit')).filter(e => e.recordId === id && e.action === 'migrateShipment');
  assert.equal(changes.length, 1);
  await owner('POST', '/auth/act-as', { userId: people.partner });
  await owner('GET', '/audit', undefined, 403);
  await owner('DELETE', '/auth/act-as');
  const action = '/shipping-plans/' + id + '/batches/' + batch.id + '/actions';
  const selection = { action: 'return', from: 'completed', confirmed: true, boxIds: [batch.boxes[0].id], updatedAt: row.updatedAt };
  await admin('POST', action, selection, 403);
  await partner('POST', action, selection);
  await partner('POST', action, selection, 409);
  await inventory(17, 15, 2);
  const after = await read();
  assert.deepEqual(after.details.shipDates, [2000]);
  assert.deepEqual(after.details.batches[0].boxes.map(b => b.status), ['returned', 'completed']);
  await partner('POST', action, { ...selection, action: 'restore', from: 'returned', updatedAt: after.updatedAt });
  await inventory(17, 15, 2);
  assert.equal((await read()).details.batches[0].state, 'processing');
});

test('a stock mismatch rolls back the migration of every standalone order', async t => {
  const { db, people } = await fixture(t);
  const ids = [randomUUID(), randomUUID()];
  for (const id of ids) {
    await db.insert(records).values({
      id, kind: 'outboundOrder', warehouseId, ownerId: people.partner, title: 'Old', notes: '',
      state: 'completed', createdAt: 1, updatedAt: 2,
      details: { destination: '', items: box(4).items, boxes: [box(2), box(2)] },
    });
    await db.insert(stockLines).values({ id: randomUUID(), warehouseId, productId, status: 'shipped',
      recordId: id, quantity: id === ids[0] ? 4 : 3, createdAt: 1 });
  }
  const state = async () => [await db.select().from(records), await db.select().from(stockLines)];
  const before = await state();
  await assert.rejects(migrateCompletedOrders(db), /stock and boxes do not match/);
  assert.deepEqual(await state(), before);
});

// CF-12: custom values are edited by admins in their own name in any state; partners only read them (2026-12-22).
test('custom values are edited by admins and read by partners', async t => {
  const { partner, admin, owner, people } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan(box(1)), 201);
  await admin('POST', '/order-fields', { name: 'Carrier', nameZh: '承运商', visibility: 'edit' }, 400);
  const field = await admin('POST', '/order-fields', { name: 'Carrier', nameZh: '承运商' }, 201);
  const hidden = await admin('POST', '/order-fields', { name: 'Cost', nameZh: '成本', visibility: 'admin' }, 201);
  const path = '/records/' + id + '/fields';
  await partner('PUT', path, { fieldId: field.id, value: 'A' }, 403);
  await admin('PUT', path, { fieldId: field.id, value: 'B' });
  await owner('PUT', path, { fieldId: field.id, value: 'C' });
  await admin('PUT', path, { fieldId: hidden.id, value: '9' });
  await admin('POST', '/auth/act-as', { userId: people.partner });
  await admin('PUT', path, { fieldId: field.id, value: 'D' }, 403);
  const seen = await partner('GET', '/order-fields');
  assert.deepEqual(seen.definitions.map(entry => [entry.name, entry.visibility]), [['Carrier', 'view']]);
  assert.deepEqual(seen.values.map(entry => entry.value), ['C']);
});

// CAT-01: the partner adds and edits products; admins only while acting as the partner (2026-12-21).
test('products are added and edited by the partner or an admin acting as one', async t => {
  const { partner, admin, owner, people } = await fixture(t);
  const product = { code: 'cat-1', category: '', categoryZh: '' };
  for (const user of [admin, owner]) await user('POST', '/products', product, 403);
  const { id } = await partner('POST', '/products', product, 201);
  for (const user of [admin, owner]) await user('PATCH', '/products/' + id, { ...product, code: 'cat-2' }, 403);
  await admin('POST', '/auth/act-as', { userId: people.partner });
  await admin('PATCH', '/products/' + id, { ...product, code: 'cat-2' });
  await admin('POST', '/products', { ...product, code: 'cat-3' }, 201);
  assert.deepEqual((await partner('GET', '/products')).map(row => row.code).filter(code => code.startsWith('CAT')), ['CAT-2', 'CAT-3']);
});

test('CAT-01: product categories pair both labels and preserve custom names across catalog and stock', async t => {
  const { partner } = await fixture(t);
  const { id } = await partner('POST', '/products', { code: 'demo', categoryZh: '呼吸机' }, 201);
  const labels = async (path, key) => {
    const row = (await partner('GET', path)).find(row => (row.productId ?? row.id) === key);
    return [row.category, row.categoryZh];
  };
  assert.deepEqual(await labels('/products', id), ['Machine', '呼吸机']);
  const edit = (fields, status = 200) => partner('PATCH', '/products/' + productId, { code: 'F5', ...fields }, status);
  await edit({ category: 'mask', categoryZh: '面罩' });
  for (const path of ['/products', '/inventory', '/stock-lines']) {
    assert.deepEqual(await labels(path, productId), ['Mask', '氧气面罩']);
  }
  await edit({ category: 'Machine', categoryZh: '氧气面罩' }, 400);
  await edit({ categoryZh: '收纳袋' }, 400);
  assert.deepEqual(await labels('/products', productId), ['Mask', '氧气面罩']);
  await edit({ category: ' Travel case ', categoryZh: ' 收纳袋 ' });
  assert.deepEqual(await labels('/products', productId), ['Travel case', '收纳袋']);
  await edit({ category: 'Battery' });
  assert.deepEqual(await labels('/products', productId), ['Battery', '电池']);
  await edit({ category: '', categoryZh: '' });
  assert.deepEqual(await labels('/products', productId), ['', '']);
});

test('FILE-01: only box labels are accepted and downloads are scoped to the order warehouse', async t => {
  const { partner, admin, owner, other } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan(box(1)), 201);
  const [entry] = (await partner('GET', '/records/' + id)).details.boxes;
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
  function upload(category, expected, bytes = png) {
    const form = new FormData();
    form.set('rec', id);
    form.set('entity', 'outboundOrder');
    form.set('box', entry.id);
    form.set('category', category);
    form.set('file', new File([bytes], 'receipt.png'));
    return partner('POST', '/files', form, expected);
  }
  await upload('evidence', 400);
  const file = await upload('label', 201);
  const path = '/files/' + file.id;
  for (const user of [admin, owner]) assert.deepEqual(await user('GET', path), new Uint8Array(png));
  await other('GET', path, undefined, 404);
  await partner('DELETE', path);
  await upload('label', 201);
});

test('box sizes are empty or three positive numbers stored as L×W×H', async t => {
  const { partner } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan({ ...box(1), sizeCm: ' 45 x 40*31.5 ' }, box(1)), 201);
  const read = async () => (await partner('GET', '/records/' + id)).details.boxes;
  assert.deepEqual((await read()).map(entry => entry.sizeCm ?? ''), ['45×40×31.5', '']);
  for (const sizeCm of ['45×40', '45×0×31', '45××31', 'big', '45×40×600']) {
    const { error } = await partner('POST', '/shipping-plans', plan({ ...box(1), sizeCm }), 400);
    assert.match(error, /Enter the size as length, width and height in cm$/);
  }
  const [first] = await read();
  await partner('PUT', '/shipping-plans/' + id + '/boxes/' + first.id, { ...box(1), sizeCm: '45×40' }, 400);
  await partner('PUT', '/shipping-plans/' + id + '/boxes/' + first.id, { ...box(1), sizeCm: '50X40X35' });
  assert.equal((await read())[0].sizeCm, '50×40×35');
});

test('OUT-10: only unassigned stock dates appear in Plan and missing batch dates stay empty', async t => {
  const { db, partner } = await fixture(t);
  const date = Date.UTC(2026, 10, 26, 12);
  await db.update(stockLines).set({ shipDate: date });
  const { id } = await partner('POST', '/shipping-plans', plan(box(2), box(4)), 201);
  const read = async () => (await partner('GET', '/records/' + id)).details;
  const before = await read();
  assert.deepEqual(before.shipDates, [date]);
  const [a, b] = before.boxes;
  const path = '/shipping-plans/' + id + '/batches';
  const first = await partner('POST', path, { boxIds: [a.id] }, 201);
  assert.deepEqual((await read()).shipDates, [date]);
  await partner('POST', path, { boxIds: [b.id], date: '2026-12-18' }, 201);
  const detail = await read();
  assert.deepEqual(detail.shipDates, []);
  assert.deepEqual(detail.batches.map(batch => batch.date), [undefined, '2026-12-18']);
  assert.ok(detail.batches.every(batch => !('shipDates' in batch) && !('dueDates' in batch)));
  await partner('POST', path + '/' + first.id + '/boxes/' + a.id + '/actions', { action: 'return' });
  assert.deepEqual((await read()).shipDates, [date]);
});

test('OUT-08: History saves shared title and notes and only this batch’s fields in one audit event', async t => {
  const { db, partner, other, admin, owner, people } = await fixture(t);
  const { id } = await partner('POST', '/shipping-plans', plan(box(2), box(1)), 201);
  const read = () => partner('GET', '/records/' + id);
  const [a, b] = (await read()).details.boxes;
  const batches = '/shipping-plans/' + id + '/batches';
  const { id: batchId } = await partner('POST', batches, { boxIds: [a.id], date: '2026-11-26', inboundNumber: 'A' }, 201);
  await partner('POST', batches, { boxIds: [b.id], inboundNumber: 'B' }, 201);
  const path = batches + '/' + batchId;
  const edit = { title: 'Shared', notes: 'Keep cool', date: '2026-12-18', inboundNumber: 'A2' };
  await partner('PATCH', path, edit, 409);
  await partner('POST', path + '/complete', { boxIds: [a.id], confirmed: true });
  const before = await read();
  const stock = await db.select().from(stockLines);
  await other('PATCH', path, edit, 404);
  await admin('PATCH', path, edit, 403);
  await owner('PATCH', path, edit, 403);
  for (const bad of [{ title: '  ' }, { title: 'x'.repeat(121) }, { notes: 'x'.repeat(4001) },
    { date: '2026-02-31' }, { destination: 'Other' }]) {
    await partner('PATCH', path, { ...edit, ...bad }, 400);
  }
  assert.deepEqual(await read(), before);
  await partner('PATCH', path, edit);
  const [row] = await partner('GET', '/records?kind=outboundOrder');
  assert.deepEqual([row.title, row.notes, row.details.destination], ['Shared', 'Keep cool', 'YYZ4']);
  const [first, second] = row.details.batches;
  assert.equal(first.state, 'completed');
  assert.deepEqual(first, { ...before.details.batches[0], date: edit.date, inboundNumber: edit.inboundNumber });
  assert.deepEqual(second, before.details.batches[1]);
  const events = (await owner('GET', '/audit')).filter(e => e.recordId === id && e.action === 'editBatch');
  assert.equal(events.length, 1);
  assert.equal(events[0].payload.batchId, batchId);
  assert.deepEqual(events[0].payload.changes, {
    title: { from: 'December', to: 'Shared' }, notes: { from: 'Keep dry', to: 'Keep cool' },
    date: { from: '2026-11-26', to: edit.date }, inboundNumber: { from: 'A', to: 'A2' },
  });
  await admin('POST', '/auth/act-as', { userId: people.partner });
  await admin('PATCH', path, { notes: '', date: '' });
  const after = await read();
  assert.equal(after.title, 'Shared');
  assert.equal(after.notes, '');
  assert.equal(after.details.batches[0].date, undefined);
  assert.equal(after.details.batches[0].inboundNumber, 'A2');
  assert.deepEqual(await db.select().from(stockLines), stock);
});

test('FIN-03: splitting shipped products keeps both fragments in one box through return and release', async t => {
  const { admin, partner, owner, inventory } = await fixture(t);
  const contents = { items: [...box(9).items, ...box(3, secondProduct).items] };
  const { id } = await partner('POST', '/shipping-plans', plan(contents), 201);
  const path = '/shipping-plans/' + id;
  const boxId = (await partner('GET', '/records/' + id)).details.boxes[0].id;
  const batch = await partner('POST', path + '/batches', { boxIds: [boxId] }, 201);
  const action = path + '/batches/' + batch.id + '/boxes/' + boxId + '/actions';
  await partner('POST', action, { action: 'complete' });
  const read = async () => (await partner('GET', '/settlements?warehouseId=' + warehouseId)).rows;
  const items = (await read()).map(({ productId, shipped, available, settled, availableRemaining, shippedRemaining }) =>
    ({ productId, shipped, available, settled, quantity: 2, availableQuantity: 0, shippedQuantity: 2,
      availableRemaining, shippedRemaining }));
  const sheet = await partner('POST', '/settlements', { warehouseId, confirmed: true, items }, 201);
  await admin('POST', '/settlements/' + sheet.id + '/complete', { confirmed: true, revision: 1 });
  assert.deepEqual((await read()).map(row => row.settled), [7, 2]);
  const shipped = (await owner('GET', '/database?table=stock_shipped')).rows;
  assert.equal(shipped.length, 5);
  assert.equal(shipped.filter(row => row.settled).reduce((n, row) => n + row.quantity, 0), 9);
  await partner('POST', action, { action: 'return', confirmed: true });
  assert.deepEqual((await read()).map(row => row.settled), [0, 0]);
  await inventory(15, 6, 9);
  assert.equal((await owner('GET', '/database?table=stock_shipped')).total, 0);
  await partner('POST', path + '/boxes/' + boxId + '/release', { confirmed: true });
  await inventory(15, 15, 0);
  assert.deepEqual((await read()).map(row => row.settled), [7, 2]);
  await admin('POST', '/settlements/' + sheet.id + '/reverse', { confirmed: true, revision: 2 });
  assert.deepEqual((await read()).map(row => row.settled), [5, 0]);
});
