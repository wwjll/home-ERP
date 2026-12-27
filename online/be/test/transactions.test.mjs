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
import { cents, decimal } from '../../fe/src/modules/transactions/money.ts';

const partnerId = randomUUID(), adminId = randomUUID(), warehouseId = randomUUID(), second = randomUUID();
const productId = randomUUID(), mask = randomUUID();
const ledger = '/transactions?partnerId=' + partnerId;
const overview = '/settlements?warehouseId=';
const opening = { partnerId, currency: 'CAD', openingCents: 12050, notes: 'Agreed', confirmed: true };
const payment = '/transactions/payments';
const command = revision => ({ revision, confirmed: true });
const confirm = side => ({ side, confirmed: true });
const transfer = (change = {}) => {
  const data = new FormData();
  const fields = { partnerId, currency: 'CAD', paymentDate: '2026-12-04', amountCents: '20100', ...change };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};
const item = { productId, quantity: 3, available: 5, shipped: 0, settled: 0 };
const draft = { warehouseId, items: [item], confirmed: true, notes: 'Original' };

async function setup(t) {
  const directory = await mkdtemp(join(tmpdir(), 'erp-cash-'));
  const { db, client } = await openDatabase(directory);
  t.after(async () => {
    client.close();
    await rm(directory, { recursive: true, force: true });
  });
  const password = randomUUID(), passwordHash = await hashPassword(password);
  await db.insert(users).values([
    { id: partnerId, role: 'partner', username: 'partner', alias: 'A', passwordHash },
    { id: randomUUID(), role: 'partner', username: 'other', alias: 'B', passwordHash },
    { id: adminId, role: 'admin', username: 'admin', alias: 'C', passwordHash },
    { id: randomUUID(), role: 'superAdmin', username: 'owner', alias: 'D', passwordHash },
  ]);
  await db.insert(warehouses).values([warehouseId, second].map((id, i) => ({ id, partnerId, name: 'Home ' + i, location: 'ON' })));
  await db.insert(products).values([{ id: productId, code: 'NT1' }, { id: mask, code: 'F5' }]);
  await db.insert(stockLines).values([warehouseId, second].flatMap(home => [productId, mask].map(productId => ({
    id: randomUUID(), productId, warehouseId: home, status: 'available', quantity: 5, createdAt: 1,
  }))));
  const { app } = createApp(db, configureFileStore(directory));
  async function login(username) {
    const res = await app.request('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, password }) });
    assert.equal(res.status, 200);
    const cookie = res.headers.get('set-cookie').split(';')[0];
    return async (method, path, data, expected = 200) => {
      const multipart = data instanceof FormData;
      const response = await app.request('/api' + path, { method, headers: multipart ? { cookie } :
        { cookie, 'content-type': 'application/json' }, body: multipart ? data : JSON.stringify(data) });
      if (expected === 'raw') return response;
      const json = await response.json();
      assert.equal(response.status, expected, path + ' ' + JSON.stringify(json));
      return json;
    };
  }
  const [partner, admin, owner, other] = await Promise.all(['partner', 'admin', 'owner', 'other'].map(login));
  return { partner, admin, owner, other, client };
}

test('FIN-08: open once per partner, include all warehouses, keep historical quantities separate', async t => {
  const { partner, admin, owner, other } = await setup(t);
  assert.equal((await partner('GET', '/transactions')).partners.length, 1);
  await other('GET', ledger, undefined, 404);
  await partner('POST', '/transactions/open', opening, 403);
  await partner('POST', payment, transfer(), 409);
  await partner('POST', '/settlements', { ...draft, pricingMode: 'total', amountCents: 100, currency: 'CAD' }, 409);
  const { id } = await partner('POST', '/settlements', draft, 201);
  await admin('POST', '/settlements/' + id + '/complete', command(1));
  assert.equal((await partner('GET', ledger)).entries.length, 0);
  await admin('POST', '/transactions/open', { ...opening, currency: 'EUR' }, 400);
  await admin('POST', '/transactions/open', { ...opening, openingCents: -142 }, 201);
  await owner('POST', '/transactions/open', opening, 409);
  const result = await partner('GET', ledger);
  assert.equal(result.entries.length, 1);
  assert.equal(result.account.balanceCents, -142);
  assert.equal(result.entries[0].details.priorSettledCents, 0);
  assert.equal(result.account.settledCents, 0);
  assert.equal((await owner('GET', ledger)).account.balanceCents, 142);
  assert.deepEqual((await partner('GET', overview + second)).account, result.account);
  assert.equal((await partner('GET', overview + warehouseId)).sheets[0].pricingMode, 'historical');
  assert.equal((await other('GET', '/transactions')).account.currency, null);
  await admin('POST', payment, transfer({ currency: 'USD' }), 409);
});

test('FIN-08: deduct the amount already settled once and retain both partner inputs', async t => {
  const { admin, partner, other } = await setup(t);
  const open = '/transactions/open';
  for (const priorSettledCents of [-1, 0.5, 1_000_000_000_000]) {
    await admin('POST', open, { ...opening, priorSettledCents }, 400);
  }
  await admin('POST', open, { ...opening, openingCents: -999_999_999_999, priorSettledCents: 1 }, 400);
  await admin('POST', open, { ...opening, priorSettledCents: 2051 }, 201);
  const { entries, account } = await partner('GET', ledger);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].details.openingCents, 12050);
  assert.equal(entries[0].details.priorSettledCents, 2051);
  assert.equal(entries[0].deltaCents, 9999);
  assert.equal(account.balanceCents, 9999);
  assert.equal(account.paidCents, 0);
  assert.equal(account.settledCents, 0);
  assert.equal((await admin('GET', overview + second)).account.balanceCents, -9999);
  const noHome = (await other('GET', '/transactions')).account.partnerId;
  await admin('POST', open, { ...opening, partnerId: noHome, priorSettledCents: 13050 }, 201);
  assert.equal((await other('GET', '/transactions')).account.balanceCents, -1000);
});

