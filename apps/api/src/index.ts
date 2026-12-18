import { resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { configureBackups } from './backups.ts';
import { dataDirectory, openDatabase } from './database.ts';
import { dataSources, debugState, runSeed, seedFolder, sourceOf } from './debug.ts';
import type { DataSource, DebugControl } from './debug.ts';
import { fail } from './errors.ts';
import { configureFileStore } from './file-store.ts';
import { saveTables } from './table-files.ts';

process.umask(0o077);
const hostname = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a number from 1 to 65535');
const secureCookie = process.env.SECURE_COOKIE === 'true';

// DEV-01: with DEBUG_PANEL=1 the server can reopen itself on another data directory; the current app is swapped as a whole.
let resetting = false;
const debug: DebugControl | undefined = process.env.DEBUG_PANEL === '1' ? {
  state: () => debugState(current.directory),
  async use(source: DataSource) {
    if (resetting) fail(409, 'Data is being reset');
    const directory = resolve(dataSources[source].directory);
    if (directory !== current.directory) {
      const previous = current;
      current = await open(directory);
      previous.client.close();
    }
    return debugState(current.directory);
  },
  // DEV-02: closes the database in use, reruns the seed into it, then reopens it.
  async reset() {
    const source = sourceOf(current.directory);
    if (!source) fail(403, 'Only the test or real data directory can be reset here');
    if (resetting) fail(409, 'Data is being reset');
    resetting = true;
    current.client.close();
    try {
      const output = await runSeed(source);
      return { ...debugState(current.directory), output };
    } finally {
      try {
        current = await open(current.directory);
      } finally {
        resetting = false;
      }
    }
  },
  // DEV-03: same limits as reset: one of the two data directories, not while a reset runs.
  async save() {
    const source = sourceOf(current.directory);
    if (!source) fail(403, 'Only the test or real data directory can be saved here');
    if (resetting) fail(409, 'Data is being reset');
    const output = await saveTables(current.client, seedFolder(source));
    return { ...debugState(current.directory), output };
  },
} : undefined;

async function open(directory: string) {
  const storage = configureFileStore(directory);
  const { db, client } = await openDatabase(directory);
  const { app, backupTick } = createApp(db, storage, secureCookie, undefined, debug, configureBackups(client, directory));
  return { app, backupTick, client, directory };
}
let current = await open(dataDirectory());

const busy = (request: Request) => {
  const path = new URL(request.url).pathname;
  return resetting && path.startsWith('/api/') && !path.startsWith('/api/debug');
};
const server = serve({
  fetch: (request, env) => busy(request) ? Response.json({ error: 'Data is being reset' }, { status: 503 }) : current.app.fetch(request, env),
  hostname, port,
}, () => {
  console.log('Home-ERP running at http://' + hostname + ':' + port + (debug ? ' (debug panel on)' : ''));
});
// BKP-04: checks every minute whether the data set in use is due for a backup.
const backupCheck = () => { if (!resetting) void current.backupTick().catch(() => console.error('Scheduled backup failed')); };
backupCheck();
const timer = setInterval(backupCheck, 60 * 1000);
timer.unref();

function stop() {
  clearInterval(timer);
  server.close(() => current.client.close());
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
