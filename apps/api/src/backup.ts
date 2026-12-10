import { mkdir, readdir, rename, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { dataDirectory, openDatabase } from './database.ts';

process.umask(0o077);
const directory = resolve(process.env.BACKUP_DIR || join(homedir(), 'home-ERP-backups'));
await mkdir(directory, { recursive: true, mode: 0o700 });
const timestamp = new Date().toISOString().replaceAll(':', '-');
const target = join(directory, 'home-erp-' + timestamp + '.sqlite');
const temporary = join(directory, '.home-erp-' + randomUUID() + '.tmp');
const { client } = await openDatabase(dataDirectory());
try {
  await client.execute({ sql: 'VACUUM INTO ?', args: [temporary] });
  await rename(temporary, target);
  const backups = (await readdir(directory)).filter((name) => /^home-erp-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z\.sqlite$/.test(name)).sort().reverse();
  for (const expired of backups.slice(30)) await unlink(join(directory, expired));
  console.log(target);
} finally {
  client.close();
  await unlink(temporary).catch(() => {});
}
