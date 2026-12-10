import { Writable } from 'node:stream';
import { createInterface } from 'node:readline/promises';
import { createOwner } from './auth.ts';
import { dataDirectory, openDatabase } from './database.ts';

process.umask(0o077);
const username = process.argv[2];
if (!username) {
  console.error('Usage: npm run owner -- username');
  process.exit(1);
}

if (process.stdin.isTTY) process.stderr.write('Owner password: ');
const hidden = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
const input = createInterface({ input: process.stdin, output: hidden, terminal: Boolean(process.stdin.isTTY) });
try {
  let password = '';
  for await (const line of input) {
    password = line;
    break;
  }
  if (process.stdin.isTTY) process.stderr.write('\n');
  const { db, client } = await openDatabase(dataDirectory());
  try {
    await createOwner(db, username, password);
    console.log('Owner account created.');
  } finally {
    client.close();
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Owner setup failed.');
  process.exitCode = 1;
} finally {
  input.close();
}
