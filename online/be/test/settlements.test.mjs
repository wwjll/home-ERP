import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { eq } from 'drizzle-orm';
import { createApp } from '../src/app.ts';
import { openDatabase } from '../src/database.ts';
import { configureFileStore } from '../src/file-store.ts';
import { hashPassword } from '../src/password.ts';
import { products, stockLines, users, warehouses } from '../src/schema.ts';
import { compare } from '../../fe/src/modules/settlements/comparison.ts';
import { exceedsCapacity, invalidCount, quantities, restoreSelection } from '../../fe/src/modules/settlements/quantities.ts';

const warehouseId = randomUUID(), other = randomUUID();
const models = ['F5', 'NT1', 'NT2', 'NT3', 'RS02'];
const ids = models.map(() => randomUUID());
const figures = [[12, 48, 42, 1], [16, 24, 32, 1], [4, 26, 30, 0], [8, 12, 22, 0], [0, 0, 0, 4]];
const url = '/settlements?warehouseId=' + warehouseId;
const expected = figures.map(([available, shipped, settled, disposed], i) => ({
  productId: ids[i], code: models[i], available, shipped, settled, disposed,
}));
const items = expected.slice(0, 3).map(({ productId, available, shipped, settled }) =>
  ({ productId, available, shipped, settled: 0, quantity: settled }));
const payload = { warehouseId, notes: 'Past settlements', confirmed: true, items };
const command = revision => ({ revision, confirmed: true });

async function fixture(t, legacy = false) {
  const folder = await mkdtemp(join(tmpdir(), 'erp-settlements-'));
  const { db, client } = await openDatabase(folder);
  t.after(async () => {
    client.close();
    await rm(folder, { recursive: true, force: true });
  });
  const password = randomUUID(), passwordHash = await hashPassword(password);
  const partnerId = randomUUID(), adminId = randomUUID(), ownerId = randomUUID(), otherId = randomUUID();
  await db.insert(users).values([
    { id: partnerId, role: 'partner', alias: 'A', username: 'partner', passwordHash },
    { id: otherId, role: 'partner', alias: 'B', username: 'other', passwordHash },
    { id: adminId, role: 'admin', alias: 'C', username: 'admin', passwordHash },
    { id: ownerId, role: 'superAdmin', alias: 'D', username: 'owner', passwordHash },
  ]);
  await db.insert(warehouses).values([
    { id: warehouseId, name: 'A', location: 'Ontario', partnerId },
    { id: other, name: 'B', location: 'BC', partnerId: otherId },
  ]);
  await db.insert(products).values(models.map((code, i) => ({ id: ids[i], code })));
  const line = (productId, status, quantity) => ({ id: randomUUID(), productId, warehouseId, status, quantity, createdAt: 1 });
  const stock = expected.flatMap(row => ['available', 'shipped', 'disposed']
    .filter(key => row[key]).map(key => line(row.productId, key, row[key])));
  await db.insert(stockLines).values([
    ...stock, line(ids[0], 'pending', 5), line(ids[0], 'boxed', 7),
    { ...line(ids[0], 'available', 88), warehouseId: other },
  ]);
  if (legacy) await db.update(stockLines).set({ settled: true }).where(eq(stockLines.id, stock[0].id));
  const { app } = createApp(db, configureFileStore(folder));
  async function login(username) {
    const headers = { 'content-type': 'application/json' };
    const res = await app.request('/api/auth/login', { method: 'POST', headers, body: JSON.stringify({ username, password }) });
    assert.equal(res.status, 200);
    headers.cookie = res.headers.get('set-cookie').split(';')[0];
    return async (method, path, data, status = 200) => {
      const response = await app.request('/api' + path, { method, headers, body: JSON.stringify(data) });
      const result = await response.json();
      assert.equal(response.status, status, path + ' ' + JSON.stringify(result));
      return result;
    };
  }
  return { db, login, partnerId, adminId };
}

