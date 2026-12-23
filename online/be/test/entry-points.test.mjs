import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.ts';
import { openDatabase } from '../src/database.ts';
import { configureFileStore } from '../src/file-store.ts';

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'erp-entry-'));
  const { db, client } = await openDatabase(folder);
  const previous = process.env.VITE_PORT;
  delete process.env.VITE_PORT;
  t.after(async () => {
    if (previous === undefined) delete process.env.VITE_PORT;
    else process.env.VITE_PORT = previous;
    client.close();
    await rm(folder, { recursive: true, force: true });
  });
  return createApp(db, configureFileStore(folder)).app;
}

test('local entry points redirect to Vite without overriding the browser fragment', async t => {
  const app = await fixture(t);
  for (const host of ['localhost', '127.0.0.1']) {
    for (const path of ['/', '/online', '/online/', '/index.html', '/online/index.html']) {
      const res = await app.request(`http://${host}:3000${path}?lang=en`);
      assert.equal(res.status, 302);
      assert.equal(res.headers.get('location'), `http://${host}:5174/online/?lang=en`);
      assert.equal(res.headers.get('cache-control'), 'no-store');
    }
  }
  assert.equal((await app.request('http://localhost:3000/', { method: 'POST' })).status, 404);
  assert.equal((await app.request('http://external.example:3000/')).status, 404);
});

test('isolated API ports need a separate explicit client port and cannot redirect to themselves', async t => {
  const app = await fixture(t);
  const url = 'http://localhost:3186/';
  assert.equal((await app.request(url)).status, 404);
  process.env.VITE_PORT = '5196';
  assert.equal((await app.request(url)).headers.get('location'), 'http://localhost:5196/online/');
  for (const port of ['3186', '0', '65536', 'invalid']) {
    process.env.VITE_PORT = port;
    assert.equal((await app.request(url)).status, 404);
  }
});

test('the API serves its routes without exposing old browser or vendor assets', async t => {
  const app = await fixture(t);
  const root = 'http://127.0.0.1:3000';
  for (const path of ['/app.js', '/app.css', '/boot.js', '/views/shared.js',
    '/vendor/tabulator/css/tabulator.min.css', '/vendor/mapbox-gl/mapbox-gl-csp.js']) {
    const res = await app.request(root + path);
    assert.equal(res.status, 404, path);
    assert.equal(res.headers.get('location'), null);
  }
  const health = await app.request(root + '/api/health');
  assert.deepEqual(await health.json(), { ok: true });
  assert.equal((await app.request(root + '/api/auth/me')).status, 401);
});
