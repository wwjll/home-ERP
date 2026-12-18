import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { and, desc, eq, gt, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from './auth.ts';
import { auditChange, auditUpdate, signedInUser } from './database.ts';
import type { Actor, Database, Write } from './database.ts';
import { fail } from './errors.ts';
import { maskEmail } from './mail.ts';
import type { Mail, Mailer } from './mail.ts';
import { hashPassword, verifyPassword } from './password.ts';
import { emailCodes, emailLinks, sessions, users } from './schema.ts';
import { body, passwordInput, usernameInput } from './validation.ts';

type User = typeof users.$inferSelect;
export type SessionTools = {
  newSession(context: Context<ApiEnv>, userId: string, time: number): { token: string; row: typeof sessions.$inferInsert };
  setSessionCookie(context: Context<ApiEnv>, token: string): void;
  recordFailure(user: User, time: number): Promise<void>;
  lockedMessage: string;
};

// ADR-0011: links last 24 hours; codes last 10 minutes, allow 5 tries and can be resent after 60 seconds.
const linkLife = 24 * 60 * 60 * 1000;
const codeLife = 10 * 60 * 1000;
const resendGap = 60 * 1000;
const maxTries = 5;
const wrongCode = 'Incorrect or expired code';
const badLink = 'This link is invalid or has expired';
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const codeDigest = (userId: string, code: string) => digest(userId + ':' + code);
const same = (left: string, right: string) => timingSafeEqual(Buffer.from(left), Buffer.from(right));
const asActor = (user: User): Actor => ({ id: user.id, alias: user.alias, username: user.username, role: user.role, warehouseId: null, warehouseIds: [] });
const logFailure = (error: unknown) => console.error('Email not sent:', error instanceof Error ? error.message : error);

export const emailInput = z.string().trim().toLowerCase().max(254).pipe(z.email());
const identifierInput = z.string().trim().min(1).max(254);
const codeRequestInput = z.object({ identifier: identifierInput, purpose: z.enum(['signIn', 'reset']).default('signIn') }).strict();
const codeSignInInput = z.object({ identifier: identifierInput, code: z.string().regex(/^\d{6}$/, wrongCode), password: passwordInput.optional() }).strict();
const tokenInput = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, badLink) }).strict();
const bindInput = z.object({ email: emailInput, currentPassword: z.string().min(1).max(128) }).strict();

const sign = '\n\n— Home-ERP';
const codeMail = (to: string, code: string, purpose: 'signIn' | 'reset'): Mail => purpose === 'reset' ? {
  to, subject: `Home-ERP 重置密码验证码 ${code} / password reset code`,
  text: `你的 Home-ERP 重置密码验证码是 ${code}，10 分钟内有效。如果不是你本人操作，请忽略这封邮件，你的密码不会改变。\n\n` +
    `Your Home-ERP password reset code is ${code}. It expires in 10 minutes. If you did not ask for it, ignore this email; your password stays the same.` + sign,
} : {
  to, subject: `Home-ERP 登录验证码 ${code} / sign-in code`,
  text: `你的 Home-ERP 登录验证码是 ${code}，10 分钟内有效。如果不是你本人操作，请忽略这封邮件。\n\n` +
    `Your Home-ERP sign-in code is ${code}. It expires in 10 minutes. If you did not ask for it, ignore this email.` + sign,
};
const linkMail = (to: string, alias: string, link: string): Mail => ({
  to, subject: '确认你的 Home-ERP 登录邮箱 / Confirm your Home-ERP email',
  text: `${alias}，请在 24 小时内打开下面的链接，确认用这个邮箱登录 Home-ERP：\n${link}\n\n` +
    `${alias}, open this link within 24 hours to confirm this email for signing in to Home-ERP:\n${link}\n\n` +
    '如果不是你本人操作，请忽略这封邮件。 If you did not ask for this, ignore this email.' + sign,
});
const noticeMail = (to: string, alias: string, next: string): Mail => ({
  to, subject: 'Home-ERP 登录邮箱已更改 / Your Home-ERP email was changed',
  text: `${alias}，你的 Home-ERP 登录邮箱已改为 ${maskEmail(next)}，这个地址不再用于登录。如果不是你本人操作，请立即联系管理员。\n\n` +
    `${alias}, your Home-ERP sign-in email was changed to ${maskEmail(next)}; this address is no longer used. If you did not do this, contact an admin now.` + sign,
});

