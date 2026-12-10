import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { ZodError } from 'zod';
import { createAuth } from './auth.ts';
import type { ApiEnv } from './auth.ts';
import { writeQueue } from './database.ts';
import type { Database } from './database.ts';
import { createDatabaseViewer } from './database-viewer.ts';
import { fail } from './errors.ts';
import type { FileStore } from './file-store.ts';
import { createFiles } from './files.ts';
import { createOperations } from './operations.ts';
import { createOrderFields } from './order-fields.ts';

export function createApp(db: Database, storage: FileStore, secureCookie = false) {
  const write = writeQueue();
  const { signIn, requireAuth, account } = createAuth(db, write, secureCookie);
  const operations = createOperations(db, write);
  const { app: fileRoutes, expireDue } = createFiles(db, write, storage);
  const app = new Hono<ApiEnv>();
  app.use('*', secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"], baseUri: ["'self'"], frameAncestors: ["'none'"],
      formAction: ["'self'"], objectSrc: ["'none'"], imgSrc: ["'self'", 'blob:'],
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
    if (context.req.method === 'POST' && context.req.path === '/api/files') return next();
    return bodyLimit({ maxSize: 131072, onError: () => fail(413, 'Request body too large') })(context, next);
  });
  app.get('/api/health', (context) => context.json({ ok: true }));
  app.route('/api/auth', signIn);
  app.use('/api/*', requireAuth);
  app.route('/api/auth', account);
  app.route('/api', createDatabaseViewer(db));
  app.route('/api', operations);
  app.route('/api', createOrderFields(db, write));
  app.route('/api', fileRoutes);
  app.all('/api/*', (context) => context.json({ error: 'Endpoint not found' }, 404));
  const noCache = (_path: string, context: Context) => context.header('Cache-Control', 'no-cache');
  const webPackage = createRequire(new URL('../../web/package.json', import.meta.url));
  const tabulatorRoot = join(dirname(webPackage.resolve('tabulator-tables')), '..');
  app.use('/vendor/tabulator/*', serveStatic({
    root: tabulatorRoot,
    rewriteRequestPath: (path) => path.slice('/vendor/tabulator'.length),
    onFound: noCache,
  }));
  const webRoot = fileURLToPath(new URL('../../web/public', import.meta.url));
  app.use('*', serveStatic({ root: webRoot, onFound: noCache }));
  app.onError((error, context) => {
    if (error instanceof HTTPException) return context.json({ error: error.message }, error.status);
    if (error instanceof ZodError) {
      const issue = error.issues[0];
      return context.json({ error: issue ? [issue.path.join('.'), issue.message].filter(Boolean).join(': ') : 'Invalid input' }, 400);
    }
    console.error('Request failed', context.req.method, context.req.path, error.name);
    return context.json({ error: 'Unexpected server error' }, 500);
  });
  return { app, expireDue };
}
