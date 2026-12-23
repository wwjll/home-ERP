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
import { audit, products, stockLines, users, warehouses } from '../src/schema.ts';

const warehouseId = randomUUID();
const otherWarehouse = randomUUID();
const productId = randomUUID();
const lines = { available: randomUUID(), pending: randomUUID(), boxed: randomUUID(), elsewhere: randomUUID() };

async function fixture(t) {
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
    { ...stock, id: lines.available, quantity: 10, status: 'available', settled: true },
    { ...stock, id: lines.pending, quantity: 3, status: 'pending' },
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
  return { partner, other, admin, linesOf, auditOf };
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
    ['available', 1, 'Scuffed', true, 5],
    ['available', 7, 'Batch 1', true, 5],
    ['disposed', 2, 'Cracked screen', true, 5],
  ]);
  const split = await auditOf(created[0]);
  assert.equal(split[0].action, 'split');
  assert.equal(split[0].payload.splitFrom, lines.available);
  const row = (await partner('GET', '/inventory'))[0];
  assert.equal(row.available, 8);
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
  const { partner, admin, linesOf } = await fixture(t);
  await partner('PATCH', '/stock-lines/' + lines.available, { status: 'available' }, 409);
  await partner('PATCH', '/stock-lines/' + lines.pending, { status: 'disposed' });
  let row = (await partner('GET', '/inventory'))[0];
  assert.deepEqual([row.onHand, row.pending, row.disposed], [12, 0, 3]);
  assert.deepEqual((await partner('GET', '/stock-lines?view=disposed')).map(line => line.id), [lines.pending]);
  assert.ok(!(await partner('GET', '/stock-lines')).some(line => line.id === lines.pending));
  const restoreSome = { units: [unit({ disposed: true }), unit(), unit()] };
  await admin('POST', '/stock-lines/' + lines.pending + '/units', restoreSome, 403);
  await admin('PATCH', '/stock-lines/' + lines.pending, { status: 'available' }, 403);
  const { created } = await partner('POST', '/stock-lines/' + lines.pending + '/units', restoreSome);
  const restored = (await linesOf()).find(line => line.id === created[0]);
  assert.deepEqual([restored.status, restored.quantity], ['available', 2]);
  await partner('PATCH', '/stock-lines/' + lines.pending, { status: 'available' });
  row = (await partner('GET', '/inventory'))[0];
  assert.deepEqual([row.onHand, row.available, row.disposed], [15, 13, 0]);
});
