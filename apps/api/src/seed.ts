import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { dataDirectory, openDatabase } from './database.ts';
import { users } from './schema.ts';
import { loadTables } from './table-files.ts';

process.umask(0o077);
// DEV-02: SEED_SOURCE picks the seed folder, test data by default.
const sourceName = process.env.SEED_SOURCE || 'test';
if (sourceName !== 'test' && sourceName !== 'real') throw new Error('SEED_SOURCE must be test or real');
const source = new URL(`../../../docs/03-data/${sourceName}/`, import.meta.url);
const directory = dataDirectory();
if (process.argv.includes('--reset')) {
  for (const suffix of ['', '-wal', '-shm']) rmSync(join(directory, 'home-erp.sqlite' + suffix), { force: true });
}

// DEV-03: the migrations create the tables, then every table file in the seed folder is loaded as it is.
const { db, client } = await openDatabase(directory);
try {
  if (await db.select({ id: users.id }).from(users).limit(1).get()) {
    throw new Error('This database already has accounts. Run with --reset or set DATA_DIR to an empty directory.');
  }
  console.log(`Loaded ${sourceName} data into ${directory}: ${await loadTables(client, source)}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Seeding failed.');
  process.exitCode = 1;
} finally {
  client.close();
}
