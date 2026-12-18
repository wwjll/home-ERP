import type { Actor, UserRole } from './database.ts';
import { fail } from './errors.ts';

const grants = {
  superAdmin: ['accounts.admins', 'accounts.edit', 'products.edit', 'warehouses.edit', 'orders.editCompleted', 'actAs', 'records.import', 'database.read', 'audit.read'],
  admin: ['accounts.edit', 'products.edit', 'orders.editCompleted', 'actAs'],
  partner: [],
} as const satisfies Record<UserRole, readonly string[]>;

export type Capability = (typeof grants)[keyof typeof grants][number];

export const capabilities = (actor: Actor): readonly Capability[] => grants[actor.role];
export const can = (actor: Actor, capability: Capability) => capabilities(actor).includes(capability);
export function requireCapability(actor: Actor, capability: Capability) {
  if (!can(actor, capability)) fail(403, 'You do not have permission for this action');
}
