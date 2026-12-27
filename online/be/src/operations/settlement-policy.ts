import { eq } from 'drizzle-orm';
import { isAdmin, type Actor, type Database } from '../database.ts';
import { fail } from '../errors.ts';
import { settlementSheets } from '../schema.ts';
import { requireAdmin, requirePartner } from './shared.ts';

type Sheet = typeof settlementSheets.$inferSelect;
export type SheetAction = 'complete' | 'reopen' | 'request-edit' | 'decline' | 'reverse';

export async function currentSheet(db: Database, actor: Actor, id: string, revision: number) {
  const sheet = await db.select().from(settlementSheets).where(eq(settlementSheets.id, id)).get();
  if (!sheet || (!isAdmin(actor) && !actor.warehouseIds.includes(sheet.warehouseId))) fail(404, 'Settlement sheet not found');
  if (sheet.reversedAt !== null || sheet.revision !== revision) fail(409, 'Settlement sheet changed');
  return sheet;
}

export function requireEditor(actor: Actor, sheet: Sheet) {
  if (sheet.completedAt !== null) fail(isAdmin(actor) ? 409 : 403, 'Reopen the sheet before editing');
}

// FIN-04: requesting an edit never unlocks the sheet. Acting admins are partners.
export function transition(actor: Actor, sheet: Sheet, action: SheetAction) {
  const clearRequest = { editRequestedAt: null, editRequestedBy: null };
  const completed = sheet.completedAt !== null;
  const requested = sheet.editRequestedAt !== null;
  if (action === 'reverse') {
    if (completed) requireAdmin(actor);
    return { reversedAt: Date.now(), reversedBy: actor.id, ...clearRequest };
  }
  if (action === 'request-edit') {
    requirePartner(actor);
    if (!completed || requested) fail(409, 'Cannot request another edit');
    return { editRequestedAt: Date.now(), editRequestedBy: actor.id };
  }
  requireAdmin(actor);
  if (action === 'complete') {
    if (completed) fail(409, 'Already completed');
    return { completedAt: Date.now(), completedBy: actor.id };
  }
  if (!completed) fail(409, 'Sheet is not completed');
  if (action === 'decline') {
    if (!requested) fail(409, 'No edit request');
    return clearRequest;
  }
  return { completedAt: null, completedBy: null, ...clearRequest };
}
