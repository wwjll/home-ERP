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
import { audit, products, stockDisposed, stockLines, users, warehouses } from '../src/schema.ts';

const warehouseId = randomUUID();
const otherWarehouse = randomUUID();
const productId = randomUUID();
const lines = { available: randomUUID(), pending: randomUUID(), boxed: randomUUID(), elsewhere: randomUUID() };

async function fixture(t, settled = false, pendingSettled = false) {
  const folder = await mkdtemp(join(tmpdir(), 'erp-stock-units-'));
  const { db, client } = await openDatabase(folder);
  t.after(async () => {
    client.close();
    await rm(folder, { recursive: true, force: true });
  });
  const password = randomUUID();
  const passwordHash = await hashPassword(password);
  const people = { partner: randomUUID(), other: randomUUID(), admin: randomUUID() };
  await db.insert(users).values(Object.entries(people).map(([role, id]) => ({
    id, alias: role, username: role, role: role === 'admin' ? 'admin' : 'partner', passwordHash,
  })));
  await db.insert(warehouses).values([
    { id: warehouseId, partnerId: people.partner, name: 'A', location: 'Ontario' },
    { id: otherWarehouse, partnerId: people.other, name: 'B', location: 'BC' },
  ]);
  await db.insert(products).values({ id: productId, code: 'F5' });
  const stock = { warehouseId, productId, notes: 'Batch 1', createdAt: 5 };
  await db.insert(stockLines).values([
    { ...stock, id: lines.available, quantity: 10, status: 'available', settled },
    { ...stock, id: lines.pending, quantity: 3, status: 'pending', settled: pendingSettled, shipDate: 2000 },
    { ...stock, id: lines.boxed, quantity: 2, status: 'boxed' },
    { ...stock, id: lines.elsewhere, warehouseId: otherWarehouse, quantity: 4, status: 'available' },
  ]);
  const { app } = createApp(db, configureFileStore(folder));
  async function login(username) {
    const response = await app.request('/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    return async (method, path, data, expected = 200) => {
      const res = await app.request('/api' + path, { method, headers: { cookie, 'content-type': 'application/json' }, body: data && JSON.stringify(data) });
      const result = await res.json();
      assert.equal(res.status, expected, method + ' ' + path + ': ' + JSON.stringify(result));
      return result;
    };
  }
  const [partner, other, admin] = await Promise.all(Object.keys(people).map(login));
  const linesOf = async () => (await admin('GET', '/stock-lines?view=all')).filter(line => line.warehouseId === warehouseId);
  const auditOf = (id) => db.select().from(audit).where(eq(audit.recordId, id)).all();
  const disposedRows = () => db.select().from(stockDisposed).all();
  return { partner, other, admin, linesOf, auditOf, disposedRows };
}

const unit = (changes = {}) => ({ disposed: false, notes: 'Batch 1', ...changes });

test('a whole pending or available line can be disposed; boxed lines cannot', async t => {
  const { partner, admin, linesOf, auditOf } = await fixture(t);
  await admin('PATCH', '/stock-lines/' + lines.pending, { status: 'disposed' }, 403);
  await admin('PATCH', '/stock-lines/' + lines.pending, { settled: false }, 403);
  await partner('PATCH', '/stock-lines/' + lines.pending, { status: 'disposed', notes: 'Water damage' });
  await partner('PATCH', '/stock-lines/' + lines.boxed, { status: 'disposed' }, 409);
  const byId = Object.fromEntries((await linesOf()).map(line => [line.id, line]));
  assert.equal(byId[lines.pending].status, 'disposed');
  assert.equal(byId[lines.pending].notes, 'Water damage');
  assert.equal(byId[lines.boxed].status, 'boxed');
  const [entry] = await auditOf(lines.pending);
  assert.deepEqual(entry.payload.changes.status, { from: 'pending', to: 'disposed' });
  const row = (await partner('GET', '/inventory'))[0];
  assert.deepEqual([row.onHand, row.pending, row.available, row.boxed], [12, 0, 10, 2]);
});

