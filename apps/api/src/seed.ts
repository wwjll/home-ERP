import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createApp } from './app.ts';
import { createOwner } from './auth.ts';
import { dataDirectory, openDatabase } from './database.ts';
import { configureFileStore } from './file-store.ts';
import { users } from './schema.ts';

type Preferences = { language?: 'en' | 'zh'; theme?: 'system' | 'light' | 'dark' };
type Account = Preferences & { alias: string; username: string; password: string };
type Address = { street1: string; street2?: string; city: string; region: string; postalCode: string };
type LooseAddress = { street: string; unit?: string; city: string; region: string; postalCode: string };
type Home = Address;
type Partner = Account & { warehouses?: Home[]; addresses?: LooseAddress[] };
type Step = { by: string; action: string; reason?: string; result?: string; amount?: number };
type Accounts = { owner: Preferences & { username: string; password: string }; admins: Account[]; partners: Partner[]; additionalWarehouses?: { key: string; partner: string; home: Home }[] };
type Imported = { import?: boolean; date?: string };
type Inventory = {
  receipts: (Imported & { warehouse: string; by: string; code: string; quantity: number; kind: string; notes: string; multipleReturns?: boolean; settled?: boolean })[];
  processing: (Imported & { warehouse: string; by: string; code: string; quantity: number; disposed?: number; steps: string[]; notes: string })[];
};
type StockLine = { id: string; warehouseId: string; productId: string; status: string; quantity: number };
type Line = { code: string; quantity: number };
type Records = {
  orderFields: { name: string; nameZh: string; warehouse?: string; visibility: string }[];
  orders: (Imported & { warehouse: string; by: string; title: string; destination: string; tracking: string; notes: string;
    items: Line[]; boxes?: { items: Line[]; sizeCm?: string; weightKg?: number; label?: string }[]; fields: Record<string, string>; steps: Step[] })[];
  tasks: { warehouse: string; by: string; title: string; notes: string; due?: string; referenceUrl?: string;
    reward: number; currency: string; steps: Step[] }[];
  requests: { by: string; warehouse?: string; category: string; title: string; notes: string; amount: number; currency: string; date: string; steps: Step[] }[];
};

process.umask(0o077);
const source = new URL('../../../docs/03-data/json/', import.meta.url);
const load = <Value>(name: string): Value => JSON.parse(readFileSync(new URL(name, source), 'utf8'));
const cents = (amount: number) => Math.round(amount * 100);
const directory = dataDirectory();
if (process.argv.includes('--reset')) {
  for (const suffix of ['', '-wal', '-shm']) rmSync(join(directory, 'home-erp.sqlite' + suffix), { force: true });
}

const accounts = load<Accounts>('accounts.json');
const catalog = load<{ code: string; category?: string; categoryZh?: string; modified_time?: number }[]>('products.json');
const inventory = load<Inventory>('inventory.json');
const records = load<Records>('records.json');
const homesOf = (partner: Partner): Home[] => partner.warehouses ?? (partner.addresses ?? []).map(({ street, unit, ...rest }) => ({ street1: street, street2: unit, ...rest }));
const { db, client } = await openDatabase(directory);
const { app } = createApp(db, configureFileStore(directory));
const cookies = new Map<string, string>();

