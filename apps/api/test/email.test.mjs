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
import { emailCodes, users } from '../src/schema.ts';

async function fixture(t, enabled = true) {
  const folder = await mkdtemp(join(tmpdir(), 'erp-email-'));
  const { db, client } = await openDatabase(folder);
  t.after(async () => {
    client.close();
    await rm(folder, { recursive: true, force: true });
  });
  const password = 'old-password-1';
  const passwordHash = await hashPassword(password);
  const people = { partner: randomUUID(), other: randomUUID(), admin: randomUUID() };
  await db.insert(users).values([
    { id: people.partner, alias: 'Mike', username: 'mike', role: 'partner', passwordHash },
    { id: people.other, alias: 'Lily', username: 'lily', role: 'partner', passwordHash },
    { id: people.admin, alias: 'Boss', username: 'boss', role: 'superAdmin', passwordHash },
  ]);
  const sent = [];
  const mailer = { enabled, send: async (mail) => { sent.push(mail); } };
  const { app } = createApp(db, configureFileStore(folder), false, mailer);
  const call = async (method, path, data, cookie, expected = 200) => {
    const headers = { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) };
    const response = await app.request('/api' + path, { method, headers, body: data === undefined ? undefined : JSON.stringify(data) });
    const result = await response.json();
    assert.equal(response.status, expected, JSON.stringify(result));
    return { result, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  const login = async (username, secret = password) => (await call('POST', '/auth/login', { username, password: secret })).cookie;
  const linkToken = () => sent.at(-1).text.match(/#confirm-email\/([A-Za-z0-9_-]{43})/)[1];
  const lastCode = () => sent.at(-1).subject.match(/\d{6}/)[0];
  const bind = async (cookie, email) => {
    await call('POST', '/auth/email', { email, currentPassword: password }, cookie);
    await call('POST', '/auth/email/confirm', { token: linkToken() });
  };
  return { db, people, password, sent, call, login, linkToken, lastCode, bind };
}

test('binding needs the password and a confirmed link, addresses are unique and links are throttled', async t => {
  const { db, people, password, sent, call, login, linkToken } = await fixture(t);
  const mike = await login('mike');
  await call('POST', '/auth/email', { email: 'Mike@Example.com', currentPassword: 'wrong' }, mike, 400);
  await call('POST', '/auth/email', { email: 'Mike@Example.com', currentPassword: password }, mike);
  assert.equal(sent.at(-1).to, 'mike@example.com');
  const token = linkToken();
  assert.deepEqual((await call('GET', '/auth/email', undefined, mike)).result.pending.email, 'mike@example.com');
  assert.equal((await db.select().from(users).all()).find(u => u.id === people.partner).email, null);
  assert.deepEqual((await call('POST', '/auth/email/check', { token })).result, { email: 'mike@example.com', alias: 'Mike', username: 'mike' });
  await call('POST', '/auth/email/confirm', { token });
  await call('POST', '/auth/email/confirm', { token }, undefined, 404);
  assert.equal((await call('GET', '/auth/email', undefined, mike)).result.email, 'mike@example.com');

  const lily = await login('lily');
  await call('POST', '/auth/email', { email: 'mike@example.com', currentPassword: password }, lily, 409);
  await call('POST', '/auth/email', { email: 'mike@example.com', currentPassword: password }, mike, 409);
  await call('POST', '/auth/email', { email: 'mike2@example.com', currentPassword: password }, mike);
  await call('POST', '/auth/email', { email: 'mike3@example.com', currentPassword: password }, mike, 429);

  const boss = await login('boss');
  const events = (await call('GET', '/audit', undefined, boss)).result;
  const bound = events.find(event => event.action === 'bindEmail');
  assert.deepEqual(bound.payload, { changes: { email: { from: null, to: 'mike@example.com' } } });
  assert.ok(!JSON.stringify(events).includes(token));
});

test('changing the email keeps the old one until confirmed and notifies it', async t => {
  const { db, sent, call, login, linkToken, bind } = await fixture(t);
  const mike = await login('mike');
  await bind(mike, 'mike@example.com');
  const { result } = await call('GET', '/auth/email', undefined, mike);
  assert.equal(result.pending, null);
  await db.update(await import('../src/schema.ts').then(s => s.emailLinks)).set({ createdAt: 0 });
  await call('POST', '/auth/email', { email: 'new@example.com', currentPassword: 'old-password-1' }, mike);
  const token = linkToken();
  assert.equal((await call('GET', '/auth/email', undefined, mike)).result.email, 'mike@example.com');
  await call('POST', '/auth/email/confirm', { token });
  assert.equal((await call('GET', '/auth/email', undefined, mike)).result.email, 'new@example.com');
  assert.equal(sent.at(-1).to, 'mike@example.com');
  assert.match(sent.at(-1).text, /ne\*\*\*@example\.com/);
});

test('code sign-in hides unknown accounts, throttles, counts wrong codes and signs in', async t => {
  const { db, people, sent, call, login, lastCode, bind } = await fixture(t);
  await bind(await login('mike'), 'mike@example.com');
  const before = sent.length;
  assert.deepEqual((await call('POST', '/auth/code', { identifier: 'nobody@example.com' })).result, { ok: true });
  assert.deepEqual((await call('POST', '/auth/code', { identifier: 'lily' })).result, { ok: true });
  assert.equal(sent.length, before);
  await call('POST', '/auth/code', { identifier: 'MIKE@example.com' });
  assert.equal(sent.length, before + 1);
  const code = lastCode();
  await call('POST', '/auth/code', { identifier: 'mike' });
  assert.equal(sent.length, before + 1, 'a second code within 60 seconds is not sent');
  const wrong = code === '000000' ? '000001' : '000000';
  await call('POST', '/auth/code/sign-in', { identifier: 'mike', code: wrong }, undefined, 401);
  assert.equal((await db.select().from(users).all()).find(u => u.id === people.partner).failures, 1);
  const { cookie } = await call('POST', '/auth/code/sign-in', { identifier: 'mike', code });
  assert.equal((await call('GET', '/auth/me', undefined, cookie)).result.username, 'mike');
  await call('POST', '/auth/code/sign-in', { identifier: 'mike', code }, undefined, 401);
  assert.equal((await db.select().from(emailCodes).all()).length, 0);
});

test('five wrong codes end the code and lock the account', async t => {
  const { lastCode, call, login, bind } = await fixture(t);
  await bind(await login('mike'), 'mike@example.com');
  await call('POST', '/auth/code', { identifier: 'mike' });
  const code = lastCode();
  const wrong = code === '000000' ? '000001' : '000000';
  for (let attempt = 1; attempt < 5; attempt++) await call('POST', '/auth/code/sign-in', { identifier: 'mike', code: wrong }, undefined, 401);
  await call('POST', '/auth/code/sign-in', { identifier: 'mike', code: wrong }, undefined, 429);
  await call('POST', '/auth/code/sign-in', { identifier: 'mike', code }, undefined, 429);
});

test('a reset code sets a new password and signs out other devices', async t => {
  const { sent, call, login, lastCode, bind } = await fixture(t);
  const phone = await login('mike');
  await bind(phone, 'mike@example.com');
  await call('POST', '/auth/code', { identifier: 'mike@example.com', purpose: 'reset' });
  assert.match(sent.at(-1).subject, /重置密码/);
  await call('POST', '/auth/code/sign-in', { identifier: 'mike', code: lastCode(), password: 'short' }, undefined, 400);
  const { cookie } = await call('POST', '/auth/code/sign-in', { identifier: 'mike', code: lastCode(), password: 'brand-new-pass' });
  await call('GET', '/auth/me', undefined, phone, 401);
  await call('GET', '/auth/me', undefined, cookie);
  await call('POST', '/auth/login', { username: 'mike', password: 'old-password-1' }, undefined, 401);
  await login('mike', 'brand-new-pass');
});

test('admins can remove an email but partners cannot; disabled sending turns the features off', async t => {
  const { people, call, login, bind } = await fixture(t);
  const mike = await login('mike');
  await bind(mike, 'mike@example.com');
  await call('DELETE', `/people/${people.partner}/email`, undefined, await login('lily'), 403);
  const boss = await login('boss');
  await call('DELETE', `/people/${people.partner}/email`, undefined, boss);
  assert.equal((await call('GET', '/people', undefined, boss)).result.find(p => p.id === people.partner).email, null);

  const off = await fixture(t, false);
  assert.deepEqual((await off.call('GET', '/auth/methods')).result, { emailCode: false });
  await off.call('POST', '/auth/code', { identifier: 'mike' }, undefined, 503);
  await off.call('POST', '/auth/email', { email: 'a@example.com', currentPassword: off.password }, await off.login('mike'), 503);
});