test('editing unit by unit splits the differing units into one line per combination', async t => {
  const { partner, other, linesOf, auditOf } = await fixture(t);
  const units = Array.from({ length: 10 }, () => unit());
  units[2] = unit({ disposed: true, notes: 'Cracked screen' });
  units[5] = unit({ disposed: true, notes: 'Cracked screen' });
  units[7] = unit({ notes: 'Scuffed' });
  await other('POST', '/stock-lines/' + lines.available + '/units', { units }, 404);
  await partner('POST', '/stock-lines/' + lines.available + '/units', { units: units.slice(1) }, 409);
  const { created } = await partner('POST', '/stock-lines/' + lines.available + '/units', { units });
  assert.equal(created.length, 2);
  const shown = (await linesOf()).filter(line => line.productId === productId && [lines.available, ...created].includes(line.id))
    .map(line => [line.status, line.quantity, line.notes, line.settled, line.createdAt]).sort();
  assert.deepEqual(shown, [
    ['available', 1, 'Scuffed', false, 5],
    ['available', 7, 'Batch 1', false, 5],
    ['disposed', 2, 'Cracked screen', false, 5],
  ]);
  const split = await auditOf(created[0]);
  assert.equal(split[0].action, 'split');
  assert.equal(split[0].payload.splitFrom, lines.available);
  const row = (await partner('GET', '/inventory'))[0];
  assert.equal(row.available, 8);
});

test('INV-04: inventory cannot change settlement flags, even with another valid edit', async t => {
  const { partner, linesOf, auditOf } = await fixture(t);
  const before = await linesOf();
  const path = '/stock-lines/' + lines.available;
  for (const settled of [true, false, 'yes']) {
    await partner('PATCH', path, { notes: 'try', settled }, 400);
    await partner('POST', path + '/units', { units: Array.from({ length: 10 }, () => unit({ settled })) }, 400);
  }
  await partner('POST', '/processing', { stockLineId: lines.pending, steps: ['inspect'], quantity: 1, settled: true }, 400);
  assert.deepEqual(await linesOf(), before);
  assert.deepEqual(await auditOf(lines.available), []);
});

test('INV-04: marked disposal needs a valid preview, and a partial restore reduces its own balance', async t => {
  const { partner, linesOf, disposedRows } = await fixture(t, true);
  const path = '/stock-lines/' + lines.available;
  const units = Array.from({ length: 10 }, (_, index) => unit({ disposed: index < 2, notes: index < 2 ? 'Cracked' : 'Batch 1' }));
  const before = await linesOf();
  await partner('PATCH', path, { status: 'disposed', notes: 'Damaged' }, 409);
  await partner('POST', path + '/units', { units }, 409);
  await partner('POST', path + '/units', { units, confirmation: { kind: 'dispose', quantity: 2, matched: 1 } }, 409);
  assert.deepEqual(await linesOf(), before);
  await partner('POST', path + '/units', { units, confirmation: { kind: 'dispose', quantity: 2, matched: 0 } });
  const [disposed] = await disposedRows();
  assert.deepEqual([disposed.settled, disposed.quantity, disposed.shipDate], [false, 2, null]);
  const restorePath = '/stock-lines/' + disposed.stockLineId;
  await partner('PATCH', restorePath, { status: 'available' }, 409);
  await partner('POST', restorePath + '/units', {
    units: [unit({ disposed: true, notes: 'Cracked' }), unit()], confirmation: { kind: 'restore', quantity: 1, matched: 1 },
  });
  assert.equal((await partner('GET', '/settlements?warehouseId=' + warehouseId)).rows[0].balance, 1);
  await partner('PATCH', restorePath, { status: 'available', confirmation: { kind: 'restore', quantity: 1, matched: 1 } });
  assert.equal((await disposedRows()).length, 0);
  assert.deepEqual((await linesOf()).filter(line => line.status === 'available').map(x => [x.quantity, x.settled]).sort(),
    [[1, true], [1, true], [8, true]]);
});

test('unit by unit: all units changed alike updates the line in place; boxed lines are refused', async t => {
  const { partner, admin, linesOf } = await fixture(t);
  const disposeAll = { units: Array.from({ length: 3 }, () => unit({ disposed: true })) };
  await admin('POST', '/stock-lines/' + lines.pending + '/units', disposeAll, 403);
  const { created } = await partner('POST', '/stock-lines/' + lines.pending + '/units', disposeAll);
  assert.deepEqual(created, []);
  const line = (await linesOf()).find(item => item.id === lines.pending);
  assert.deepEqual([line.status, line.quantity], ['disposed', 3]);
  await partner('POST', '/stock-lines/' + lines.boxed + '/units', { units: [unit(), unit()] }, 409);
  await partner('POST', '/stock-lines/' + lines.pending + '/units', { units: [unit(), unit()] }, 409);
});

