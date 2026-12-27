import type { Actor, Person, OrderFieldDefinition } from '../data/types'
import { T } from '../i18n/preferences'

type NavItem = [key: string, icon: string, label: () => string, group: string, capability?: string]
export const pages: NavItem[] = [
  ['overview', 'grid', () => T('总览', 'Overview'), 'workspace'],
  ['inventory', 'box', () => T('库存', 'Inventory'), 'workspace'],
  ['catalog', 'tag', () => T('产品', 'Catalog'), 'workspace'],
  ['orders', 'truck', () => T('工单', 'Outbound'), 'workspace'],
  ['settlements', 'wallet', () => T('结算', 'Settlements'), 'finance'],
  ['statistics', 'chart', () => T('统计', 'Statistics'), 'finance'],
  ['people', 'users', () => T('账户', 'Accounts'), 'admin'],
  ['files', 'db', () => T('文件', 'Files'), 'admin'],
  ['audit', 'history', () => T('日志', 'Log'), 'admin', 'audit.read'],
  ['database', 'db', () => T('数据库', 'Database'), 'admin', 'database.read'],
  ['settings', 'settings', () => T('设置', 'Settings'), 'settings'],
];
export const sections: [string, () => string][] = [
  ['workspace', () => T('工作台', 'Workspace')],
  ['finance', () => T('财务', 'Finance')],
  ['admin', () => T('管理', 'Administration')],
];
export const admin = (actor: Actor) => actor.role !== 'partner';
export const can = (actor: Actor, capability: string) => Boolean(actor.capabilities?.includes(capability));
// Partners may add and delete their own warehouse's columns once the owner approves the admin flow.
const partnerColumns = false;
export const manageColumns = (actor: Actor) => admin(actor) || (partnerColumns && Boolean(actor.warehouseIds?.length));
export const fieldName = (definition: OrderFieldDefinition) => T(definition.nameZh || definition.name, definition.name);
// BKP-05: partners see backup times only.
export const visiblePage = (actor: Actor, [key, , , group, capability]: NavItem) => (group !== 'admin' || admin(actor) || key === 'files') && (!capability || can(actor, capability));
export const allowed = (actor: Actor, page: string) => pages.some((entry) => entry[0] === page && visiblePage(actor, entry));
// PTN-03: the floating "act as a partner" control appears in Workspace and Finance.
export const actingPage = (key: string) => pages.some(([name, , , group]) => name === key && (group === 'workspace' || group === 'finance'));
export const actablePartners = (people: Person[]) => people.filter((person) => person.role === 'partner' && person.active && person.warehouses.length);
export const pageName = (key: string) => pages.find(([name]) => name === key)?.[2]() ?? key;

export type PageSection = { id: string; label: () => string; page?: boolean; onRepeat?: () => void }
export type PageMenu = { sections: PageSection[] }

// Keep page filters in both the parent and section links.
export function sectionRoute(hash: string) {
  const [page, raw] = hash.split('/')
  const params = new URLSearchParams(raw)
  const section = params.get('section')
  params.delete('section')
  const filters = params.size ? '/' + params : ''
  const base = page + filters
  const opening = page === '#settlements' && section === 'opening'
  return { base, filters, section, opening, href: (id: string) => base + (params.size ? '&' : '/') + 'section=' + encodeURIComponent(id) }
}

export function reveal(target: HTMLElement, repeat = false) {
  const fold = target.closest('details')
  const block = fold ?? target.closest<HTMLElement>('.card') ?? target
  const heading = block.querySelector<HTMLElement>(':scope > summary, :scope > h2') ?? target
  const previous = document.querySelector('[data-nav-target]')
  previous?.removeAttribute('data-nav-target')
  if (fold) fold.open = !(repeat && previous === heading && fold.open)
  const focus = fold && !fold.open ? heading : target
  focus.focus({ preventScroll: true })
  block.scrollIntoView({ block: 'start' })
  // Reapply after scroll layout so selecting the same heading restarts its pulse.
  heading.setAttribute('data-nav-target', '')
}
