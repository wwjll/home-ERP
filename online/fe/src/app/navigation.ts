import type { Actor, Person, OrderFieldDefinition } from '../data/types'
import { T } from '../i18n/preferences'

type NavItem = [key: string, icon: string, label: () => string, group: string, capability?: string]
export const pages: NavItem[] = [
  ['overview', 'grid', () => T('总览', 'Overview'), 'workspace'],
  ['inventory', 'box', () => T('库存', 'Inventory'), 'workspace'],
  ['catalog', 'tag', () => T('产品', 'Catalog'), 'workspace'],
  ['orders', 'truck', () => T('工单', 'Outbound'), 'workspace'],
  ['tasks', 'tasks', () => T('任务', 'Tasks'), 'money'],
  ['requests', 'receipt', () => T('核销', 'Requests'), 'money'],
  ['people', 'users', () => T('账户', 'Accounts'), 'admin'],
  ['files', 'db', () => T('文件', 'Files'), 'admin'],
  ['audit', 'history', () => T('日志', 'Log'), 'admin', 'audit.read'],
  ['database', 'db', () => T('数据库', 'Database'), 'admin', 'database.read'],
  ['settings', 'settings', () => T('设置', 'Settings'), 'settings'],
];
export const sections: [string, () => string][] = [
  ['workspace', () => T('工作台', 'Workspace')],
  ['money', () => T('任务与核销', 'Tasks and requests')],
  ['admin', () => T('管理', 'Administration')],
];
export const admin = (actor: Actor) => actor.role !== 'partner';
export const can = (actor: Actor, capability: string) => Boolean(actor.capabilities?.includes(capability));
// Partners may add and delete their own warehouse's columns once the owner approves the admin flow.
const partnerColumns = false;
export const manageColumns = (actor: Actor) => admin(actor) || (partnerColumns && Boolean(actor.warehouseIds?.length));
export const fieldName = (definition: OrderFieldDefinition) => T(definition.nameZh || definition.name, definition.name);
// BKP-05: partners open Files for its Backup tab only, to download their own data.
export const visiblePage = (actor: Actor, [key, , , group, capability]: NavItem) => (group !== 'admin' || admin(actor) || key === 'files') && (!capability || can(actor, capability));
export const allowed = (actor: Actor, page: string) => pages.some((entry) => entry[0] === page && visiblePage(actor, entry));
// PTN-03: the floating "act as a partner" control appears on workspace pages only.
export const actingPage = (key: string) => ['workspace', 'money'].includes(pages.find(([name]) => name === key)?.[3] ?? '');
export const actablePartners = (people: Person[]) => people.filter((person) => person.role === 'partner' && person.active && person.warehouses.length);
export const pageName = (key: string) => pages.find(([name]) => name === key)?.[2]() ?? key;
