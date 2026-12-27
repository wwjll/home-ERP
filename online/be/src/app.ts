import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { ZodError } from 'zod';
import { createAuth } from './auth.ts';
import type { ApiEnv } from './auth.ts';
import { createBackups } from './backups.ts';
import type { BackupStore } from './backups.ts';
import { writeQueue } from './database.ts';
import type { Database } from './database.ts';
import { createDatabaseViewer } from './database-viewer.ts';
import { fail } from './errors.ts';
import type { FileStore } from './file-store.ts';
import { createFiles } from './files.ts';
import { mailerFromEnv } from './mail.ts';
import type { Mailer } from './mail.ts';
import { createTransactions } from './operations/transactions.ts';
import { createOperations } from './operations.ts';
import { createOrderFields } from './order-fields.ts';

export function createApp(db: Database, storage: FileStore, secureCookie = false, mailer: Mailer = mailerFromEnv(),
  backupStore?: BackupStore) {
  const write = writeQueue();
  const { signIn, requireAuth, account } = createAuth(db, write, secureCookie, mailer);
  const operations = createOperations(db, write);
  const { app: fileRoutes, fileCap } = createFiles(db, write, storage);
  const { app: backupRoutes, tick: backupTick } = createBackups(db, write, fileCap, backupStore);
  const app = new Hono<ApiEnv>();
  app.use('*', secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"], baseUri: ["'self'"], frameAncestors: ["'none'"],
      formAction: ["'self'"], objectSrc: ["'none'"], imgSrc: ["'self'", 'blob:', 'data:'],
      frameSrc: ["'self'", 'blob:'], // OUT-06, FILE-10: PDF previews use a temporary blob URL.
      // ADR-0009: Mapbox Standard decodes its 3D landmark models with WebAssembly; JavaScript eval stays blocked.
      scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
      // UI-07: the overview map loads Mapbox styles, tiles and geocoding results (ADR-0009).
      connectSrc: ["'self'", 'https://api.mapbox.com', 'https://*.tiles.mapbox.com', 'https://events.mapbox.com'],
    },
  }));
  app.use('/api/*', async (context, next) => {
    context.header('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(context.req.method)) {
      const origin = context.req.header('origin');
      const host = new URL(context.req.url).host;
      const allowedOrigin = origin && URL.canParse(origin) && new URL(origin).host === host;
      if ((origin && !allowedOrigin) || context.req.header('sec-fetch-site') === 'cross-site') fail(403, 'Cross-origin requests are not allowed');
    }
    await next();
  });
  app.use('/api/*', async (context, next) => {
    if (context.req.method === 'POST' && ['/api/files', '/api/transactions/payments'].includes(context.req.path)) return next();
    return bodyLimit({ maxSize: 131072, onError: () => fail(413, 'Request body too large') })(context, next);
  });
  app.get('/api/health', (context) => context.json({ ok: true }));
  app.route('/api/auth', signIn);
  app.use('/api/*', requireAuth);
  app.route('/api/auth', account);
  // ADR-0009: the public Mapbox token (pk.*) comes from MAPBOX_TOKEN; without it the overview shows no map.
  app.get('/api/map', (context) => context.json({ token: process.env.MAPBOX_TOKEN || null }));
  app.route('/api', createDatabaseViewer(db));
  app.route('/api', operations);
  app.route('/api/transactions', createTransactions(db, write, storage));
  app.route('/api', createOrderFields(db, write));
  app.route('/api', fileRoutes);
  app.route('/api', backupRoutes);
  app.all('/api/*', (context) => context.json({ error: 'Endpoint not found' }, 404));

  // Local bookmarks and email links keep their hash across this redirect.
  // An isolated API must opt in to its own Vite port.
  app.on('GET', ['/', '/index.html', '/online', '/online/', '/online/index.html'], (context) => {
    const target = new URL(context.req.url);
    if (!['localhost', '127.0.0.1'].includes(target.hostname)) return context.notFound();
    const port = Number(process.env.VITE_PORT || (target.port === '3000' ? 5174 : 0));
    if (!Number.isInteger(port) || port < 1 || port > 65535 || port === Number(target.port)) return context.notFound();
    target.port = String(port);
    target.pathname = '/online/';
    context.header('Cache-Control', 'no-store');
    return context.redirect(target.href, 302);
  });

  app.onError((error, context) => {
    if (error instanceof HTTPException) return context.json({ error: error.message }, error.status);
    if (error instanceof ZodError) {
      const issue = error.issues[0];
      return context.json({ error: issue ? [issue.path.join('.'), issue.message].filter(Boolean).join(': ') : 'Invalid input' }, 400);
    }
    console.error('Request failed', context.req.method, context.req.path, error.name);
    return context.json({ error: 'Unexpected server error' }, 500);
  });
  return { app, backupTick };
}
