import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { configureBackups, pruneBackups } from './backups.ts';
import { dataDirectory, openDatabase } from './database.ts';
import { readStorageSettings } from './storage-settings.ts';

// BKP-02: `npm run backup` takes one snapshot of the data set in DATA_DIR at once, under the same storage cap as the server.
process.umask(0o077);
const source = dataDirectory();
if (!existsSync(join(source, 'home-erp.sqlite'))) throw new Error('No database to back up in ' + source);
const { db, client } = await openDatabase(source);
try {
  const store = configureBackups(client, source);
  const backup = await store.take();
  await pruneBackups(db, store, (await readStorageSettings(db)).backupCapMb);
  console.log(store.path(backup.name));
} finally {
  client.close();
}
