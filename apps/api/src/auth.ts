import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { and, desc, eq, gt, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { Context, MiddlewareHandler } from 'hono';
import { z } from 'zod';
import { auditChange, auditUpdate, signedInUser } from './database.ts';
import type { Actor, Database, Write } from './database.ts';
import { createEmailAuth } from './email-auth.ts';
import { fail } from './errors.ts';
import type { Mailer } from './mail.ts';
import { warehouseFor } from './operations/shared.ts';
import { hashPassword, verifyPassword } from './password.ts';
import { can, capabilities, requireCapability } from './permissions.ts';
import { sessions, users, warehouses } from './schema.ts';
import { body, idInput, passwordInput, passwordMin, usernameInput } from './validation.ts';

export type ApiEnv = { Variables: { actor: Actor; tokenHash: string } };
const cookieName = 'home_erp';
const lifetimeSeconds = 30 * 24 * 60 * 60;
const lockTime = 15 * 60 * 1000;
const lockedMessage = 'Sign-in temporarily locked. Try again in 15 minutes.';
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
const loginInput = z.object({ username: usernameInput, password: z.string().min(1).max(128) });
const changeInput = z.object({ currentPassword: z.string().min(1).max(128), password: passwordInput });
const actAsInput = z.object({ userId: idInput }).strict();
const preferencesInput = z.object({
  language: z.enum(['en', 'zh']).optional(), theme: z.enum(['system', 'light', 'dark']).optional(),
  defaultWarehouseId: idInput.nullable().optional(),
}).strict().refine((input) => input.language || input.theme || input.defaultWarehouseId !== undefined, 'Choose a language, theme or default warehouse');

export function createAuth(db: Database, write: Write, secure: boolean, mailer: Mailer) {
  const cookieOptions = { path: '/', httpOnly: true, secure, sameSite: 'Lax' as const };
  const dummyHash = hashPassword(randomBytes(32).toString('hex'));
  const actorColumns = {
    id: users.id, username: users.username, alias: users.alias, role: users.role,
  };
  const newSession = (context: Context<ApiEnv>, userId: string, time: number) => {
    const token = randomBytes(32).toString('base64url');
    const row = { tokenHash: digest(token), userId, createdAt: time, expiresAt: time + lifetimeSeconds * 1000,
      device: (context.req.header('user-agent') || 'Browser').slice(0, 160) };
    return { token, row };
  };
  const setSessionCookie = (context: Context<ApiEnv>, token: string) => setCookie(context, cookieName, token, { ...cookieOptions, maxAge: lifetimeSeconds });
  // AUTH-08: wrong passwords and wrong email codes both count; 5 in a row lock the account for 15 minutes.
  const recordFailure = async (user: typeof users.$inferSelect, time: number) => {
    const failures = user.lockedUntil ? 1 : user.failures + 1;
    const lockedUntil = failures >= 5 ? time + lockTime : null;
    await db.update(users).set({ failures, lockedUntil }).where(eq(users.id, user.id));
    if (lockedUntil) fail(429, lockedMessage);
  };
  const signIn = new Hono<ApiEnv>().post('/login', async (context) => {
    const input = await body(context, loginInput);
    const time = Date.now();
    const token = await write(async () => {
      const user = await db.select().from(users).where(eq(users.username, input.username)).get();
      if (user?.lockedUntil && user.lockedUntil > time) fail(429, lockedMessage);
      const valid = await verifyPassword(input.password, user?.passwordHash ?? await dummyHash);
      if (!user || !user.active) return null;
      if (!valid) {
        await recordFailure(user, time);
        return null;
      }
      const session = newSession(context, user.id, time);
      await db.batch([
        db.update(users).set({ failures: 0, lockedUntil: null }).where(eq(users.id, user.id)),
        db.insert(sessions).values(session.row),
      ]);
      return session.token;
    });
    if (!token) fail(401, 'Incorrect username or password');
    setSessionCookie(context, token);
    return context.json({ ok: true });
  });
  // AUTH-11 to AUTH-14 (ADR-0011): email binding, code sign-in and password reset by email.
  const email = createEmailAuth(db, write, mailer, { newSession, setSessionCookie, recordFailure, lockedMessage });
  signIn.route('/', email.open);

  const requireAuth: MiddlewareHandler<ApiEnv> = async (context, next) => {
    const token = getCookie(context, cookieName);
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) fail(401, 'Sign in to continue');
    const tokenHash = digest(token);
    const session = await db.select({ ...actorColumns, actingAs: sessions.actingAs }).from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, Date.now()), eq(users.active, true))).get();
    if (!session) fail(401, 'Sign in to continue');
    const { actingAs, ...self } = session;
    let actor: Actor = { ...self, warehouseId: null, warehouseIds: [] };
    if (actingAs && can(actor, 'actAs')) {
      const partner = await db.select(actorColumns).from(users)
        .where(and(eq(users.id, actingAs), eq(users.role, 'partner'), eq(users.active, true))).get();
      if (partner) actor = { ...actor, ...partner, operator: self };
    }
    if (actor.role === 'partner') {
      const homes = await db.select({ id: warehouses.id }).from(warehouses).where(eq(warehouses.partnerId, actor.id));
      actor.warehouseIds = homes.map(home => home.id);
      actor.warehouseId = homes.length === 1 ? homes[0].id : null;
    }
    context.set('actor', actor);
    context.set('tokenHash', tokenHash);
    await next();
  };

  const account = new Hono<ApiEnv>();
  account.get('/me', async (context) => {
    const actor = context.get('actor');
    const preferences = await db.select({ language: users.language, theme: users.theme })
      .from(users).where(eq(users.id, signedInUser(actor).id)).get();
    // INV-09: the default warehouse belongs to the partner, also while an admin acts as them; admins have none.
    const partner = actor.role === 'partner'
      ? await db.select({ defaultWarehouseId: users.defaultWarehouseId }).from(users).where(eq(users.id, actor.id)).get() : undefined;
    return context.json({
      ...actor, ...preferences, defaultWarehouseId: partner?.defaultWarehouseId ?? null,
      capabilities: capabilities(actor), passwordMin, canImport: can(signedInUser(actor), 'records.import'),
    });
  });
  account.post('/act-as', async (context) => {
    const { userId } = await body(context, actAsInput);
    const self = signedInUser(context.get('actor'));
    requireCapability(self, 'actAs');
    await write(async () => {
      const partner = await db.select({ id: users.id }).from(users).innerJoin(warehouses, eq(warehouses.partnerId, users.id))
        .where(and(eq(users.id, userId), eq(users.role, 'partner'), eq(users.active, true))).get();
      if (!partner) fail(404, 'Partner not found');
      await db.batch([
        db.update(sessions).set({ actingAs: partner.id }).where(eq(sessions.tokenHash, context.get('tokenHash'))),
        auditChange(db, self, 'user', partner.id, 'actAs'),
      ]);
    });
    return context.json({ ok: true });
  });
  account.delete('/act-as', async (context) => {
    const actor = context.get('actor');
    if (!actor.operator) return context.json({ ok: true });
    await write(() => db.batch([
      db.update(sessions).set({ actingAs: null }).where(eq(sessions.tokenHash, context.get('tokenHash'))),
      auditChange(db, signedInUser(actor), 'user', actor.id, 'stopActing'),
    ]));
    return context.json({ ok: true });
  });
  account.patch('/preferences', async (context) => {
    const input = await body(context, preferencesInput);
    const actor = signedInUser(context.get('actor'));
    // INV-09: only partners set a default warehouse, and it must be one of theirs.
    if (input.defaultWarehouseId) {
      if (actor.role !== 'partner') fail(403, 'Only partners have a default warehouse');
      await warehouseFor(db, actor, input.defaultWarehouseId);
    }
    await write(async () => {
      const before = await db.select().from(users).where(eq(users.id, actor.id)).get() ?? {};
      await db.batch([
        db.update(users).set(input).where(eq(users.id, actor.id)),
        auditUpdate(db, actor, 'user', actor.id, 'setPreferences', before, input),
      ]);
    });
    return context.json({ ok: true });
  });
  account.post('/logout', async (context) => {
    await write(() => db.delete(sessions).where(eq(sessions.tokenHash, context.get('tokenHash'))).run());
    deleteCookie(context, cookieName, cookieOptions);
    return context.json({ ok: true });
  });
  account.get('/sessions', async (context) => {
    const active = await db.select().from(sessions)
      .where(and(eq(sessions.userId, signedInUser(context.get('actor')).id), gt(sessions.expiresAt, Date.now())))
      .orderBy(desc(sessions.createdAt));
    return context.json(active.map((session) => ({
      id: session.tokenHash, device: session.device, createdAt: session.createdAt,
      current: session.tokenHash === context.get('tokenHash'),
    })));
  });
  account.delete('/sessions/:id', async (context) => {
    const actor = signedInUser(context.get('actor'));
    const id = context.req.param('id');
    if (!/^[a-f0-9]{64}$/.test(id)) fail(404, 'Session not found');
    await write(() => db.delete(sessions).where(and(eq(sessions.userId, actor.id), eq(sessions.tokenHash, id))).run());
    if (id === context.get('tokenHash')) deleteCookie(context, cookieName, cookieOptions);
    return context.json({ ok: true });
  });
  account.post('/password', async (context) => {
    const { currentPassword, password } = await body(context, changeInput);
    const actor = signedInUser(context.get('actor'));
    const tokenHash = context.get('tokenHash');
    await write(async () => {
      const user = await db.select().from(users).where(eq(users.id, actor.id)).get();
      if (!user || !await verifyPassword(currentPassword, user.passwordHash)) fail(400, 'Incorrect current password');
      await db.batch([
        db.update(users).set({ passwordHash: await hashPassword(password), failures: 0, lockedUntil: null }).where(eq(users.id, actor.id)),
        db.delete(sessions).where(and(eq(sessions.userId, actor.id), ne(sessions.tokenHash, tokenHash))),
        auditChange(db, actor, 'user', actor.id, 'changePassword'),
      ]);
    });
    return context.json({ ok: true });
  });
  account.route('/', email.account);
  return { signIn, requireAuth, account };
}

export async function createOwner(db: Database, usernameValue: string, passwordValue: string) {
  const username = usernameInput.parse(usernameValue);
  const password = passwordInput.parse(passwordValue);
  if (await db.select({ id: users.id }).from(users).limit(1).get()) fail(409, 'An account already exists. Sign in to manage accounts.');
  const id = idInput.parse(randomUUID());
  await db.batch([
    db.insert(users).values({ id, username, alias: 'Owner', role: 'superAdmin', passwordHash: await hashPassword(password) }),
    auditChange(db, null, 'user', id, 'createOwner'),
  ]);
}
