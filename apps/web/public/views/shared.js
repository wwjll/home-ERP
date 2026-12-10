import { ic } from '../icons.js';
import { T, locale } from '../preferences.js';

export const pages = [
  ['overview', 'grid', () => T('总览', 'Overview'), 'workspace'],
  ['inventory', 'box', () => T('库存', 'Inventory'), 'workspace'],
  ['catalog', 'tag', () => T('产品', 'Catalog'), 'workspace'],
  ['orders', 'truck', () => T('工单', 'Outbound orders'), 'workspace'],
  ['tasks', 'tasks', () => T('任务', 'Tasks'), 'money'],
  ['requests', 'receipt', () => T('报销/核销', 'Requests'), 'money'],
  ['settlement', 'wallet', () => T('结算', 'Settlement'), 'money'],
  ['people', 'users', () => T('账户', 'Accounts'), 'admin'],
  ['files', 'db', () => T('文件', 'Files'), 'admin'],
  ['audit', 'history', () => T('审计日志', 'Audit log'), 'admin'],
  ['database', 'db', () => T('数据库表', 'Database tables'), 'admin', 'database.read'],
  ['settings', 'settings', () => T('设置', 'Settings'), 'settings'],
];
export const sections = [
  ['workspace', () => T('工作台', 'Workspace')],
  ['money', () => T('任务与结算', 'Tasks and money')],
  ['admin', () => T('管理', 'Administration')],
];
export const kinds = { orders: 'outboundOrder', tasks: 'task', requests: 'request' };
export const kindIcons = { outboundOrder: 'truck', task: 'tasks', request: 'receipt' };
export const finalStates = new Set(['completed', 'approved', 'rejected', 'cancelled', 'withdrawn']);
export const admin = (actor) => actor.role !== 'partner';
export const can = (actor, capability) => Boolean(actor.capabilities?.includes(capability));
// Partners may add and delete their own warehouse's columns once the owner approves the admin flow.
const partnerColumns = false;
export const manageColumns = (actor) => admin(actor) || (partnerColumns && Boolean(actor.warehouseIds?.length));
export const editing = { columns: false };
export const fieldName = (definition) => T(definition.nameZh || definition.name, definition.name);
export const visiblePage = (actor, [, , , group, capability]) => (group !== 'admin' || admin(actor)) && (!capability || can(actor, capability));
export const allowed = (actor, page) => pages.some((entry) => entry[0] === page && visiblePage(actor, entry));
export const pageName = (key) => pages.find(([name]) => name === key)?.[2]() ?? key;

const labels = {
  draft: ['草稿', 'Draft'], submitted: ['已提交', 'Submitted'], completed: ['已完成', 'Completed'], cancelled: ['已取消', 'Cancelled'],
  assigned: ['已指派', 'Assigned'], inProgress: ['进行中', 'In progress'], approved: ['已通过', 'Approved'], rejected: ['已驳回', 'Rejected'],
  withdrawn: ['已撤回', 'Withdrawn'], stored: ['已上传', 'Stored'], expired: ['已过期', 'Expired'], deleted: ['已删除', 'Deleted'],
  return: ['退货', 'Return'], transfer: ['转运', 'Transfer'], purchase: ['采购', 'Purchase'], other: ['其他', 'Other'],
  outboundOrder: ['工单', 'Outbound order'], task: ['任务', 'Task'], request: ['报销/核销', 'Request'],
  reimbursement: ['报销', 'Reimbursement'], workClaim: ['核销', 'Work claim'],
  superAdmin: ['超级管理员', 'Super admin'], admin: ['管理员', 'Admin'], partner: ['合作伙伴', 'Partner'],
  label: ['面单', 'Label'], evidence: ['凭证', 'Evidence'], web: ['网页', 'Web'], system: ['系统', 'System'],
  create: ['创建', 'Create'], edit: ['编辑', 'Edit'], submit: ['提交', 'Submit'], recall: ['撤回到草稿', 'Recall'],
  actAs: ['开始代操作', 'Start acting as'], stopActing: ['结束代操作', 'Stop acting as'],
  complete: ['完成', 'Complete'], cancel: ['取消', 'Cancel'], start: ['开始', 'Start'], approve: ['通过', 'Approve'],
  reject: ['驳回', 'Reject'], withdraw: ['撤回', 'Withdraw'], receive: ['收货', 'Receive'], process: ['处理', 'Process'],
  setCustomField: ['修改自定义列', 'Set custom field'], setPreferences: ['修改偏好', 'Set preferences'], delete: ['删除', 'Delete'],
  changePassword: ['修改密码', 'Change password'], resetPassword: ['重置密码', 'Reset password'],
  activate: ['启用', 'Activate'], deactivate: ['停用', 'Deactivate'], createOwner: ['创建所有者', 'Create owner'],
  user: ['用户', 'User'], warehouse: ['仓库', 'Warehouse'], product: ['产品', 'Product'], receipt: ['收货记录', 'Receipt'],
  stock: ['库存', 'Stock'], stockLine: ['库存明细', 'Stock line'], orderField: ['自定义列', 'Custom column'], file: ['文件', 'File'],
  pending: ['待处理', 'Pending'], available: ['可用', 'Available'], boxed: ['已装箱', 'Boxed'], shipped: ['已发货', 'Shipped'],
  disposed: ['已报废', 'Disposed'], imported: ['补录', 'Imported'],
};
export const tones = {
  submitted: 'pending', assigned: 'allocated', inProgress: 'allocated', completed: 'available', approved: 'available',
  rejected: 'hold', cancelled: 'hold', stored: 'available', expired: 'pending', deleted: 'hold', active: 'available', inactive: 'hold',
};
export const actionNames = {
  submit: ['提交', 'Submit'], complete: ['确认完成', 'Complete order'], recall: ['撤回到草稿', 'Recall to draft'],
  start: ['开始任务', 'Start task'], approve: ['通过', 'Approve'], reject: ['驳回', 'Reject'], cancel: ['取消', 'Cancel'], withdraw: ['撤回', 'Withdraw'],
};
export const actionTones = { submit: 'primary', complete: 'primary', start: 'primary', approve: 'primary', reject: 'danger', cancel: 'danger' };

