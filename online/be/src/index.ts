import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { configureBackups } from './backups.ts';
import { dataDirectory, openDatabase } from './database.ts';
import { configureFileStore } from './file-store.ts';

process.umask(0o077);
const hostname = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a number from 1 to 65535');
const secureCookie = process.env.SECURE_COOKIE === 'true';

const directory = dataDirectory();
const { db, client } = await openDatabase(directory);
const { app, backupTick } = createApp(db, configureFileStore(directory), secureCookie, undefined, configureBackups(client, directory));
const server = serve({ fetch: app.fetch, hostname, port }, () => {
  console.log('Home-ERP running at http://' + hostname + ':' + port);
});

// BKP-04: check once a minute whether the database is due for a backup.
const backupCheck = () => { void backupTick().catch(() => console.error('Scheduled backup failed')); };
backupCheck();
const timer = setInterval(backupCheck, 60 * 1000);
timer.unref();

function stop() {
  clearInterval(timer);
  server.close(() => client.close());
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