test('FIN-01/02: paired bars share a scale and excess is not hidden by remaining quantities', () => {
  const summary = compare(expected, {});
  assert.deepEqual(summary.totals, { available: 40, shipped: 110, disposed: 6, settled: 126, reference: 150, trial: 0, difference: 24 });
  assert.deepEqual([summary.scale, summary.remaining, summary.excess, summary.overCount], [60, 26, 2, 1]);
  const trial = compare(expected, { [ids[0]]: '12', [ids[1]]: '8', [ids[4]]: '4' });
  assert.deepEqual([trial.selected.length, trial.totals.trial, trial.remaining, trial.excess, trial.totals.difference], [2, 20, 6, 2, 4]);
  assert.equal(trial.exceeded.length, 0);
  assert.deepEqual(compare(expected, { [ids[0]]: '19' }).exceeded.map(row => row.code), ['F5']);
  for (const n of ['', '-1', '2.5', '1e3', '0', '100001']) {
    assert.equal(compare(expected, { [ids[1]]: n }).invalid, true);
  }
});

test('FIN-03/04: sheets, history, scoped reads, acting and reversal keep stock unchanged', async t => {
  const { db, login, partnerId, adminId } = await fixture(t);
  const [partner, outsider, admin, owner] = await Promise.all(['partner', 'other', 'admin', 'owner'].map(login));
  const before = await partner('GET', '/stock-lines?view=all');
  await outsider('GET', url, undefined, 404);
  await outsider('POST', '/settlements', payload, 404);
  await admin('POST', '/auth/act-as', { userId: partnerId });
  const { id } = await admin('POST', '/settlements', payload, 201);
  const result = await owner('GET', url);
  assert.deepEqual(result.rows, expected.map(row => ({ ...row, settled: 0, balance: 0,
    category: '', categoryZh: '', availableRemaining: row.available, shippedRemaining: row.shipped })));
  assert.equal(result.sheets[0].notes, payload.notes);
  assert.equal(result.sheets[0].items.length, 3);
  assert.deepEqual(await partner('GET', url), result);
  assert.equal((await owner('GET', '/database?table=settlement_items')).total, 3);
  await admin('GET', '/database?table=settlement_sheets', undefined, 403);
  const event = (await owner('GET', '/audit')).find(row => row.recordId === id);
  assert.deepEqual([event.actor, event.onBehalfOf], [adminId, partnerId]);
  const reverse = '/settlements/' + id + '/reverse';
  await outsider('POST', reverse, command(1), 404);
  await partner('POST', reverse, {}, 400);
  await partner('POST', reverse, command(1));
  await partner('POST', reverse, command(2), 409);
  const after = await partner('GET', url);
  assert.ok(after.sheets[0].reversedAt);
  assert.ok(after.rows.every(row => row.settled === 0));
  assert.deepEqual(await partner('GET', '/stock-lines?view=all'), before);
  assert.equal((await owner('GET', '/audit')).filter(row => row.recordId === id && row.action === 'reverse').length, 1);
  await db.update(stockLines).set({ status: 'boxed' }).where(eq(stockLines.status, 'shipped'));
  assert.ok((await partner('GET', url)).rows.every(row => row.shipped === 0));
});

