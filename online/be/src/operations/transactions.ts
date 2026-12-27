import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, getTableColumns, inArray } from 'drizzle-orm';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { attachment, downloadAttachment, fileLimit } from '../attachments.ts';
import type { ApiEnv } from '../auth.ts';
import { auditChange, auditUpdate, isAdmin, type Actor, type Database, type Write } from '../database.ts';
import { fail } from '../errors.ts';
import type { FileStore } from '../file-store.ts';
import { cashEntries, partnerAccounts, payments, products, users } from '../schema.ts';
import { body, idInput, optionalText } from '../validation.ts';
import { accountQueries, centsInput, currencyInput, postCash, requireAccount, summary } from './cash.ts';
import { requireAdmin } from './shared.ts';

const opening = z.object({
  partnerId: idInput, currency: currencyInput, openingCents: z.number().int().min(-999_999_999_999).max(999_999_999_999).default(0),
  priorSettledCents: z.number().int().min(0).max(999_999_999_999).default(0),
  productIds: z.array(idInput).default([]),
  notes: optionalText(1000), confirmed: z.literal(true),
}).strict();
const approval = z.object({ side: z.enum(['company', 'partner']), confirmed: z.literal(true) }).strict();

function scope(actor: Actor, partnerId: string) {
  if (!isAdmin(actor) && actor.id !== partnerId) fail(404, 'Partner not found');
}
async function paymentFor(db: Database, actor: Actor, id: string) {
  const payment = await db.select().from(payments).where(eq(payments.id, id)).get();
  if (!payment || (!isAdmin(actor) && payment.partnerId !== actor.id)) fail(404, 'Payment not found');
  return payment;
}

