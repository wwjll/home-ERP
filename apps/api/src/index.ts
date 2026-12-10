import { serve } from '@hono/node-server';
import { createApp } from './app.ts';
import { dataDirectory, openDatabase } from './database.ts';
import { configureFileStore } from './file-store.ts';

process.umask(0o077);
const directory = dataDirectory();
const hostname = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a number from 1 to 65535');
const storage = configureFileStore(directory);
const { db, client } = await openDatabase(directory);
const { app, expireDue } = createApp(db, storage, process.env.SECURE_COOKIE === 'true');
const server = serve({ fetch: app.fetch, hostname, port }, () => {
  console.log('Home-ERP running at http://' + hostname + ':' + port);
});
const cleanup = () => { void expireDue().catch(() => console.error('Could not run scheduled file cleanup')); };
cleanup();
const timer = setInterval(cleanup, 60 * 60 * 1000);
timer.unref();

function stop() {
  clearInterval(timer);
  server.close(() => client.close());
}
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
