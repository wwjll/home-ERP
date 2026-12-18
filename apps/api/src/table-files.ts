import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Client, InValue } from '@libsql/client';

// DEV-03: a seed folder holds one JSON file per table, named after the table, with the stored column values.
// Sign-in sessions, pending email codes and links, and the migration log are short-lived or internal, so they are never saved.
const skipped = new Set(['sessions', 'email_codes', 'email_links', '__drizzle_migrations']);
type Row = Record<string, unknown>;

const encode = (value: unknown) => value instanceof ArrayBuffer ? { $base64: Buffer.from(value).toString('base64') }
  : typeof value === 'bigint' ? Number(value) : value;
const decode = (value: unknown): InValue => value !== null && typeof value === 'object' && '$base64' in value
  ? Buffer.from(String(value.$base64), 'base64') : value as InValue;
const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"';

async function tableNames(client: Client) {
  const result = await client.execute(`select name from sqlite_master where type = 'table' and name not like 'sqlite_%' order by name`);
  return result.rows.map((row) => String(row.name)).filter((name) => !skipped.has(name));
}

export const tableFiles = (folder: URL) => existsSync(folder)
  ? readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5)) : [];

// Reads in one batch so every table comes from the same moment; one row per line, so saved data diffs well in git.
export async function saveTables(client: Client, folder: URL) {
  const names = await tableNames(client);
  const results = await client.batch(names.map((name) => `select * from ${quote(name)} order by rowid`), 'read');
  let rows = 0;
  names.forEach((name, index) => {
    const { columns, rows: list } = results[index];
    const lines = list.map((row) => JSON.stringify(Object.fromEntries(columns.map((column, at) => [column, encode(row[at])]))));
    const path = fileURLToPath(new URL(name + '.json', folder));
    writeFileSync(path + '.tmp', lines.length ? '[\n' + lines.map((line) => '  ' + line).join(',\n') + '\n]\n' : '[]\n');
    renameSync(path + '.tmp', path);
    rows += list.length;
  });
  rmSync(new URL('snapshot.json', folder), { force: true });
  return `Saved ${rows} rows from ${names.length} tables.`;
}

// Loads into a migrated database. Columns a table no longer has are skipped; new columns take their defaults.
export async function loadTables(client: Client, folder: URL) {
  const files = new Set(tableFiles(folder));
  const names = (await tableNames(client)).filter((name) => files.has(name));
  if (!names.length) throw new Error('No table files in ' + fileURLToPath(folder));
  const statements = [];
  let rows = 0;
  for (const name of names) {
    const columns = new Set((await client.execute(`PRAGMA table_info(${quote(name)})`)).rows.map((row) => String(row.name)));
    const list: Row[] = JSON.parse(readFileSync(new URL(name + '.json', folder), 'utf8'));
    statements.push(`delete from ${quote(name)}`);
    for (const row of list) {
      const keys = Object.keys(row).filter((key) => columns.has(key));
      statements.push({ sql: `insert into ${quote(name)} (${keys.map(quote).join(', ')}) values (${keys.map(() => '?').join(', ')})`,
        args: keys.map((key) => decode(row[key])) });
    }
    rows += list.length;
  }
  // Tables reference each other, so keys are checked once every row is in.
  await client.execute('PRAGMA foreign_keys = OFF');
  try {
    await client.batch(statements, 'write');
  } finally {
    await client.execute('PRAGMA foreign_keys = ON');
  }
  const broken = (await client.execute('PRAGMA foreign_key_check')).rows.length;
  if (broken) throw new Error(`${broken} rows reference missing rows`);
  const ignored = [...files].filter((name) => !names.includes(name));
  return `${rows} rows in ${names.length} tables` + (ignored.length ? `; ignored ${ignored.map((name) => name + '.json').join(', ')}` : '');
}