test('FIN-05: reject invalid, stale, duplicate and disposed-only submissions atomically', async t => {
  const { login } = await fixture(t);
  const partner = await login('partner');
  const send = (change, status) => partner('POST', '/settlements', { ...payload, ...change }, status);
  for (const bad of [[], [items[0], items[0]], [{ ...items[0], quantity: 0 }], [{ ...items[0], quantity: 1.5 }]]) {
    await send({ items: bad }, 400);
  }
  await send({ confirmed: false }, 400);
  await send({ items: [items[0], { ...items[1], quantity: 41 }] }, 409);
  await send({ acceptExcess: true }, 400);
  await send({ items: [items[0], { ...items[1], productId: ids[4], available: 0, shipped: 0 }] }, 409);
  await send({ items: [items[0], { ...items[1], shipped: 3 }] }, 409);
  assert.equal((await partner('GET', url)).sheets.length, 0);
  const { id } = await send({}, 201);
  const admin = await login('admin');
  await admin('POST', '/settlements/' + id + '/complete', command(1));
  await send({}, 409);
  await send({ items: [{ ...items[0], settled: 42, quantity: 19 }] }, 409);
  await send({ items: [{ ...items[0], settled: 42, quantity: 1 }] }, 201);
  const result = await partner('GET', url);
  assert.equal(result.sheets.length, 2);
  assert.deepEqual(result.rows[0], { ...expected[0], balance: 0, category: '', categoryZh: '', availableRemaining: 12, shippedRemaining: 6 });
});

test('FIN-04: both roles enter, completion locks partners until an admin approves a request', async t => {
  const { login, partnerId } = await fixture(t);
  const [partner, admin, owner, outsider] = await Promise.all(['partner', 'admin', 'owner', 'other'].map(login));
  const { id } = await admin('POST', '/settlements', payload, 201);
  const path = '/settlements/' + id;
  const sheet = async () => (await partner('GET', url)).sheets[0];
  const edit = (revision, quantity) => ({ ...payload, revision, items: [{ ...items[0], quantity }], notes: 'Changed' });
  await outsider('PATCH', path, edit(1, 10), 404);
  await partner('POST', path + '/complete', command(1), 403);
  await partner('POST', path + '/request-edit', command(1), 409);
  await partner('PATCH', path, edit(1, 61), 409);
  await partner('PATCH', path, edit(1, 60));
  assert.deepEqual((await partner('GET', url)).rows.map(row => row.settled), [0, 0, 0, 0, 0]);
  await admin('POST', path + '/complete', command(1), 409);
  await admin('POST', path + '/complete', command(2));
  assert.equal((await partner('GET', url)).rows[0].settled, 60);
  assert.ok((await sheet()).completedAt);
  await partner('PATCH', path, edit(3, 8), 403);
  await partner('POST', path + '/reverse', command(3), 403);
  await partner('POST', path + '/request-edit', command(3));
  assert.ok((await sheet()).editRequestedAt);
  await partner('POST', path + '/request-edit', command(4), 409);
  await partner('PATCH', path, edit(4, 8), 403);
  await partner('POST', path + '/reopen', command(4), 403);
  await owner('POST', path + '/decline', command(4));
  assert.equal((await sheet()).editRequestedAt, null);
  await partner('POST', path + '/request-edit', command(5));
  await owner('POST', '/auth/act-as', { userId: partnerId });
  await owner('POST', path + '/reopen', command(6), 403);
  await admin('POST', path + '/reopen', command(6));
  assert.equal((await sheet()).completedAt, null);
  await partner('PATCH', path, edit(7, 8));
  await admin('POST', path + '/complete', command(8));
  await admin('PATCH', path, edit(9, 9), 409);
  assert.ok((await sheet()).completedAt);
  assert.equal((await sheet()).items[0].quantity, 8);
  await admin('POST', path + '/reverse', command(9));
  await partner('POST', path + '/request-edit', command(11), 409);
  await owner('DELETE', '/auth/act-as');
  const events = (await owner('GET', '/audit')).filter(row => row.recordId === id);
  assert.equal(events.length, 10);
  assert.deepEqual(events.find(row => row.action === 'edit' && row.payload.changes.notes)?.payload.changes.notes,
    { from: 'Past settlements', to: 'Changed' });
});