test('disposed stock shows under its own view and can be restored to available', async t => {
  const { partner, admin, linesOf, disposedRows } = await fixture(t);
  await partner('PATCH', '/stock-lines/' + lines.available, { status: 'available' }, 409);
  await partner('PATCH', '/stock-lines/' + lines.pending, { status: 'disposed', notes: 'Broken', expectedQuantity: 2 }, 409);
  await partner('PATCH', '/stock-lines/' + lines.pending, { status: 'disposed' }, 400);
  await partner('PATCH', '/stock-lines/' + lines.pending, { status: 'disposed', notes: 'Broken' });
  let row = (await partner('GET', '/inventory'))[0];
  assert.deepEqual([row.onHand, row.pending, row.disposed], [12, 0, 3]);
  assert.deepEqual((await partner('GET', '/stock-lines?view=disposed')).map(line => line.id), [lines.pending]);
  assert.deepEqual((await disposedRows()).map(x => [x.stockLineId, x.quantity]), [[lines.pending, 3]]);
  assert.ok(!(await partner('GET', '/stock-lines')).some(line => line.id === lines.pending));
  const restoreSome = { units: [unit({ disposed: true }), unit(), unit()] };
  await admin('POST', '/stock-lines/' + lines.pending + '/units', restoreSome, 403);
  await admin('PATCH', '/stock-lines/' + lines.pending, { status: 'available' }, 403);
  const { created } = await partner('POST', '/stock-lines/' + lines.pending + '/units', restoreSome);
  const restored = (await linesOf()).find(line => line.id === created[0]);
  assert.deepEqual([restored.status, restored.quantity], ['available', 2]);
  assert.deepEqual((await disposedRows()).map(x => [x.stockLineId, x.quantity]), [[lines.pending, 1]]);
  await partner('PATCH', '/stock-lines/' + lines.pending, { status: 'available' });
  assert.deepEqual(await disposedRows(), []);
  row = (await partner('GET', '/inventory'))[0];
  assert.deepEqual([row.onHand, row.available, row.disposed], [15, 13, 0]);
});

test('INV-04: processing legacy settled pending stock requires confirmation and a note', async t => {
  const { partner, linesOf, disposedRows } = await fixture(t, true, true);
  const data = { stockLineId: lines.pending, quantity: 1, disposed: 1, steps: ['inspect'], notes: 'Broken' };
  const before = await linesOf();
  await partner('POST', '/processing', data, 409);
  assert.deepEqual(await linesOf(), before);
  const confirmation = { kind: 'dispose', quantity: 1, matched: 0 };
  await partner('POST', '/processing', { ...data, notes: '', confirmation }, 400);
  const { stockLineId } = await partner('POST', '/processing', { ...data, confirmation }, 201);
  assert.ok((await linesOf()).find(line => line.id === stockLineId).settled);
  assert.equal((await disposedRows())[0].settled, false);
  assert.equal((await partner('GET', '/settlements?warehouseId=' + warehouseId)).rows[0].balance, 1);
});

test('INV-11: processing a partial disposal creates one entry and edits keep its identity', async t => {
  const { partner, disposedRows } = await fixture(t);
  await partner('POST', '/processing', { stockLineId: lines.pending, quantity: 1, disposed: 1, steps: ['inspect'] }, 201);
  const [part] = await disposedRows();
  assert.notEqual(part.stockLineId, lines.pending);
  assert.equal(part.quantity, 1);
  await partner('PATCH', '/stock-lines/' + part.stockLineId, { settled: true }, 400);
  await partner('PATCH', '/stock-lines/' + part.stockLineId, { settled: true, status: 'available' }, 400);
  await partner('PATCH', '/stock-lines/' + part.stockLineId, { notes: 'Broken' });
  assert.deepEqual(await disposedRows(), [{ ...part, notes: 'Broken' }]);
  await partner('GET', '/database?table=stock_disposed', undefined, 403);
});

async function reconciliation(t, quantity) {
  const { partner, admin, linesOf, disposedRows } = await fixture(t);
  const url = '/settlements?warehouseId=' + warehouseId;
  const read = (user = partner) => user('GET', url);
  const counts = async (available, settled, balance) => {
    const [row] = (await read()).rows;
    assert.deepEqual([row.available, row.settled, row.balance], [available, settled, balance]);
    assert.equal((await read(admin)).rows[0].balance, balance ? -balance : 0);
    assert.ok((await disposedRows()).every(line => !line.settled));
  };
  const { id } = await partner('POST', '/settlements', { warehouseId, confirmed: true, items: [
    { productId, available: 10, shipped: 0, settled: 0, quantity },
  ] }, 201);
  const act = (action, revision) => admin('POST', '/settlements/' + id + '/' + action, { confirmed: true, revision });
  await counts(10, 0, 0);
  await act('complete', 1);
  await counts(10, quantity, 0);
  const dispose = async (n, matched, note, target) => {
    const source = target ?? (await linesOf()).find(line => line.status === 'available' && line.settled && line.quantity >= n);
    const confirmation = { kind: 'dispose', quantity: n, matched };
    await partner('POST', '/stock-lines/' + source.id + '/units', { confirmation,
      units: Array.from({ length: source.quantity }, (_, i) => unit({ disposed: i < n, notes: i < n ? note : source.notes })),
    });
    return (await disposedRows()).find(row => row.notes === note).stockLineId;
  };
  const restore = (stockId, n, matched, status) => partner('PATCH', '/stock-lines/' + stockId,
    { status: 'available', confirmation: { kind: 'restore', quantity: n, matched } }, status);
  return { id, partner, read, act, dispose, restore, counts, linesOf };
}