test('FIN-08: opening links are optional catalog snapshots for the partner, without stock movement', async t => {
  const { admin, partner, other, client } = await setup(t);
  const path = '/transactions/open';
  const before = await partner('GET', overview + warehouseId);
  assert.equal(before.account.balanceCents, 0);
  assert.equal((await partner('GET', ledger)).entries.length, 0);
  const input = { partnerId, currency: 'CAD', confirmed: true };
  await admin('POST', path, { ...input, productIds: [productId, productId] }, 400);
  await admin('POST', path, { ...input, productIds: [mask, randomUUID()] }, 400);
  await admin('POST', path, { ...input, warehouseId }, 400);
  await partner('POST', path, { ...input, productIds: [mask] }, 403);
  assert.equal((await partner('GET', ledger)).entries.length, 0);
  await admin('POST', path, { ...input, productIds: [productId, mask] }, 201);
  assert.equal((await partner('GET', overview + second)).account.balanceCents, 0);
  assert.deepEqual((await partner('GET', overview + warehouseId)).rows, before.rows);
  await client.execute("UPDATE products SET code='NEW', category='Changed' WHERE code='NT1'");
  const { entries } = await partner('GET', ledger);
  assert.equal(entries.length, 1);
  assert.deepEqual(entries[0].details.linkedProducts, [
    { id: mask, code: 'F5', category: '', categoryZh: '' },
    { id: productId, code: 'NT1', category: '', categoryZh: '' },
  ]);
  await admin('POST', path, input, 409);
  const noHome = (await other('GET', '/transactions')).account.partnerId;
  await admin('POST', path, { ...input, partnerId: noHome }, 201);
  assert.deepEqual((await other('GET', '/transactions')).entries[0].details.linkedProducts, []);
});

test('FIN-09/11: registration, private proof, separate approvals, impersonation and concurrent retries', async t => {
  const { partner, admin, owner, other } = await setup(t);
  await admin('POST', '/transactions/open', opening, 201);
  await other('POST', payment, transfer(), 404);
  for (const amountCents of ['0', '-5', '2.50', '3e4']) await partner('POST', payment, transfer({ amountCents }), 400);
  await partner('POST', payment, transfer({ paymentDate: '2026-02-29' }), 400);
  await partner('POST', payment, transfer({ file: new File(['invalid'], 'fake.pdf') }), 415);
  const pdf = '%PDF-1.4\nExample receipt';
  const { id } = await partner('POST', payment, transfer({ file: new File([pdf], 'proof.pdf') }), 201);
  const path = payment + '/' + id;
  const result = await partner('GET', ledger);
  assert.equal(result.account.balanceCents, 12050);
  assert.deepEqual(result.payments.map(p => [p.companyAt, p.partnerAt, p.proofName]), [[null, null, 'proof.pdf']]);
  assert.ok(!('storageKey' in result.payments[0]));
  await other('GET', path + '/proof', undefined, 404);
  const viewer = await owner('GET', '/database?table=payments');
  assert.equal(viewer.total, 1);
  assert.ok(!viewer.columns.includes('storage_key'));
  assert.ok(viewer.tables.includes('cash_entries') && viewer.tables.includes('partner_accounts'));
  assert.equal((await owner('GET', '/files')).length, 0);
  const file = await admin('GET', path + '/proof', undefined, 'raw');
  assert.equal(file.headers.get('content-type'), 'application/pdf');
  assert.equal(await file.text(), pdf);
  const approve = path + '/confirm';
  await other('POST', approve, confirm('partner'), 404);
  await partner('POST', approve, confirm('company'), 403);
  await admin('POST', approve, confirm('partner'), 403);
  await owner('POST', '/auth/act-as', { userId: partnerId });
  for (const side of ['partner', 'company']) await owner('POST', approve, confirm(side), 403);
  await owner('DELETE', '/auth/act-as');
  assert.deepEqual(await admin('POST', approve, confirm('company')), { posted: false });
  await owner('POST', approve, confirm('company'), 409);
  assert.equal((await partner('GET', ledger)).account.paidCents, 0);
  const retries = await Promise.all([1, 2].map(() => partner('POST', approve, confirm('partner'), 'raw')));
  assert.deepEqual(retries.map(r => r.status).sort(), [200, 409]);
  const posted = await owner('GET', ledger);
  assert.equal(posted.account.paidCents, 20100);
  assert.deepEqual(posted.entries.map(row => [row.deltaCents, row.balanceCents]), [[-20100, -32150], [-12050, -12050]]);
  assert.equal(posted.payments[0].companyBy, adminId);
  assert.equal((await partner('GET', ledger)).account.balanceCents, 32150);
  const next = await admin('POST', payment, transfer(), 201);
  await partner('GET', payment + '/' + next.id + '/proof', undefined, 404);
  const url = payment + '/' + next.id + '/confirm';
  assert.deepEqual(await partner('POST', url, confirm('partner')), { posted: false });
  assert.deepEqual(await owner('POST', url, confirm('company')), { posted: true });
  assert.equal((await partner('GET', ledger)).account.balanceCents, 52250);
  assert.equal((await owner('GET', '/audit')).filter(e => e.entity === 'cashEntry' && e.action === 'payment').length, 2);
});