export function createTransactions(db: Database, write: Write, storage: FileStore) {
  const app = new Hono<ApiEnv>();
  app.get('/', async context => {
    const actor = context.get('actor');
    const partners = await db.select({ id: users.id, alias: users.alias }).from(users)
      .where(and(eq(users.role, 'partner'), isAdmin(actor) ? undefined : eq(users.id, actor.id))).orderBy(users.alias, users.id);
    const partnerId = idInput.optional().parse(context.req.query('partnerId')) ?? partners[0]?.id;
    if (!partnerId) return context.json({ partners, account: null, payments: [], entries: [] });
    scope(actor, partnerId);
    const { storageKey: _key, ...visible } = getTableColumns(payments);
    const [account, cash, stock, transfers, history] = await db.batch([
      ...accountQueries(db, partnerId),
      db.select(visible).from(payments).where(eq(payments.partnerId, partnerId)).orderBy(desc(payments.createdAt)),
      db.select().from(cashEntries).where(eq(cashEntries.partnerId, partnerId)).orderBy(asc(cashEntries.sequence)),
    ]);
    const sign = isAdmin(actor) ? -1 : 1;
    let balanceCents = 0;
    const entries = history.map(entry => {
      const deltaCents = sign * entry.deltaCents;
      balanceCents += deltaCents;
      return { ...entry, deltaCents, balanceCents };
    }).reverse();
    return context.json({ partners, account: summary(actor, partnerId, account, cash, stock), payments: transfers, entries });
  });

  app.post('/open', async context => {
    const actor = context.get('actor');
    requireAdmin(actor);
    const { partnerId, currency, openingCents, priorSettledCents, productIds, notes } = await body(context, opening);
    const deltaCents = openingCents - priorSettledCents;
    if (deltaCents < -999_999_999_999) fail(400, 'Opening balance out of range');
    if (new Set(productIds).size !== productIds.length) fail(400, 'Duplicate linked product');
    await write(async () => {
      const partner = await db.select().from(users).where(and(eq(users.id, partnerId), eq(users.role, 'partner'))).get();
      if (!partner) fail(404, 'Partner not found');
      if (await db.select().from(partnerAccounts).where(eq(partnerAccounts.partnerId, partnerId)).get()) fail(409, 'Account already open');
      // Snapshot catalog labels for the opening agreement, independently of stock and warehouse ownership.
      const linkedProducts = productIds.length ? await db.select({
        id: products.id, code: products.code, category: products.category, categoryZh: products.categoryZh,
      }).from(products).where(inArray(products.id, productIds)).orderBy(products.code) : [];
      if (linkedProducts.length !== productIds.length) fail(400, 'Unknown linked product');
      const account = { partnerId, currency, createdBy: actor.id, createdAt: Date.now() };
      await db.batch([
        db.insert(partnerAccounts).values(account),
        auditChange(db, actor, 'partnerAccount', partnerId, 'create', account),
        ...postCash(db, actor, { partnerId, source: 'opening:' + partnerId, kind: 'opening', deltaCents,
          details: { notes, linkedProducts, openingCents, priorSettledCents } }),
      ]);
    });
    return context.json({ ok: true }, 201);
  });

  app.post('/payments', bodyLimit({ maxSize: fileLimit + 65536, onError: () => fail(413, 'File must be at most 10 MB') }), async context => {
    const actor = context.get('actor');
    const form = await context.req.formData().catch(() => fail(400, 'Expected payment form'));
    const partnerId = idInput.parse(form.get('partnerId'));
    scope(actor, partnerId);
    const currency = currencyInput.parse(form.get('currency'));
    const amountCents = z.string().regex(/^\d+$/).transform(Number).pipe(centsInput).parse(form.get('amountCents'));
    const paymentDate = z.iso.date().parse(form.get('paymentDate'));
    const notes = optionalText(1000).parse(form.get('notes') ?? '');
    const blob = form.get('file');
    const proof = blob === null ? undefined : await attachment(blob);
    const id = randomUUID();
    await write(async () => {
      await requireAccount(db, partnerId, currency);
      const row = { id, partnerId, amountCents, paymentDate, notes, createdAt: Date.now(), createdBy: actor.operator?.id ?? actor.id,
        proofName: proof?.name, proofSize: proof?.bytes.length, contentType: proof?.contentType };
      const storageKey = proof ? await storage.put(id, proof.bytes, proof.contentType) : null;
      try {
        await db.batch([
          db.insert(payments).values({ ...row, storageKey }),
          auditChange(db, actor, 'payment', id, 'create', row),
        ]);
      } catch (error) {
        if (storageKey) await storage.delete(storageKey).catch(() => console.error('Unable to remove uncommitted proof', id));
        throw error;
      }
    });
    return context.json({ id }, 201);
  });

  app.post('/payments/:id/confirm', async context => {
    const actor = context.get('actor');
    const { side } = await body(context, approval);
    const id = idInput.parse(context.req.param('id'));
    const company = isAdmin(actor);
    if (actor.operator || side !== (company ? 'company' : 'partner')) fail(403, 'Confirm from your own account');
    const posted = await write(async () => {
      const payment = await paymentFor(db, actor, id);
      if ((company ? payment.companyAt : payment.partnerAt) !== null) fail(409, 'Payment already confirmed');
      const changes = company ? { companyAt: Date.now(), companyBy: actor.id } : { partnerAt: Date.now() };
      const complete = (company ? payment.partnerAt : payment.companyAt) !== null;
      await db.batch([
        db.update(payments).set(changes).where(eq(payments.id, id)),
        auditUpdate(db, actor, 'payment', id, company ? 'confirmCompany' : 'confirmPartner', payment, changes),
        ...(complete ? postCash(db, actor, {
          partnerId: payment.partnerId, source: 'payment:' + id, paymentId: id, deltaCents: payment.amountCents,
          kind: 'payment', details: { notes: payment.notes },
        }) : []),
      ]);
      return complete;
    });
    return context.json({ posted });
  });

  app.get('/payments/:id/proof', async context => {
    const { storageKey, proofName, contentType } = await paymentFor(db, context.get('actor'), idInput.parse(context.req.param('id')));
    if (!storageKey || !proofName || !contentType) fail(404, 'Payment proof unavailable');
    return downloadAttachment(storage, { storageKey, name: proofName, contentType });
  });
  return app;
}
