import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createClient } from '@libsql/client';

test('0023 removes only outbound batch names, preserving nested boxes, order, dates and historical records', async t => {
  const client = createClient({ url: ':memory:' });
  t.after(() => client.close());
  await client.execute('CREATE TABLE records (kind TEXT, title TEXT, details TEXT)');
  const batches = [
    { id: 'b', name: 'B', date: '2026-12-18', inboundNumber: 'IN-1', createdAt: 42,
      boxes: [{ id: 'box', status: 'completed', items: [{ productId: 'p', quantity: 2 }] }] },
    { id: 'a', name: 'A', boxes: [{ id: 'returned', status: 'returned' }] },
    { id: 'c', boxes: [] },
  ];
  const plan = { destination: 'Warehouse', boxes: [{ id: 'box', stockLineIds: ['line'] }], batches };
  const legacy = { boxes: [{ items: [] }], inboundNumber: 'IN-2' };
  const rows = [['outboundOrder', plan], ['outboundOrder', legacy], ['task', { batches }], ['outboundOrder', { batches: [] }]];
  for (const [kind, details] of rows) {
    await client.execute({ sql: 'INSERT INTO records VALUES (?, ?, ?)', args: [kind, 'Title', JSON.stringify(details)] });
  }
  const sql = await readFile(new URL('../drizzle/0023_drop_shipment_batch_name.sql', import.meta.url), 'utf8');
  assert.equal((await client.execute(sql)).rowsAffected, 1);
  assert.equal((await client.execute(sql)).rowsAffected, 0);
  const result = await client.execute('SELECT * FROM records ORDER BY rowid');
  rows[0][1] = { ...plan, batches: batches.map(({ name, ...rest }) => rest) };
  assert.deepEqual(result.rows.map(row => [row.kind, row.title, JSON.parse(row.details)]),
    rows.map(([kind, details]) => [kind, 'Title', details]));
});