test('FIN-05: later stock changes show excess and block completion without blocking unrelated models', async t => {
  const { login, db } = await fixture(t);
  const owner = await login('owner');
  const { id } = await owner('POST', '/settlements', { ...payload, items: [items[0]] }, 201);
  await db.update(stockLines).set({ status: 'boxed' }).where(eq(stockLines.status, 'shipped'));
  const summary = compare((await owner('GET', url)).rows, { [ids[0]]: '42' });
  assert.equal(summary.excess, 30);
  await owner('POST', '/settlements/' + id + '/complete', command(1), 409);
  await owner('POST', '/settlements', { ...payload, items: [{ ...items[1], shipped: 0, quantity: 12 }] }, 201);
});

test('FIN-03: legacy marks count and two drafts cannot claim the same stock', async t => {
  const { login } = await fixture(t, true);
  const partner = await login('partner'), admin = await login('admin');
  const data = { ...payload, items: [{ ...items[0], settled: 12, quantity: 48 }] };
  const create = () => partner('POST', '/settlements', data, 201);
  const first = await create();
  const second = await create();
  assert.equal((await partner('GET', url)).rows[0].settled, 12);
  await admin('POST', '/settlements/' + first.id + '/complete', command(1));
  await admin('POST', '/settlements/' + second.id + '/complete', command(1), 409);
  assert.equal((await partner('GET', url)).rows[0].settled, 60);
  await admin('POST', '/settlements/' + first.id + '/reverse', command(2));
  assert.equal((await partner('GET', url)).rows[0].settled, 12);
});

test('FIN-05: failed multi-product completion does not leave any partial allocation', async t => {
  const { login, db } = await fixture(t);
  const admin = await login('admin');
  const { id } = await admin('POST', '/settlements', payload, 201);
  await db.update(stockLines).set({ status: 'boxed' }).where(eq(stockLines.productId, ids[2]));
  const before = await admin('GET', '/stock-lines?view=all');
  await admin('POST', '/settlements/' + id + '/complete', command(1), 409);
  assert.deepEqual(await admin('GET', '/stock-lines?view=all'), before);
  assert.equal((await admin('GET', url)).sheets[0].completedAt, null);
});

test('FIN-06: offsets never borrow shipped units, another product or warehouse, including while acting', async t => {
  const { login, partnerId, adminId } = await fixture(t, true);
  const [admin, owner, otherPartner] = await Promise.all(['admin', 'owner', 'other'].map(login));
  const otherUrl = '/settlements?warehouseId=' + other;
  const before = await otherPartner('GET', otherUrl);
  await admin('POST', '/auth/act-as', { userId: partnerId });
  const source = (await admin('GET', '/stock-lines')).find(row => row.code === 'F5' && row.status === 'available');
  assert.equal(source.offsetAvailable, 0);
  await admin('PATCH', '/stock-lines/' + source.id, {
    status: 'disposed', notes: 'damaged', confirmation: { kind: 'dispose', quantity: 12, matched: 0 },
  });
  const { rows, supplements } = await admin('GET', url);
  assert.deepEqual(rows.map(row => row.balance), [12, 0, 0, 0, 0]);
  assert.deepEqual(rows.map(row => row.settled), [0, 0, 0, 0, 0]);
  assert.equal(rows[0].shipped, 48);
  assert.equal((await owner('GET', url)).rows[0].balance, -12);
  assert.deepEqual(await otherPartner('GET', otherUrl), before);
  assert.equal(supplements[0].sheetId, null);
  await admin('GET', '/database?table=settlement_supplements', undefined, 403);
  const audit = (await owner('GET', '/audit')).find(event => event.recordId === supplements[0].id);
  assert.deepEqual([audit.actor, audit.onBehalfOf], [adminId, partnerId]);
  assert.equal((await owner('GET', '/database?table=settlement_supplements')).total, 1);
  assert.equal((await owner('GET', '/database?table=supplement_movements')).total, 0);
});

const split = (index, availableQuantity, shippedQuantity) => ({
  ...items[index], availableQuantity, shippedQuantity, quantity: availableQuantity + shippedQuantity,
  availableRemaining: items[index].available, shippedRemaining: items[index].shipped,
});

