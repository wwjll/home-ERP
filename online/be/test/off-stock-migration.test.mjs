import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createClient } from '@libsql/client';

test('INV-11: existing off-stock lines keep their original values and follow transaction rollback', async t => {
  const client = createClient({ url: ':memory:' });
  t.after(() => client.close());
  await client.executeMultiple(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE stock_lines (id TEXT PRIMARY KEY, warehouse_id TEXT, product_id TEXT, quantity INTEGER,
      receipt_id TEXT, record_id TEXT, settled INTEGER, notes TEXT, created_at INTEGER, ship_date INTEGER, status TEXT);
    INSERT INTO stock_lines VALUES
      ('a', 'home', 'p', 3, 'receipt', NULL, 0, 'broken', 10, 0, 'disposed'),
      ('b', 'home', 'q', 2, NULL, 'order', 1, 'shipped', 20, NULL, 'shipped'),
      ('c', 'home', 'q', 6, NULL, 'order', 0, '', 30, 123, 'boxed');
  `);
  const before = (await client.execute('SELECT * FROM stock_lines ORDER BY id')).rows;
  const sql = await readFile(new URL('../drizzle/0025_off_stock_tables.sql', import.meta.url), 'utf8');
  await client.executeMultiple(sql);
  assert.deepEqual((await client.execute('SELECT * FROM stock_lines ORDER BY id')).rows, before);
  for (const status of ['disposed', 'shipped']) {
    const [{ id, status: _, ...values }] = before.filter(line => line.status === status);
    const result = await client.execute('SELECT * FROM stock_' + status);
    assert.deepEqual(result.rows.map(row => ({ ...row })), [{ stock_line_id: id, ...values }]);
  }
  await assert.rejects(client.batch([
    "UPDATE stock_lines SET status='available' WHERE id='a'",
    "UPDATE stock_lines SET status='shipped' WHERE id='c'",
    "INSERT INTO stock_lines (id) VALUES ('b')",
  ]), /UNIQUE/);
  assert.deepEqual((await client.execute('SELECT stock_line_id FROM stock_disposed')).rows.map(x => x.stock_line_id), ['a']);
  assert.deepEqual((await client.execute('SELECT stock_line_id FROM stock_shipped')).rows.map(x => x.stock_line_id), ['b']);
  assert.deepEqual((await client.execute('PRAGMA foreign_key_check')).rows, []);
});

test('FIN-03: upgrading an occupied database preserves manual marks, old sheets and both mirror triggers', async t => {
  const client = createClient({ url: ':memory:' });
  t.after(() => client.close());
  const apply = async name => client.executeMultiple(await readFile(new URL('../drizzle/' + name + '.sql', import.meta.url), 'utf8'));
  await client.executeMultiple(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE warehouses (id TEXT PRIMARY KEY);
    CREATE TABLE users (id TEXT PRIMARY KEY);
    CREATE TABLE products (id TEXT PRIMARY KEY);
    INSERT INTO warehouses VALUES ('home');
    INSERT INTO users VALUES ('admin');
    INSERT INTO products VALUES ('F5');
    CREATE TABLE stock_lines (id TEXT PRIMARY KEY, warehouse_id TEXT, product_id TEXT, quantity INTEGER,
      receipt_id TEXT, record_id TEXT, settled INTEGER, notes TEXT, created_at INTEGER, ship_date INTEGER, status TEXT);
    INSERT INTO stock_lines VALUES
      ('one', 'home', 'F5', 3, 'r', NULL, 1, 'original', 10, 0, 'available'),
      ('two', 'home', 'F5', 4, NULL, 'order', 1, 'shipped', 20, 41, 'shipped'),
      ('three', 'home', 'F5', 1, NULL, NULL, 0, 'broken', 40, NULL, 'disposed');
  `);
  await apply('0025_off_stock_tables');
  await apply('0026_settlement_sheets');
  await apply('0027_settlement_edit_controls');
  await client.executeMultiple(`
    INSERT INTO settlement_sheets (id, warehouse_id, created_by, created_at, completed_by, completed_at)
      VALUES ('old', 'home', 'admin', 5, 'admin', 7);
    INSERT INTO settlement_items VALUES ('old', 'F5', 2);
  `);
  const snapshot = async () => Promise.all(['settlement_sheets', 'settlement_items', 'stock_disposed', 'stock_shipped']
    .map(async table => (await client.execute('SELECT * FROM ' + table)).rows));
  const before = await snapshot();
  const lines = async () => (await client.execute('SELECT * FROM stock_lines ORDER BY id')).rows.map(row => ({ ...row }));
  const legacy = await lines();
  await apply('0028_settlement_provenance');
  assert.deepEqual(await lines(), legacy.map(line => ({ ...line, settlement_sheet_id: null, supplement_id: null })));
  assert.deepEqual(await snapshot(), before);
  const marked = await lines();
  await apply('0029_partner_cash');
  const [sheets, items, disposed, shipped] = await snapshot();
  assert.deepEqual(await lines(), marked);
  assert.deepEqual(sheets.map(row => ({ ...row })), before[0].map(row =>
    ({ ...row, pricing_mode: 'historical', amount_cents: null })));
  assert.deepEqual(items.map(row => ({ ...row })), before[1].map(row => ({ ...row, unit_cents: null })));
  assert.deepEqual([disposed, shipped], before.slice(2));
  await apply('0030_settlement_status_quantities');
  const upgraded = await snapshot();
  assert.deepEqual(upgraded[1].map(row => ({ ...row })), items.map(row =>
    ({ ...row, available_quantity: null, shipped_quantity: null })));
  assert.deepEqual(await lines(), marked);
  for (const table of ['partner_accounts', 'payments', 'cash_entries']) {
    assert.equal((await client.execute('SELECT COUNT(*) AS n FROM ' + table)).rows[0].n, 0);
  }
  await client.execute("UPDATE stock_lines SET status='available' WHERE id='three'");
  await client.execute("UPDATE stock_lines SET quantity=3 WHERE id='two'");
  assert.equal((await client.execute('SELECT * FROM stock_disposed')).rows.length, 0);
  assert.equal((await client.execute('SELECT quantity FROM stock_shipped')).rows[0].quantity, 3);
  assert.deepEqual((await client.execute('PRAGMA foreign_key_check')).rows, []);
});