export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
export const label = (key) => labels[key] ? T(...labels[key]) : key ? key[0].toUpperCase() + key.slice(1) : '—';
export const date = (epoch) => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(epoch);
export const time = (epoch) => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(epoch);
export function isoDate(epoch = Date.now()) {
  const value = new Date(epoch);
  return new Date(epoch - value.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
const symbols = { CNY: '¥', USD: 'US$', CAD: 'C$', USDT: 'USDT ' };
export const money = (cents, currency) => (symbols[currency] ?? currency + ' ') +
  (cents / 100).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const lookup = (rows) => Object.fromEntries(rows.map((row) => [row.id, row]));
const hue = (text = '') => [...text].reduce((sum, char) => sum + char.codePointAt(0), 0) % 8;
export const avatar = (name, size = '') => `<span class="avatar av-${hue(name)} ${size}" aria-hidden="true">${esc([...String(name).trim()][0]?.toUpperCase() || '?')}</span>`;
export const pill = (state, text = label(state)) => `<span class="pill ${tones[state] || ''}">${esc(text)}</span>`;
export const tag = (text) => `<span class="pill nodot">${esc(text)}</span>`;
export const page = (title, body, options = {}) => ({ title, body, ...options });
export const card = (title, html, extra = '') => `<section class="card">${title ? `<div class="card-h"><h2>${esc(title)}</h2>${extra}</div>` : ''}${html}</section>`;
export const fold = (title, html, icon = 'plus') => `<details class="card fold"><summary><span class="fold-ic">${ic(icon, 15)}</span>
  <span class="grow">${esc(title)}</span><span class="fold-chev">${ic('chevD', 15)}</span></summary><div class="fold-b">${html}</div></details>`;
export const sectionHead = (title, extra = '') => `<div class="sec-h"><h2>${esc(title)}</h2>${extra}</div>`;
export const empty = (text, icon = 'box') => `<div class="card empty"><span class="tile">${ic(icon, 18)}</span><span>${esc(text)}</span></div>`;
export const field = (name, key, attrs = '', value = '') => `<label class="field"><span class="lbl">${esc(name)}</span><input class="input" name="${key}" ${attrs} value="${esc(value)}"></label>`;
export const notes = (value = '') => `<label class="field"><span class="lbl">${T('备注', 'Notes')}</span><textarea class="input" name="notes" maxlength="4000">${esc(value)}</textarea></label>`;
const tip = (key, html) => `<button type="button" class="tip" aria-label="${T('说明', 'Details')}" aria-describedby="tip-${key}">${ic('info', 14)}<span class="tip-body" id="tip-${key}" role="tooltip">${html}</span></button>`;
export function choose(name, key, choices, value, required = true, help = '') {
  const options = choices.map(([id, text]) => `<option value="${esc(id)}"${id === value ? ' selected' : ''}>${esc(text)}</option>`).join('');
  return `<label class="field"><span class="lbl">${esc(name)}${help ? tip(key, help) : ''}</span><select class="input" name="${key}" ${required ? 'required' : ''}>${options}</select></label>`;
}
export const send = (text) => `<div class="form-foot"><button type="submit" class="btn primary">${esc(text)}</button></div>`;
export const form = (key, fields, attrs = '') => `<form class="form" data-form="${key}" ${attrs}><div class="form-error" role="alert" hidden></div>${fields}</form>`;
export const inline = (html) => `<div class="inline-fields">${html}</div>`;
export const stack = (html) => `<div class="stack">${html}</div>`;
export function table(cols, rows, emptyText = T('暂无记录。', 'No records yet.'), numeric = [], totals) {
  if (!rows.length) return empty(emptyText);
  const numbers = new Set(numeric);
  const cell = (index) => numbers.has(index) ? ' class="num"' : '';
  const headers = cols.map((col, index) => `<th scope="col"${cell(index)}>${typeof col === 'object' ? col.html : esc(col)}</th>`).join('');
  const body = rows.map((row) => {
    const cells = (row.cells ?? row).map((value, index) => `<td${cell(index)}>${value}</td>`).join('');
    return `<tr${row.href ? ` class="tap" data-href="${esc(row.href)}"` : ''}${row.attrs ? ' ' + row.attrs : ''}>${cells}</tr>`;
  }).join('');
  const footer = totals ? `<tfoot><tr><th scope="row">${totals[0]}</th>${totals.slice(1).map((value, i) => `<td${cell(i + 1)}>${value}</td>`).join('')}</tr></tfoot>` : '';
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${headers}</tr></thead><tbody>${body}</tbody>${footer}</table></div>`;
}
export const link = (url) => url && /^https?:\/\//i.test(url)
  ? `<a class="link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ic('link', 13)}${T('打开参考', 'Open reference')}</a>` : '—';
export const filterValues = (raw = '') => Object.fromEntries(new URLSearchParams(raw));
export const noMatch = (key) => `<div class="card empty flat" data-filter-empty="${key}" hidden>${T('没有符合筛选条件的记录。', 'Nothing matches these filters.')}</div>`;
export function filterToolbar({ target, values, fields, flags = [], scopes = [], placeholder, count = false }) {
  const menuItem = (attrs, text, icon) => `<button class="mm-item" type="button" role="menuitem" ${attrs}><span class="fm-text">${esc(text)}</span>${ic(icon, 14)}</button>`;
  const flagItem = ([key, name]) => `<label class="mm-item fm-flag" role="menuitemcheckbox" data-flag-label="${key}">
    <input type="checkbox" data-filter-flag="${key}"${values[key] === 'yes' ? ' checked' : ''}><span class="fm-text">${esc(name)}</span></label>`;
  const menu = `<div class="filter-menu" role="menu" hidden><div class="fm-panel" data-panel="root">
    <span class="fm-head">${T('按字段筛选', 'Filter by field')}</span>${fields.map(([key, name]) => menuItem(`data-action="filter-open" data-key="${key}"`, name, 'chevR')).join('')}
    ${flags.length ? '<div class="mm-sep"></div>' + flags.map(flagItem).join('') : ''}</div>` +
    fields.map(([key, name, options]) => `<div class="fm-panel" data-panel="${key}" data-label="${esc(name)}" hidden>
    <button class="mm-item fm-back" type="button" data-action="filter-open" data-key="root">${ic('chevL', 14)}<span class="fm-text">${esc(name)}</span></button><div class="mm-sep"></div>
    <div class="fm-opts">${options.map(([value, text]) => menuItem(`data-action="filter-set" data-key="${key}" data-value="${esc(value)}"`, text, 'check')).join('')}</div></div>`).join('') + '</div>';
  const fallback = scopes[0]?.[0] ?? '';
  const scope = scopes.some(([value]) => value === values.scope) ? values.scope : fallback;
  const seg = scopes.length ? `<div class="seg" role="group" aria-label="${T('范围', 'Scope')}">${scopes
    .map(([value, text]) => `<button type="button" data-action="filter-set" data-key="scope" data-value="${value}">${esc(text)}</button>`).join('')}</div>` : '';
  const keys = [...fields, ...flags].map(([key]) => key);
  const hidden = [...keys.map((key) => [key, values[key] || '']), ...(scopes.length ? [['scope', scope]] : [])]
    .map(([key, value]) => `<input type="hidden" name="${key}" value="${esc(value)}">`).join('');
  return `<form class="filter-bar" data-form="list-filter" data-page="${target}" data-keys="${keys.join(',')}" data-scope="${fallback}"><div class="fb-row">
    <label class="fb-search">${ic('search', 14)}<input class="input" type="search" name="q" maxlength="100" autocomplete="off"
      placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" value="${esc(values.q || '')}"></label>
    <div class="fb-add"><button class="btn" type="button" data-action="filter-menu" aria-haspopup="menu" aria-expanded="false">${ic('sliders', 14)}${T('筛选', 'Filter')}<span class="fb-n" data-filter-n hidden></span></button>${menu}</div>
    ${count ? '<span class="c3 t-sm fb-count" data-filter-count></span>' : ''}${seg}</div><div class="fb-chips" data-filter-chips hidden></div>${hidden}</form>`;
}
export const warehouse = (rows, actor) => choose(T('仓库', 'Warehouse'), 'warehouseId', [...(rows.length > 1 ? [['', T('请选择仓库', 'Select a warehouse')]] : []), ...rows.map((row) => [row.id, row.name])], rows.length === 1 ? rows[0].id : '');
export const categoryName = (row) => (row.category || row.categoryZh) ? T(row.categoryZh || '待补中文名', row.category || 'English name pending') : '';
export const product = (rows, value) => choose(T('产品', 'Product'), 'productId', rows.map((row) => [row.id, [row.code, categoryName(row)].filter(Boolean).join(' · ')]), value);
export const currency = () => choose(T('币种', 'Currency'), 'currency', ['CAD', 'USD', 'CNY', 'USDT'].map((code) => [code, code]));
export const quantity = (value = 1) => field(T('数量', 'Quantity'), 'quantity', 'type="number" min="1" max="100000" required inputmode="numeric"', value);
export const button = (action, text, id = '', attrs = '', tone = '') =>
  `<button class="btn sm ${tone}" type="button" data-action="${action}" data-id="${esc(id)}" ${attrs}>${esc(text)}</button>`;
export const productCell = (row) => row ? `<div class="cell-2"><span class="bold mono">${esc(row.code)}</span>${categoryName(row) ? `<span class="c3 t-xs">${esc(categoryName(row))}</span>` : ''}</div>` : '—';
export const checkbox = (key, text, checked = false) => `<label class="checkline"><input type="checkbox" name="${key}" value="1"${checked ? ' checked' : ''}> ${esc(text)}</label>`;
export const yesNo = (value, tone = 'available', note = '') => `<span class="yn"><span class="pill ${value ? tone : ''}">${value ? T('是', 'Yes') : T('否', 'No')}</span>${note}</span>`;
export const importField = (actor) => actor.canImport ? field(T('补录：原始日期（选填）', 'Import: original date (optional)'), 'importedAt', `type="date" max="${isoDate()}"`) : '';
export const importedTag = (row) => row.imported ? ' ' + tag(label('imported')) : '';
export const passwordAttrs = (actor) => `type="password" required minlength="${actor.passwordMin ?? 8}" autocomplete="new-password"`;
export const editButton = (dialog) => `<button class="icon-btn row-edit" type="button" data-action="open-dialog" data-dialog="${esc(dialog)}"
  title="${T('编辑', 'Edit')}" aria-label="${T('编辑', 'Edit')}">${ic('pencil', 14)}</button>`;
export const editDialog = (dialog, formKey, id, title, fields) => `<dialog class="modal" data-dialog="${esc(dialog)}">${form(formKey, `<h2>${esc(title)}</h2>${fields}
  <div class="form-foot"><button type="button" class="btn" data-action="close-dialog">${T('取消', 'Cancel')}</button>
  <button type="submit" class="btn primary">${T('保存', 'Save')}</button></div>`, `data-id="${esc(id)}"`)}</dialog>`;

export function stockBar(parts) {
  const total = parts.reduce((sum, [, value]) => sum + value, 0);
  if (!total) return '<div class="stack-bar"></div>';
  return `<div class="stack-bar">${parts.filter(([, value]) => value > 0).map(([tone, value]) => `<i class="bg-${tone}" data-w="${(value / total * 100).toFixed(2)}"></i>`).join('')}</div>`;
}
export function totals(rows) {
  const sum = (key) => rows.reduce((total, row) => total + row[key], 0);
  return { onHand: sum('onHand'), pending: sum('pending'), boxed: sum('boxed'), available: sum('available') };
}