export function createEmailAuth(db: Database, write: Write, mailer: Mailer, tools: SessionTools) {
  const findUser = (identifier: string) => {
    if (identifier.includes('@')) return db.select().from(users).where(eq(users.email, identifier.toLowerCase())).get();
    const username = usernameInput.safeParse(identifier);
    return username.success ? db.select().from(users).where(eq(users.username, username.data)).get() : Promise.resolve(undefined);
  };
  const validLink = async (token: string) => {
    const found = await db.select({ link: emailLinks, user: users }).from(emailLinks).innerJoin(users, eq(emailLinks.userId, users.id))
      .where(and(eq(emailLinks.tokenHash, digest(token)), gt(emailLinks.expiresAt, Date.now()), eq(users.active, true))).get();
    if (!found) fail(404, badLink);
    return found;
  };

  // Reachable without a session: sign-in methods, codes and the verification link page.
  const open = new Hono<ApiEnv>();
  open.get('/methods', (context) => context.json({ emailCode: mailer.enabled }));
  // AUTH-13: the reply never shows whether the account exists, has an email or is throttled; the mail goes out in the background.
  open.post('/code', async (context) => {
    const input = await body(context, codeRequestInput);
    if (!mailer.enabled) fail(503, 'Email sign-in is not available');
    const time = Date.now();
    const mail = await write(async () => {
      const user = await findUser(input.identifier);
      if (!user?.active || !user.email || (user.lockedUntil && user.lockedUntil > time)) return null;
      const current = await db.select().from(emailCodes).where(eq(emailCodes.userId, user.id)).get();
      if (current && current.sentAt > time - resendGap) return null;
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      const row = { userId: user.id, codeHash: codeDigest(user.id, code), sentAt: time, expiresAt: time + codeLife, attempts: 0 };
      await db.insert(emailCodes).values(row).onConflictDoUpdate({ target: emailCodes.userId, set: row });
      return codeMail(user.email, code, input.purpose);
    });
    if (mail) mailer.send(mail).catch(logFailure);
    return context.json({ ok: true });
  });
  // AUTH-13 and AUTH-14: a correct code signs in; with a password it also resets the password and signs out other devices.
  open.post('/code/sign-in', async (context) => {
    const input = await body(context, codeSignInInput);
    const time = Date.now();
    const token = await write(async () => {
      const user = await findUser(input.identifier);
      if (user?.lockedUntil && user.lockedUntil > time) fail(429, tools.lockedMessage);
      const saved = user?.active && user.email ? await db.select().from(emailCodes).where(eq(emailCodes.userId, user.id)).get() : undefined;
      if (!user || !saved || saved.expiresAt <= time) fail(401, wrongCode);
      if (!same(saved.codeHash, codeDigest(user.id, input.code))) {
        const attempts = saved.attempts + 1;
        if (attempts >= maxTries) await db.delete(emailCodes).where(eq(emailCodes.userId, user.id));
        else await db.update(emailCodes).set({ attempts }).where(eq(emailCodes.userId, user.id));
        await tools.recordFailure(user, time);
        fail(401, wrongCode);
      }
      const session = tools.newSession(context, user.id, time);
      const reset = input.password !== undefined;
      const passwordHash = reset ? await hashPassword(input.password!) : undefined;
      await db.batch([
        db.delete(emailCodes).where(eq(emailCodes.userId, user.id)),
        db.update(users).set({ failures: 0, lockedUntil: null, ...(passwordHash ? { passwordHash } : {}) }).where(eq(users.id, user.id)),
        ...(reset ? [db.delete(sessions).where(eq(sessions.userId, user.id))] : []),
        db.insert(sessions).values(session.row),
        auditChange(db, asActor(user), 'user', user.id, reset ? 'resetPasswordByEmail' : 'signInWithCode', { email: user.email }),
      ]);
      return session.token;
    });
    tools.setSessionCookie(context, token);
    return context.json({ ok: true });
  });
  // AUTH-11 (ADR-0011): the link page shows the address first and binds only on Confirm, so link scanners cannot bind it.
  open.post('/email/check', async (context) => {
    const { token } = await body(context, tokenInput);
    const { link, user } = await validLink(token);
    return context.json({ email: link.email, alias: user.alias, username: user.username });
  });
  open.post('/email/confirm', async (context) => {
    const { token } = await body(context, tokenInput);
    const result = await write(async () => {
      const { link, user } = await validLink(token);
      const taken = await db.select({ id: users.id }).from(users).where(and(eq(users.email, link.email), ne(users.id, user.id))).get();
      if (taken) fail(409, 'Another account already uses this email');
      await db.batch([
        db.update(users).set({ email: link.email }).where(eq(users.id, user.id)),
        db.delete(emailLinks).where(eq(emailLinks.userId, user.id)),
        db.delete(emailCodes).where(eq(emailCodes.userId, user.id)),
        auditUpdate(db, asActor(user), 'user', user.id, user.email ? 'changeEmail' : 'bindEmail', { email: user.email }, { email: link.email }),
      ]);
      return { previous: user.email, email: link.email, alias: user.alias };
    });
    // AUTH-12: the old address hears about the change.
    if (result.previous && result.previous !== result.email) mailer.send(noticeMail(result.previous, result.alias, result.email)).catch(logFailure);
    return context.json({ email: result.email });
  });

  // Signed-in routes for the user's own email; an admin acting as a partner manages their own address.
  const account = new Hono<ApiEnv>();
  account.get('/email', async (context) => {
    const me = signedInUser(context.get('actor'));
    const row = await db.select({ email: users.email }).from(users).where(eq(users.id, me.id)).get();
    const pending = await db.select({ email: emailLinks.email, expiresAt: emailLinks.expiresAt }).from(emailLinks)
      .where(and(eq(emailLinks.userId, me.id), gt(emailLinks.expiresAt, Date.now()))).orderBy(desc(emailLinks.createdAt)).get();
    return context.json({ enabled: mailer.enabled, email: row?.email ?? null, pending: pending ?? null });
  });
  // AUTH-11 and AUTH-12: binding or changing needs the current password; the address is bound only when the link is confirmed.
  account.post('/email', async (context) => {
    const input = await body(context, bindInput);
    if (!mailer.enabled) fail(503, 'Email sending is not configured');
    const me = signedInUser(context.get('actor'));
    const time = Date.now();
    const token = randomBytes(32).toString('base64url');
    const user = await write(async () => {
      const user = await db.select().from(users).where(eq(users.id, me.id)).get();
      if (!user || !await verifyPassword(input.currentPassword, user.passwordHash)) fail(400, 'Incorrect current password');
      if (user.email === input.email) fail(409, 'This is already your sign-in email');
      if (await db.select({ id: users.id }).from(users).where(and(eq(users.email, input.email), ne(users.id, user.id))).get()) {
        fail(409, 'Another account already uses this email');
      }
      const last = await db.select({ createdAt: emailLinks.createdAt }).from(emailLinks).where(eq(emailLinks.userId, user.id))
        .orderBy(desc(emailLinks.createdAt)).get();
      if (last && last.createdAt > time - resendGap) fail(429, 'Wait a minute before sending another link');
      await db.batch([
        db.delete(emailLinks).where(eq(emailLinks.userId, user.id)),
        db.insert(emailLinks).values({ tokenHash: digest(token), userId: user.id, email: input.email, createdAt: time, expiresAt: time + linkLife }),
      ]);
      return user;
    });
    const base = (process.env.APP_URL || new URL(context.req.url).origin).replace(/\/+$/, '');
    try {
      await mailer.send(linkMail(input.email, user.alias, `${base}/#confirm-email/${token}`));
    } catch (error) {
      logFailure(error);
      await write(() => db.delete(emailLinks).where(eq(emailLinks.tokenHash, digest(token))).run());
      fail(502, 'The email could not be sent. Try again later.');
    }
    return context.json({ ok: true });
  });
  account.delete('/email/pending', async (context) => {
    const me = signedInUser(context.get('actor'));
    await write(() => db.delete(emailLinks).where(eq(emailLinks.userId, me.id)).run());
    return context.json({ ok: true });
  });
  return { open, account };
}