test('FIN-06: immediate offset, disposal of a replacement, then restore and reverse without duplicate marks', async t => {
  const { id, partner, read, act, dispose, restore, counts, linesOf } = await reconciliation(t, 6);
  const first = await dispose(2, 2, 'first');
  await counts(8, 6, 0);
  const [entry] = (await read()).supplements;
  assert.deepEqual([entry.sheetId, entry.quantity, entry.events[0].kind, entry.remaining], [id, 2, 'offset', 0]);
  const replacement = (await linesOf()).find(line => line.id === entry.events[0].stockLineId);
  assert.ok(replacement.settled);
  await restore(first, 2, 0);
  await counts(10, 6, 0);
  await restore(first, 2, 0, 409);
  await dispose(2, 2, 'second', replacement);
  assert.ok((await read()).supplements.every(row => row.sheetId === id));
  await act('reverse', 2);
  await counts(8, 0, 0);
  assert.deepEqual(await partner('GET', '/receipts'), []);
});

test('FIN-06/07: partial receipt offset then mixed restoration preserves the receipt, quantities and marks', async t => {
  const { partner, read, dispose, restore, counts, linesOf } = await reconciliation(t, 10);
  const source = await dispose(2, 0, 'broken');
  await counts(8, 8, 2);
  const { stockLineId, id } = await partner('POST', '/receipts', {
    warehouseId, kind: 'return', items: [{ productId, quantity: 1 }],
  }, 201);
  await counts(8, 8, 2);
  await partner('POST', '/processing', { stockLineId, quantity: 1, steps: ['inspect'] }, 201);
  await counts(9, 9, 1);
  await restore(source, 2, 2, 409);
  await restore(source, 2, 1);
  await counts(11, 10, 0);
  assert.deepEqual((await read()).supplements[0].events.map(e => [e.kind, e.quantity]),
    [['offset', 1], ['restoreSettled', 1], ['restoreUnsettled', 1]]);
  assert.deepEqual((await partner('GET', '/receipts')).map(row => [row.id, row.quantity]), [[id, 1]]);
  assert.ok((await linesOf()).find(line => line.receiptId === id).settled);
});

test('FIN-07: processing covers oldest first, restores cannot consume another balance, reopening retires shortfalls', async t => {
  const { partner, read, dispose, restore, counts, act } = await reconciliation(t, 10);
  const first = await dispose(1, 0, 'first');
  const second = await dispose(3, 0, 'second');
  await counts(6, 6, 4);
  await partner('POST', '/processing', { stockLineId: lines.pending, quantity: 3, steps: ['inspect'] }, 201);
  await counts(9, 9, 1);
  assert.deepEqual((await read()).supplements.map(s => [s.notes, s.remaining]), [['second', 1], ['first', 0]]);
  await restore(first, 1, 0);
  await counts(10, 9, 1);
  await act('reopen', 2);
  await counts(10, 0, 0);
  assert.equal((await read()).supplements[0].events.at(-1).kind, 'cancel');
  await restore(second, 3, 0);
  await counts(13, 0, 0);
  await act('complete', 3);
  await counts(13, 10, 0);
});

test('FIN-06: partial immediate offset then processing splits surplus, preserving date and origin', async t => {
  const { partner, dispose, restore, counts, linesOf } = await reconciliation(t, 9);
  const source = await dispose(2, 1, 'cracked');
  await counts(8, 8, 1);
  await partner('POST', '/processing', { stockLineId: lines.pending, quantity: 3, steps: ['inspect'] }, 201);
  await counts(11, 9, 0);
  const parts = (await linesOf()).filter(line => line.shipDate === 2000);
  assert.deepEqual(parts.map(line => [line.quantity, line.settled]).sort(), [[1, true], [2, false]]);
  await restore(source, 2, 0);
  await counts(13, 9, 0);
});