async function call<Result = Record<string, unknown>>(username: string, method: string, path: string, data?: unknown): Promise<Result> {
  const cookie = cookies.get(username);
  if (!cookie && path !== '/auth/login') throw new Error('Unknown account in test data: ' + username);
  const response = await app.request('/api' + path, {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...(data === undefined ? {} : { 'content-type': 'application/json' }) },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${path} as ${username}: ${result.error || response.status}`);
  if (path === '/auth/login') cookies.set(username, response.headers.get('set-cookie')!.split(';')[0]);
  return result;
}
async function signIn(account: Preferences & { username: string; password: string }) {
  await call(account.username, 'POST', '/auth/login', { username: account.username, password: account.password });
  const { language, theme } = account;
  if (language || theme) await call(account.username, 'PATCH', '/auth/preferences', { language, theme });
}
async function runSteps(path: string, steps: Step[]) {
  for (const { by, amount, ...step } of steps) {
    await call(by, 'POST', path + '/actions', { ...step, ...(amount === undefined ? {} : { amountCents: cents(amount) }) });
  }
}
const importers = new Map<string, string>();
async function importer(username: string, partnerId: string | undefined) {
  const key = `${accounts.owner.username}>${username}`;
  if (!importers.has(key)) {
    if (!partnerId) throw new Error('Unknown partner for import: ' + username);
    await call(key, 'POST', '/auth/login', { username: accounts.owner.username, password: accounts.owner.password });
    await call(key, 'POST', '/auth/act-as', { userId: partnerId });
    importers.set(key, username);
  }
  return key;
}

try {
  if (await db.select({ id: users.id }).from(users).limit(1).get()) {
    throw new Error('This database already has accounts. Run with --reset or set DATA_DIR to an empty directory.');
  }
  const owner = accounts.owner.username;
  await createOwner(db, owner, accounts.owner.password);
  await signIn(accounts.owner);
  for (const { language: _language, theme: _theme, ...admin } of accounts.admins) await call(owner, 'POST', '/people', { ...admin, role: 'admin' });
  for (const partner of accounts.partners) {
    const { language: _language, theme: _theme, addresses: _addresses, ...account } = partner;
    await call(owner, 'POST', '/people', { ...account, warehouses: homesOf(partner), role: 'partner' });
  }
  for (const account of [...accounts.admins, ...accounts.partners]) await signIn(account);

  const people = await call<{ id: string; username: string }[]>(owner, 'GET', '/people');
  const warehouses = await call<{ id: string; partnerId: string; street1: string }[]>(owner, 'GET', '/warehouses');
  const userIds = new Map(people.map((person) => [person.username, person.id]));
  const warehouseIds = new Map<string, string>();
  for (const partner of accounts.partners) {
    const home = warehouses.find(row => row.partnerId === userIds.get(partner.username) && row.street1 === homesOf(partner)[0]?.street1);
    if (!home) throw new Error('Missing initial warehouse: ' + partner.username);
    warehouseIds.set(partner.username, home.id);
  }
  for (const { key, partner, home } of accounts.additionalWarehouses ?? []) {
    if (warehouseIds.has(key)) throw new Error('Duplicate warehouse key: ' + key);
    const { id } = await call<{ id: string }>(owner, 'POST', '/warehouses', { partnerId: userIds.get(partner), home });
    warehouseIds.set(key, id);
  }
  const warehouseOf = (key: string) => {
    const id = warehouseIds.get(key);
    if (!id) throw new Error('Unknown warehouse in test data: ' + key);
    return id;
  };
  for (const { modified_time: created, ...product } of catalog) {
    await call(owner, 'POST', '/products', { ...product, ...(created ? { importedAt: new Date(created * 1000).toISOString() } : {}) });
  }
  const products = new Map((await call<{ id: string; code: string }[]>(owner, 'GET', '/products')).map((row) => [row.code, row.id]));
  const productOf = (code: string) => {
    const found = products.get(code);
    if (!found) throw new Error('Unknown product code in test data: ' + code);
    return found;
  };

  const actorFor = async (by: string, entry: Imported) => entry.import ? importer(by, userIds.get(by)) : by;
  const importOf = ({ import: imported, date }: Imported) => imported && date ? { importedAt: date } : {};
  for (const { warehouse, by, code, settled, import: imported, date, ...receipt } of inventory.receipts) {
    const { stockLineId } = await call<{ stockLineId: string }>(await actorFor(by, { import: imported }), 'POST', '/receipts', {
      ...receipt, ...importOf({ import: imported, date }), warehouseId: warehouseOf(warehouse), productId: productOf(code),
    });
    if (settled) await call(owner, 'PATCH', '/stock-lines/' + stockLineId, { settled });
  }
  for (const { warehouse, by, code, import: imported, date, ...step } of inventory.processing) {
    const lines = await call<StockLine[]>(by, 'GET', '/stock-lines');
    const needed = step.quantity + (step.disposed ?? 0);
    const line = lines.find((row) => row.warehouseId === warehouseOf(warehouse) && row.productId === productOf(code) &&
      row.status === 'pending' && row.quantity >= needed);
    if (!line) throw new Error(`No pending ${code} line with ${needed} units in test data for ${warehouse}`);
    await call(await actorFor(by, { import: imported }), 'POST', '/processing', { ...step, ...importOf({ import: imported, date }), stockLineId: line.id });
  }

  const fieldIds = new Map<string, string>();
  for (const { warehouse, ...field } of records.orderFields) {
    const { id } = await call<{ id: string }>(owner, 'POST', '/order-fields', { ...field, ...(warehouse ? { warehouseId: warehouseOf(warehouse) } : {}) });
    fieldIds.set(field.name, id);
  }
  const toLines = (items: Line[]) => items.map((item) => ({ productId: productOf(item.code), quantity: item.quantity }));
  for (const { warehouse, by, items, boxes, fields, steps, import: imported, date, ...order } of records.orders) {
    const { id } = await call<{ id: string }>(await actorFor(by, { import: imported }), 'POST', '/records', {
      ...order, ...importOf({ import: imported, date }), kind: 'outboundOrder', warehouseId: warehouseOf(warehouse),
      boxes: (boxes ?? [{ items }]).map(({ items: boxItems, sizeCm, weightKg, label }) => ({
        items: toLines(boxItems), ...(sizeCm ? { sizeCm } : {}), ...(weightKg === undefined ? {} : { weightKg }),
        ...(label ? { label } : {}),
      })),
    });
    for (const [name, value] of Object.entries(fields)) {
      const fieldId = fieldIds.get(name);
      if (!fieldId) throw new Error('Unknown order field in test data: ' + name);
      await call(owner, 'PUT', '/records/' + id + '/fields', { fieldId, value });
    }
    await runSteps('/records/' + id, steps);
  }
  for (const { warehouse, by, reward, steps, ...task } of records.tasks) {
    const { id } = await call<{ id: string }>(by, 'POST', '/records', {
      ...task, kind: 'task', warehouseId: warehouseOf(warehouse), rewardCents: cents(reward),
    });
    await runSteps('/records/' + id, steps);
  }
  for (const { by, warehouse, amount, steps, ...request } of records.requests) {
    const { id } = await call<{ id: string }>(by, 'POST', '/records', { ...request, kind: 'request', warehouseId: warehouseOf(warehouse ?? by), amountCents: cents(amount) });
    await runSteps('/records/' + id, steps);
  }
  console.log(`Loaded test data into ${directory}: ${people.length} accounts, ${products.size} products, ` +
    `${inventory.receipts.length} receipts, ${records.orders.length + records.tasks.length + records.requests.length} records.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Seeding failed.');
  process.exitCode = 1;
} finally {
  client.close();
}
