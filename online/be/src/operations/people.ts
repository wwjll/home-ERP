import { randomUUID } from 'node:crypto';
import { and, eq, ne, sql } from 'drizzle-orm';
import { Hono } from 'hono';
import { z } from 'zod';
import type { ApiEnv } from '../auth.ts';
import { homeInput, homeName } from '../address.ts';
import { auditChange, auditUpdate } from '../database.ts';
import type { Database, Write } from '../database.ts';
import { fail } from '../errors.ts';
import { hashPassword } from '../password.ts';
import { can, requireCapability } from '../permissions.ts';
import { emailCodes, emailLinks, sessions, users, warehouses } from '../schema.ts';
import { body, passwordInput, required, usernameInput } from '../validation.ts';
import { homeRow, requireAdmin } from './shared.ts';

const peopleInput = z.discriminatedUnion('role', [
  z.object({ role: z.literal('admin'), alias: required(80), username: usernameInput, password: passwordInput }),
  z.object({
    role: z.literal('partner'), alias: required(80), username: usernameInput, password: passwordInput,
    warehouses: z.array(homeInput).min(1).max(10),
  }),
]);

const profileInput = z.object({ alias: required(80) }).strict();

export function createPeopleRoutes(db: Database, write: Write) {
  const app = new Hono<ApiEnv>();
  app.get('/people', async (context) => {
    requireAdmin(context.get('actor'));
    const people = await db.select({
      id: users.id, alias: users.alias, username: users.username, role: users.role, active: users.active, email: users.email,
    }).from(users).orderBy(users.alias);
    const homes = await db.select().from(warehouses).orderBy(warehouses.name);
    return context.json(people.map(person => {
      const owned = homes.filter(home => home.partnerId === person.id);
      const single = owned.length === 1 ? owned[0] : null;
      return { ...person, warehouses: owned, warehouse: single?.name ?? null, location: single?.location ?? null };
    }));
  });
  app.post('/people', async (context) => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const input = await body(context, peopleInput);
    if (input.role === 'admin' && !can(actor, 'accounts.admins')) fail(403, 'Only the owner can create an administrator');
    const id = randomUUID();
    await write(async () => {
      if (await db.select({ id: users.id }).from(users).where(eq(users.username, input.username)).get()) fail(409, 'Username already exists');
      const passwordHash = await hashPassword(input.password);
      const statements = [];
      if (input.role === 'partner') {
        const taken: string[] = [];
        for (const home of input.warehouses) {
          const warehouseId = randomUUID();
          const row = homeRow(input.alias, home, taken);
          taken.push(row.name);
          statements.push(db.insert(warehouses).values({ id: warehouseId, ...row, partnerId: id }),
            auditChange(db, actor, 'warehouse', warehouseId, 'create', row));
        }
      }
      await db.batch([
        db.insert(users).values({ id, username: input.username, alias: input.alias, role: input.role, passwordHash }),
        ...statements, auditChange(db, actor, 'user', id, 'create', { username: input.username, role: input.role }),
      ]);
    });
    return context.json({ id }, 201);
  });
  app.patch('/people/:id', async (context) => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const id = context.req.param('id');
    const input = await body(context, z.union([
      z.object({ password: passwordInput }).strict(), z.object({ active: z.boolean() }).strict(), profileInput,
    ]));
    await write(async () => {
      const target = await db.select().from(users).where(eq(users.id, id)).get();
      if (!target) fail(404, 'Account not found');
      if (!('password' in input) && !('active' in input)) {
        requireCapability(actor, 'accounts.edit');
        if (target.role !== 'partner' && !can(actor, 'accounts.admins')) fail(403, 'You cannot edit this account');
        const statements = [];
        if (input.alias !== target.alias) {
          const taken = await db.select({ id: users.id }).from(users)
            .where(and(sql`lower(${users.alias}) = lower(${input.alias})`, ne(users.id, target.id))).get();
          if (taken) fail(409, 'Another account already uses that alias');
          statements.push(db.update(users).set({ alias: input.alias }).where(eq(users.id, target.id)),
            auditUpdate(db, actor, 'user', target.id, 'edit', target, { alias: input.alias }));
          const homes = await db.select().from(warehouses).where(eq(warehouses.partnerId, target.id)).orderBy(warehouses.name);
          const names: string[] = [];
          for (const home of homes.filter((row) => row.city)) {
            const name = homeName(input.alias, home.city, names);
            names.push(name);
            if (name !== home.name) {
              statements.push(db.update(warehouses).set({ name }).where(eq(warehouses.id, home.id)),
                auditUpdate(db, actor, 'warehouse', home.id, 'edit', home, { name }));
            }
          }
        }
        const [first, ...rest] = statements;
        if (first) await db.batch([first, ...rest]);
        return;
      }
      if (target.id === actor.id || target.role === 'superAdmin' || (target.role === 'admin' && !can(actor, 'accounts.admins'))) {
        fail(403, 'You cannot manage this account here');
      }
      const changes = 'password' in input ? { passwordHash: await hashPassword(input.password), failures: 0, lockedUntil: null } : input;
      await db.batch([
        db.update(users).set(changes).where(eq(users.id, target.id)),
        db.delete(sessions).where(eq(sessions.userId, target.id)),
        auditChange(db, actor, 'user', target.id, 'password' in input ? 'resetPassword' : input.active ? 'activate' : 'deactivate'),
      ]);
    });
    return context.json({ ok: true });
  });
  // AUTH-15: admins who may edit an account can remove its email (lost mailbox) but never add or change one.
  app.delete('/people/:id/email', async (context) => {
    const actor = context.get('actor');
    requireCapability(actor, 'accounts.edit');
    const id = context.req.param('id');
    await write(async () => {
      const target = await db.select().from(users).where(eq(users.id, id)).get();
      if (!target) fail(404, 'Account not found');
      if (target.role !== 'partner' && !can(actor, 'accounts.admins')) fail(403, 'You cannot edit this account');
      if (!target.email) return;
      await db.batch([
        db.update(users).set({ email: null }).where(eq(users.id, target.id)),
        db.delete(emailLinks).where(eq(emailLinks.userId, target.id)),
        db.delete(emailCodes).where(eq(emailCodes.userId, target.id)),
        auditUpdate(db, actor, 'user', target.id, 'removeEmail', { email: target.email }, { email: null }),
      ]);
    });
    return context.json({ ok: true });
  });
  return app;
}