test('FIN-10: cents, server totals, posting and reversal across edit requests and amended drafts', async t => {
  const { partner, admin, client } = await setup(t);
  for (const input of ['', '1.123', '1e5', '1,25', '10000000000', '0.']) assert.equal(cents(input), null);
  assert.equal(decimal(cents('10.10')), '10.10');
  assert.equal(cents('-0.29'), -29);
  await admin('POST', '/transactions/open', opening, 201);
  const unit = { ...draft, pricingMode: 'unit', currency: 'CAD', items: [
    { ...item, unitCents: 1001 }, { ...item, productId: mask, quantity: 2, unitCents: 5000 },
  ] };
  for (const change of [{ currency: undefined }, { items: [item] }, { amountCents: 1 }, { pricingMode: 'historical' },
    { pricingMode: 'total', amountCents: 1 }, { items: [{ ...item, unitCents: 999999999999 }] }]) {
    await partner('POST', '/settlements', { ...unit, ...change }, 400);
  }
  const { id } = await partner('POST', '/settlements', unit, 201);
  const path = '/settlements/' + id;
  const balance = async () => (await partner('GET', ledger)).account.balanceCents;
  assert.equal(await balance(), 12050);
  await admin('POST', path + '/complete', command(1));
  await admin('POST', path + '/complete', command(1), 409);
  assert.equal(await balance(), -953);
  await partner('POST', path + '/request-edit', command(2));
  await admin('POST', path + '/decline', command(3));
  assert.equal(await balance(), -953);
  await client.execute("UPDATE products SET code='NT1-B' WHERE code='NT1'");
  await admin('POST', path + '/reopen', command(4));
  assert.equal(await balance(), 12050);
  const total = { ...draft, pricingMode: 'total', currency: 'CAD', amountCents: 9000, notes: 'Changed', revision: 5,
    items: [{ ...item, availableQuantity: 3, shippedQuantity: 0, availableRemaining: 5, shippedRemaining: 0 }] };
  await partner('PATCH', path, total);
  await admin('POST', path + '/complete', command(6));
  const data = await partner('GET', ledger);
  assert.deepEqual(data.entries.map(e => e.deltaCents), [-9000, 13003, -13003, 12050]);
  assert.deepEqual(data.entries[1].details, data.entries[2].details);
  assert.equal(data.entries[0].details.items[0].code, 'NT1-B');
  assert.equal(data.entries[0].details.items[0].availableQuantity, 3);
  assert.equal(data.entries[0].details.items[0].shippedQuantity, 0);
  assert.equal(data.entries[2].details.notes, 'Original');
  assert.equal(data.entries[2].details.items.length, 2);
  assert.equal(data.entries[0].details.notes, 'Changed');
  assert.equal(data.account.settledCents, 9000);
  assert.deepEqual((await partner('GET', overview + second)).account, data.account);
  await admin('POST', path + '/reverse', command(7));
  assert.equal(await balance(), 12050);
  assert.equal((await partner('GET', ledger)).account.settledCents, 0);
});

test('FIN-10/11: short stock cannot post cash and a supplement affects only the unit balance', async t => {
  const { partner, admin } = await setup(t);
  await admin('POST', '/transactions/open', opening, 201);
  const post = () => partner('POST', '/settlements', { ...draft, pricingMode: 'total', currency: 'CAD',
    amountCents: 587, items: [{ ...item, quantity: 5 }] }, 201);
  const first = await post(), stale = await post();
  await admin('POST', '/settlements/' + first.id + '/complete', command(1));
  await admin('POST', '/settlements/' + stale.id + '/complete', command(1), 409);
  const line = (await partner('GET', '/stock-lines')).find(line => line.productId === productId && line.settled);
  await partner('PATCH', '/stock-lines/' + line.id, {
    status: 'disposed', notes: 'damaged', confirmation: { kind: 'dispose', quantity: 5, matched: 0 },
  });
  const result = await partner('GET', ledger);
  assert.equal(result.entries.length, 2);
  assert.equal(result.account.balanceCents, 11463);
  assert.equal(result.account.units, 5);
  assert.equal((await admin('GET', overview + second)).account.units, -5);
});
