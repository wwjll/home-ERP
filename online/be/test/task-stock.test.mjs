import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.ts';
import { openDatabase } from '../src/database.ts';
import { configureFileStore } from '../src/file-store.ts';
import { hashPassword } from '../src/password.ts';
import { products, stockLines, users, warehouses } from '../src/schema.ts';

const warehouseId = randomUUID();
const otherWarehouse = randomUUID();
const productId = randomUUID();
const secondProduct = randomUUID();
const lines = { whole: randomUUID(), part: randomUUID(), pending: randomUUID(), settled: randomUUID(), elsewhere: randomUUID() };

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'erp-task-stock-'));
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
    { ...stock, id: lines.whole, quantity: 5, createdAt: 1 },
    { ...stock, id: lines.part, quantity: 10, createdAt: 2, dueDate: Date.UTC(2026, 9, 2, 12) },
    { ...stock, id: lines.pending, productId: secondProduct, quantity: 4, createdAt: 3, status: 'pending' },
    { ...stock, id: lines.settled, quantity: 3, createdAt: 4, settled: true },
    { ...stock, id: lines.elsewhere, warehouseId: otherWarehouse, quantity: 99, createdAt: 1 },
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
      const res = await app.request('/api' + path, { method, headers: { cookie, 'content-type': 'application/json' }, body: data && JSON.stringify(data) });
      const result = await res.json();
      assert.equal(res.status, expected, method + ' ' + path + ': ' + JSON.stringify(result));
      return result;
    };
  }
  const [partner, other, admin, owner] = await Promise.all(Object.keys(people).map(login));
  const stockLine = async (id) => (await admin('GET', '/stock-lines?view=all')).find(line => line.id === id);
  const task = (stock) => admin('POST', '/records', { kind: 'task', warehouseId, title: 'Refurbish', notes: '', rewardCents: 1000, currency: 'CNY', stock }, 201);
  return { partner, other, admin, owner, stockLine, task };
}

test('INV-01: task splits inherit the delivery due date and the database viewer exposes the stored value', async t => {
  const { admin, owner, stockLine, task } = await fixture(t);
  const time = Date.UTC(2026, 9, 2, 12);
  const { id } = await task([{ stockLineId: lines.part, quantity: 4 }]);
  const [split] = (await admin('GET', '/records/' + id)).stock;
  assert.equal(split.dueDate, time);
  assert.equal((await stockLine(lines.part)).dueDate, time);
  assert.equal((await stockLine(lines.whole)).dueDate, null);
  const result = await owner('GET', '/database?table=stock_lines');
  assert.ok(result.columns.includes('due_date'));
  assert.equal(result.rows.find(row => row.id === split.id).due_date, time);
  assert.equal(result.rows.find(row => row.id === lines.whole).due_date, null);
  await admin('GET', '/database?table=stock_lines', undefined, 403);
});

test('linking stock to a task splits partial lines and leaves status and totals alone', async t => {
  const { admin, partner, stockLine, task } = await fixture(t);
  const before = await partner('GET', '/inventory');
  const { id } = await task([{ stockLineId: lines.whole, quantity: 5 }, { stockLineId: lines.part, quantity: 4 }]);
  const detail = await admin('GET', '/records/' + id);
  assert.equal(detail.stockEditable, true);
  assert.deepEqual(detail.stock.map(line => [line.code, line.quantity, line.status, line.settled]).sort(),
    [['F5', 4, 'available', false], ['F5', 5, 'available', false]]);
  assert.ok(detail.stock.some(line => line.id === lines.whole));
  assert.ok(!detail.stock.some(line => line.id === lines.part));
  assert.equal((await stockLine(lines.part)).quantity, 6);
  assert.deepEqual(await partner('GET', '/inventory'), before);
  const options = (await admin('GET', '/task-stock')).map(line => line.id);
  assert.ok(options.includes(lines.part) && options.includes(lines.pending) && options.includes(lines.elsewhere));
  assert.ok(!options.includes(lines.whole) && !options.includes(lines.settled));
  assert.ok(!(await partner('GET', '/task-stock')).some(line => line.warehouseId === otherWarehouse));
});

test('the admin and the assigned partner link and unlink stock on an open task only', async t => {
  const { admin, partner, other, owner, stockLine, task } = await fixture(t);
  const { id } = await task([{ stockLineId: lines.whole, quantity: 5 }]);
  await partner('POST', `/records/${id}/stock`, { stockLineId: lines.pending, quantity: 4 }, 201);
  await other('POST', `/records/${id}/stock`, { stockLineId: lines.part, quantity: 1 }, 404);
  await admin('POST', `/records/${id}/stock`, { stockLineId: lines.elsewhere, quantity: 1 }, 404);
  await admin('POST', `/records/${id}/stock`, { stockLineId: lines.settled, quantity: 1 }, 409);
  await admin('POST', `/records/${id}/stock`, { stockLineId: lines.part, quantity: 11 }, 400);
  await admin('POST', '/records', { kind: 'task', warehouseId, title: 'Second', notes: '', rewardCents: 0, currency: 'CNY',
    stock: [{ stockLineId: lines.whole, quantity: 5 }] }, 409);
  const second = await task([]);
  await admin('POST', `/records/${second.id}/stock`, { stockLineId: lines.pending, quantity: 4 }, 409);
  await partner('DELETE', `/records/${id}/stock/${lines.whole}`);
  await partner('DELETE', `/records/${id}/stock/${lines.whole}`, undefined, 404);
  assert.deepEqual((await admin('GET', '/records/' + id)).stock.map(line => line.id), [lines.pending]);

  await partner('POST', `/records/${id}/actions`, { action: 'start' });
  await partner('POST', `/records/${id}/actions`, { action: 'submit', result: 'Done' });
  await partner('POST', `/records/${id}/stock`, { stockLineId: lines.part, quantity: 10 }, 201);
  await admin('POST', `/records/${id}/actions`, { action: 'approve' });
  const pending = await stockLine(lines.pending);
  assert.deepEqual([pending.status, pending.settled], ['pending', true]);
  assert.equal((await stockLine(lines.part)).settled, true);
  assert.equal((await stockLine(lines.whole)).settled, false);
  assert.equal((await admin('GET', '/records/' + id)).stockEditable, false);
  await admin('POST', `/records/${id}/stock`, { stockLineId: lines.whole, quantity: 5 }, 409);
  await admin('DELETE', `/records/${id}/stock/${lines.pending}`, undefined, 409);

  const history = (await owner('GET', '/records/' + id)).history;
  const links = history.filter(event => ['linkStock', 'unlinkStock'].includes(event.action))
    .map(event => [event.action, event.payload.code, event.payload.quantity]).sort();
  assert.deepEqual(links, [['linkStock', 'F5', 10], ['linkStock', 'F5', 5], ['linkStock', 'N5', 4], ['unlinkStock', 'F5', 5]]);
});

test('cancelling a task frees its stock without settling it', async t => {
  const { admin, stockLine, task } = await fixture(t);
  const { id } = await task([{ stockLineId: lines.whole, quantity: 2 }]);
  const linked = (await admin('GET', '/records/' + id)).stock[0].id;
  await admin('POST', `/records/${id}/actions`, { action: 'cancel', reason: 'Not needed' });
  assert.equal((await stockLine(linked)).settled, false);
  assert.ok((await admin('GET', '/task-stock')).some(line => line.id === linked));
});
