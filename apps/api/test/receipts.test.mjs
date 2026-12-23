import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { and, eq } from 'drizzle-orm';
import { createApp } from '../src/app.ts';
import { openDatabase } from '../src/database.ts';
import { configureFileStore } from '../src/file-store.ts';
import { hashPassword } from '../src/password.ts';
import { audit, products, receiptItems, receipts, stockLines, users, warehouses } from '../src/schema.ts';

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'erp-receipts-'));
  const { db, client } = await openDatabase(folder);
  t.after(async () => {
    client.close();
    await rm(folder, { recursive: true, force: true });
  });
  const password = randomUUID();
  const passwordHash = await hashPassword(password);
  const partnerId = randomUUID();
  const adminId = randomUUID();
  const warehouseId = randomUUID();
  const productIds = [randomUUID(), randomUUID()];
  await db.insert(users).values([
    { id: partnerId, alias: 'Partner', username: 'partner', role: 'partner', passwordHash },
    { id: adminId, alias: 'Admin', username: 'admin', role: 'admin', passwordHash },
  ]);
  await db.insert(warehouses).values({ id: warehouseId, partnerId, name: 'Home', location: 'Ontario' });
  await db.insert(products).values(productIds.map((id, index) => ({ id, code: `P${index + 1}` })));
  const { app } = createApp(db, configureFileStore(folder));
  async function login(username) {
    const response = await app.request('/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username, password }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    return async (method, path, data, expected = 200) => {
      const res = await app.request('/api' + path, {
        method, headers: { cookie, 'content-type': 'application/json' }, body: data && JSON.stringify(data),
      });
      const result = await res.json();
      assert.equal(res.status, expected, `${method} ${path}: ${JSON.stringify(result)}`);
      return result;
    };
  }
  return { db, partner: await login('partner'), admin: await login('admin'), warehouseId, productIds };
}

test('one receipt accepts multiple products and creates one pending line per item', async t => {
  const { db, partner, warehouseId, productIds } = await fixture(t);
  const result = await partner('POST', '/receipts', {
    warehouseId, kind: 'purchase', notes: 'Mixed delivery', items: [
      { productId: productIds[0], quantity: 20 }, { productId: productIds[1], quantity: 15 },
    ],
  }, 201);
  assert.equal(result.stockLineIds.length, 2);
  assert.equal((await db.select().from(receipts)).length, 1);
  assert.deepEqual((await db.select().from(receiptItems)).map((row) => row.quantity).sort((a, b) => a - b), [15, 20]);
  assert.deepEqual((await db.select().from(stockLines)).map((row) => [row.productId, row.quantity, row.status]).sort(), [
    [productIds[0], 20, 'pending'], [productIds[1], 15, 'pending'],
  ].sort());
  assert.equal((await db.select().from(audit)).length, 1);
});

test('duplicate or missing products reject the whole receipt', async t => {
  const { db, partner, warehouseId, productIds } = await fixture(t);
  await partner('POST', '/receipts', {
    warehouseId, kind: 'purchase', items: [
      { productId: productIds[0], quantity: 1 }, { productId: productIds[0], quantity: 2 },
    ],
  }, 400);
  await partner('POST', '/receipts', {
    warehouseId, kind: 'purchase', items: [
      { productId: productIds[0], quantity: 1 }, { productId: randomUUID(), quantity: 2 },
    ],
  }, 404);
  assert.equal((await db.select().from(receipts)).length, 0);
  assert.equal((await db.select().from(receiptItems)).length, 0);
  assert.equal((await db.select().from(stockLines)).length, 0);
  assert.equal((await db.select().from(audit)).length, 0);
});

test('admins still need to act as a partner before receiving', async t => {
  const { admin, warehouseId, productIds } = await fixture(t);
  await admin('POST', '/receipts', { warehouseId, kind: 'purchase', items: [{ productId: productIds[0], quantity: 1 }] }, 403);
});
