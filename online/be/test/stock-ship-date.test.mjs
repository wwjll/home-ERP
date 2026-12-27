import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createClient } from '@libsql/client';

const migration = name => readFile(new URL('../drizzle/' + name + '.sql', import.meta.url), 'utf8');

test('INV-01: new ship dates are null and leave original notes and creation times intact', async t => {
  const client = createClient({ url: ':memory:' });
  t.after(() => client.close());
  await client.execute('CREATE TABLE stock_lines (id TEXT PRIMARY KEY, notes TEXT NOT NULL, created_at INTEGER NOT NULL)');
  const notes = [
    'Refurbished batch 2026-10-02. 3 damaged of 13', '翻新 2026-10-02',
    '批次 A（2026/11/26 送仓）', '2024-02-29', '计划送仓', '',
  ];
  for (const [id, note] of notes.entries()) {
    await client.execute({ sql: 'INSERT INTO stock_lines VALUES (?, ?, ?)', args: [String(id), note, id + 1] });
  }
  await client.executeMultiple(await migration('0021_stock_record_time'));
  await client.executeMultiple(await migration('0022_stock_due_date'));
  await client.executeMultiple(await migration('0024_stock_ship_date'));
  const { rows, columns } = await client.execute('SELECT * FROM stock_lines ORDER BY rowid');
  assert.deepEqual(columns, ['id', 'notes', 'created_at', 'ship_date']);
  assert.deepEqual(rows.map(row => [row.notes, row.created_at, row.ship_date]),
    notes.map((note, index) => [note, index + 1, null]));
});

test('INV-01: the rename preserves values already stored in the intermediate column', async t => {
  const client = createClient({ url: ':memory:' });
  t.after(() => client.close());
  await client.execute('CREATE TABLE stock_lines (record_time INTEGER)');
  const time = Date.UTC(2026, 11, 18, 12);
  await client.execute({ sql: 'INSERT INTO stock_lines VALUES (?)', args: [time] });
  await client.executeMultiple(await migration('0022_stock_due_date'));
  await client.executeMultiple(await migration('0024_stock_ship_date'));
  const { rows } = await client.execute('SELECT ship_date FROM stock_lines');
  assert.equal(rows[0].ship_date, time);
});

test('INV-01: 0024 only renames the column and preserves every value, including null and zero', async t => {
  const client = createClient({ url: ':memory:' });
  t.after(() => client.close());
  await client.executeMultiple(`
    CREATE TABLE stock_lines (id INTEGER PRIMARY KEY, due_date INTEGER, notes TEXT, created_at INTEGER);
    INSERT INTO stock_lines VALUES (1, NULL, '2026-12-18 送仓', 99), (2, 0, '', 10), (3, 1795694400000, 'old', 1795694400000);
  `);
  const before = await client.execute('SELECT id, due_date AS ship_date, notes, created_at FROM stock_lines ORDER BY id');
  await client.executeMultiple(await migration('0024_stock_ship_date'));
  const after = await client.execute('SELECT * FROM stock_lines ORDER BY id');
  assert.deepEqual(after.columns, before.columns);
  assert.deepEqual(after.rows, before.rows);
});