test('FIN-02/03: a draft keeps the chosen split through edits, completion and reversal', async t => {
  const { db, login } = await fixture(t);
  const [partner, owner] = await Promise.all(['partner', 'owner'].map(login));
  await db.update(products).set({ category: 'Mask', categoryZh: '面罩' }).where(eq(products.id, ids[0]));
  const { id } = await partner('POST', '/settlements', { ...payload, items: [split(0, 8, 2)] }, 201);
  const path = '/settlements/' + id;
  const before = await partner('GET', url);
  assert.deepEqual([before.rows[0].category, before.rows[0].categoryZh, before.rows[0].settled], ['Mask', '面罩', 0]);
  const first = before.sheets[0].items[0];
  assert.deepEqual([first.availableQuantity, first.shippedQuantity, first.quantity], [8, 2, 10]);
  await partner('PATCH', path, { ...payload, revision: 1 }, 409);
  await partner('PATCH', path, { ...payload, items: [split(0, 9, 1), split(1, 0, 4)], revision: 1 });
  await partner('POST', path + '/complete', command(2), 403);
  await owner('POST', path + '/complete', command(2));
  const after = await partner('GET', url);
  assert.deepEqual(after.rows.slice(0, 2).map(r => [r.availableRemaining, r.shippedRemaining, r.settled]),
    [[3, 47, 10], [16, 20, 4]]);
  const edit = (await owner('GET', '/audit')).find(e => e.recordId === id && e.action === 'edit');
  assert.equal(edit.payload.changes.items.from[0].availableQuantity, 8);
  assert.equal(edit.payload.changes.items.to.find(i => i.productId === ids[0]).availableQuantity, 9);
  await owner('POST', path + '/reverse', command(3));
  assert.deepEqual((await partner('GET', url)).rows, before.rows);
});

test('FIN-05: split limits reject stale or incomplete input and cannot borrow from another status', async t => {
  const { login } = await fixture(t);
  const admin = await login('admin');
  const send = (items, status) => admin('POST', '/settlements', { ...payload, items }, status);
  for (const change of [{ shippedQuantity: undefined }, { availableRemaining: undefined },
    { quantity: 5 }, { availableQuantity: -1, shippedQuantity: 5 }, { availableQuantity: 2.5, shippedQuantity: 1.5 }]) {
    await send([{ ...split(0, 2, 2), ...change }], 400);
  }
  await send([split(0, 1, 0), items[1]], 400);
  await send([split(0, 13, 0)], 409);
  await send([split(0, 0, 49)], 409);
  const a = await send([split(0, 11, 0)], 201);
  const b = await send([split(0, 2, 1), split(1, 3, 2)], 201);
  await admin('POST', '/settlements/' + a.id + '/complete', command(1));
  // The aggregate snapshot matches, but the two capacity values are stale.
  await send([{ ...split(0, 1, 1), settled: 11, availableRemaining: 2, shippedRemaining: 47 }], 409);
  const before = await admin('GET', url);
  await admin('POST', '/settlements/' + b.id + '/complete', command(1), 409);
  assert.deepEqual(await admin('GET', url), before);
});

test('FIN-02: status inputs accept a blank side and retain unavailable quantities on draft edits', () => {
  const row = { productId: ids[0], availableRemaining: 4, shippedRemaining: 6 };
  assert.deepEqual(quantities({ available: '3', shipped: '' }), { quantity: 3, availableQuantity: 3, shippedQuantity: 0 });
  assert.equal(invalidCount('', 0), false);
  for (const raw of ['3.5', '-1', '1e2', '5']) assert.equal(invalidCount(raw, 4), true);
  const item = split(0, 5, 2);
  const restore = item => restoreSelection({ items: [item] }, [row])[ids[0]];
  assert.equal(exceedsCapacity(item, row), true);
  assert.deepEqual(restore(item), { available: '5', shipped: '2' });
  assert.deepEqual(restore({ productId: ids[0], quantity: 12 }), { available: '6', shipped: '6' });
});
