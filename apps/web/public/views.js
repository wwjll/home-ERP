import { api } from './client.js';
import { ic } from './icons.js';
import { T, locale, preferences } from './preferences.js';

const pages = [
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
const sections = [
  ['workspace', () => T('工作台', 'Workspace')],
  ['money', () => T('任务与结算', 'Tasks and money')],
  ['admin', () => T('管理', 'Administration')],
];
const kinds = { orders: 'outboundOrder', tasks: 'task', requests: 'request' };
const kindIcons = { outboundOrder: 'truck', task: 'tasks', request: 'receipt' };
const finalStates = new Set(['completed', 'approved', 'rejected', 'cancelled', 'withdrawn']);
const admin = (actor) => actor.role !== 'partner';
const can = (actor, capability) => Boolean(actor.capabilities?.includes(capability));
// Partners may add and delete their own warehouse's columns once the owner approves the admin flow.
const partnerColumns = false;
const manageColumns = (actor) => admin(actor) || (partnerColumns && Boolean(actor.warehouseIds?.length));
const editing = { columns: false };
const fieldName = (definition) => T(definition.nameZh || definition.name, definition.name);
const visiblePage = (actor, [, , , group, capability]) => (group !== 'admin' || admin(actor)) && (!capability || can(actor, capability));
const allowed = (actor, page) => pages.some((entry) => entry[0] === page && visiblePage(actor, entry));
const pageName = (key) => pages.find(([name]) => name === key)?.[2]() ?? key;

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
const tones = {
  submitted: 'pending', assigned: 'allocated', inProgress: 'allocated', completed: 'available', approved: 'available',
  rejected: 'hold', cancelled: 'hold', stored: 'available', expired: 'pending', deleted: 'hold', active: 'available', inactive: 'hold',
};
const actionNames = {
  submit: ['提交', 'Submit'], complete: ['确认完成', 'Complete order'], recall: ['撤回到草稿', 'Recall to draft'],
  start: ['开始任务', 'Start task'], approve: ['通过', 'Approve'], reject: ['驳回', 'Reject'], cancel: ['取消', 'Cancel'], withdraw: ['撤回', 'Withdraw'],
};
const actionTones = { submit: 'primary', complete: 'primary', start: 'primary', approve: 'primary', reject: 'danger', cancel: 'danger' };

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const label = (key) => labels[key] ? T(...labels[key]) : key ? key[0].toUpperCase() + key.slice(1) : '—';
const date = (epoch) => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium' }).format(epoch);
const time = (epoch) => new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'short' }).format(epoch);
function isoDate(epoch = Date.now()) {
  const value = new Date(epoch);
  return new Date(epoch - value.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
const symbols = { CNY: '¥', USD: 'US$', CAD: 'C$', USDT: 'USDT ' };
const money = (cents, currency) => (symbols[currency] ?? currency + ' ') +
  (cents / 100).toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lookup = (rows) => Object.fromEntries(rows.map((row) => [row.id, row]));
const hue = (text = '') => [...text].reduce((sum, char) => sum + char.codePointAt(0), 0) % 8;
const avatar = (name, size = '') => `<span class="avatar av-${hue(name)} ${size}" aria-hidden="true">${esc([...String(name).trim()][0]?.toUpperCase() || '?')}</span>`;
const pill = (state, text = label(state)) => `<span class="pill ${tones[state] || ''}">${esc(text)}</span>`;
const tag = (text) => `<span class="pill nodot">${esc(text)}</span>`;
const page = (title, body, options = {}) => ({ title, body, ...options });
const card = (title, html, extra = '') => `<section class="card">${title ? `<div class="card-h"><h2>${esc(title)}</h2>${extra}</div>` : ''}${html}</section>`;
const fold = (title, html, icon = 'plus') => `<details class="card fold"><summary><span class="fold-ic">${ic(icon, 15)}</span>
  <span class="grow">${esc(title)}</span><span class="fold-chev">${ic('chevD', 15)}</span></summary><div class="fold-b">${html}</div></details>`;
const sectionHead = (title, extra = '') => `<div class="sec-h"><h2>${esc(title)}</h2>${extra}</div>`;
const empty = (text, icon = 'box') => `<div class="card empty"><span class="tile">${ic(icon, 18)}</span><span>${esc(text)}</span></div>`;
const field = (name, key, attrs = '', value = '') => `<label class="field"><span class="lbl">${esc(name)}</span><input class="input" name="${key}" ${attrs} value="${esc(value)}"></label>`;
const notes = (value = '') => `<label class="field"><span class="lbl">${T('备注', 'Notes')}</span><textarea class="input" name="notes" maxlength="4000">${esc(value)}</textarea></label>`;
const tip = (key, html) => `<button type="button" class="tip" aria-label="${T('说明', 'Details')}" aria-describedby="tip-${key}">${ic('info', 14)}<span class="tip-body" id="tip-${key}" role="tooltip">${html}</span></button>`;
function choose(name, key, choices, value, required = true, help = '') {
  const options = choices.map(([id, text]) => `<option value="${esc(id)}"${id === value ? ' selected' : ''}>${esc(text)}</option>`).join('');
  return `<label class="field"><span class="lbl">${esc(name)}${help ? tip(key, help) : ''}</span><select class="input" name="${key}" ${required ? 'required' : ''}>${options}</select></label>`;
}
const send = (text) => `<div class="form-foot"><button type="submit" class="btn primary">${esc(text)}</button></div>`;
const form = (key, fields, attrs = '') => `<form class="form" data-form="${key}" ${attrs}><div class="form-error" role="alert" hidden></div>${fields}</form>`;
const inline = (html) => `<div class="inline-fields">${html}</div>`;
const stack = (html) => `<div class="stack">${html}</div>`;
function table(cols, rows, emptyText = T('暂无记录。', 'No records yet.'), numeric = [], totals) {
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
const link = (url) => url && /^https?:\/\//i.test(url)
  ? `<a class="link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ic('link', 13)}${T('打开参考', 'Open reference')}</a>` : '—';
const filterValues = (raw = '') => Object.fromEntries(new URLSearchParams(raw));
const noMatch = (key) => `<div class="card empty flat" data-filter-empty="${key}" hidden>${T('没有符合筛选条件的记录。', 'Nothing matches these filters.')}</div>`;
function filterToolbar({ target, values, fields, flags = [], scopes = [], placeholder, count = false }) {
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
const warehouse = (rows, actor) => choose(T('仓库', 'Warehouse'), 'warehouseId', [...(rows.length > 1 ? [['', T('请选择仓库', 'Select a warehouse')]] : []), ...rows.map((row) => [row.id, row.name])], rows.length === 1 ? rows[0].id : '');
const categoryName = (row) => (row.category || row.categoryZh) ? T(row.categoryZh || '待补中文名', row.category || 'English name pending') : '';
const product = (rows, value) => choose(T('产品', 'Product'), 'productId', rows.map((row) => [row.id, [row.code, categoryName(row)].filter(Boolean).join(' · ')]), value);
const currency = () => choose(T('币种', 'Currency'), 'currency', ['CAD', 'USD', 'CNY', 'USDT'].map((code) => [code, code]));
const quantity = (value = 1) => field(T('数量', 'Quantity'), 'quantity', 'type="number" min="1" max="100000" required inputmode="numeric"', value);
const button = (action, text, id = '', attrs = '', tone = '') =>
  `<button class="btn sm ${tone}" type="button" data-action="${action}" data-id="${esc(id)}" ${attrs}>${esc(text)}</button>`;
const productCell = (row) => row ? `<div class="cell-2"><span class="bold mono">${esc(row.code)}</span>${categoryName(row) ? `<span class="c3 t-xs">${esc(categoryName(row))}</span>` : ''}</div>` : '—';
const checkbox = (key, text, checked = false) => `<label class="checkline"><input type="checkbox" name="${key}" value="1"${checked ? ' checked' : ''}> ${esc(text)}</label>`;
const yesNo = (value, tone = 'available', note = '') => `<span class="yn"><span class="pill ${value ? tone : ''}">${value ? T('是', 'Yes') : T('否', 'No')}</span>${note}</span>`;
const importField = (actor) => actor.canImport ? field(T('补录：原始日期（选填）', 'Import: original date (optional)'), 'importedAt', `type="date" max="${isoDate()}"`) : '';
const importedTag = (row) => row.imported ? ' ' + tag(label('imported')) : '';
const passwordAttrs = (actor) => `type="password" required minlength="${actor.passwordMin ?? 8}" autocomplete="new-password"`;
const editButton = (dialog) => `<button class="icon-btn row-edit" type="button" data-action="open-dialog" data-dialog="${esc(dialog)}"
  title="${T('编辑', 'Edit')}" aria-label="${T('编辑', 'Edit')}">${ic('pencil', 14)}</button>`;
const editDialog = (dialog, formKey, id, title, fields) => `<dialog class="modal" data-dialog="${esc(dialog)}">${form(formKey, `<h2>${esc(title)}</h2>${fields}
  <div class="form-foot"><button type="button" class="btn" data-action="close-dialog">${T('取消', 'Cancel')}</button>
  <button type="submit" class="btn primary">${T('保存', 'Save')}</button></div>`, `data-id="${esc(id)}"`)}</dialog>`;

function seg(key, options, current) {
  const buttons = options.map(([value, html, title]) => `<button type="button" class="${value === current ? 'on' : ''}" data-action="pref"
    data-key="${key}" data-value="${value}" aria-pressed="${value === current}"${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`);
  return `<div class="seg" role="group">${buttons.join('')}</div>`;
}
function themeSeg(withText) {
  const options = [['system', 'monitor', T('跟随系统', 'System')], ['light', 'sun', T('浅色', 'Light')], ['dark', 'moon', T('深色', 'Dark')]];
  return seg('theme', options.map(([value, icon, text]) => [value, ic(icon, 14) + (withText ? esc(text) : ''), withText ? '' : text]), preferences().theme);
}
const languageSeg = () => seg('language', [['zh', '中文'], ['en', 'EN']], preferences().language);

function login(message) {
  const fields = field(T('用户名', 'Username'), 'username', 'required autocomplete="username" autocapitalize="none"') +
    field(T('密码', 'Password'), 'password', 'type="password" required autocomplete="current-password"');
  return `<main class="login-page"><div class="login-prefs">${themeSeg(false)}${languageSeg()}</div>
    <section class="login-card"><span class="logo-xl">${ic('warehouse', 22, 2)}</span>
    <div><h1 class="t-title">${T('登录 Home-ERP', 'Sign in to Home-ERP')}</h1><p class="c3 t-sm">${T('家庭仓网络的库存、工单与结算', 'Stock, orders and settlement for home warehouses')}</p></div>
    ${message ? `<div class="form-error" role="alert">${esc(message)}</div>` : ''}
    ${form('login', fields + `<button type="submit" class="btn primary block">${T('登录', 'Sign in')}</button>`)}</section></main>`;
}

function meMenu(actor) {
  const me = actor.operator ?? actor;
  const item = (href, icon, text) => `<a class="mm-item" role="menuitem" href="${href}">${ic(icon, 15)}${esc(text)}</a>`;
  return `<div class="me-menu" role="menu" hidden>
    <div class="mm-head">${avatar(me.alias)}<span class="grow"><span class="bold ell">${esc(me.alias)}</span>
    <span class="t-xs c3 ell">${esc(me.username)} · ${esc(label(me.role))}</span></span></div><div class="mm-sep"></div>
    <div class="mm-row"><span>${ic('sun', 15)}${T('外观', 'Theme')}</span>${themeSeg(false)}</div>
    <div class="mm-row"><span>${ic('globe', 15)}${T('语言', 'Language')}</span>${languageSeg()}</div><div class="mm-sep"></div>
    ${item('#settings/account', 'user', T('我的账户', 'My account'))}${item('#settings', 'settings', T('设置', 'Settings'))}<div class="mm-sep"></div>
    <button class="mm-item" role="menuitem" type="button" data-action="logout">${ic('logout', 15)}${T('退出登录', 'Sign out')}</button></div>`;
}
function shell(actor, active, view, notice) {
  const me = actor.operator ?? actor;
  const nav = (key, icon, name) => `<a class="nav" href="#${key}"${active === key ? ' aria-current="page"' : ''}>${ic(icon)}<span class="ell">${esc(name)}</span></a>`;
  const groups = sections.filter(([group]) => group !== 'admin' || admin(actor)).map(([group, name]) =>
    `<div class="side-sec">${esc(name())}</div>` + pages.filter((entry) => entry[3] === group && visiblePage(actor, entry)).map(([key, icon, name]) => nav(key, icon, name())).join('')).join('');
  const toast = notice ? `<div class="toast-host"><div class="toast${notice.error ? ' err' : ''}" role="status">${esc(notice.text)}</div></div>` : '';
  const side = `<aside class="side"><a class="brand" href="#overview"><span class="brand-mark">${ic('warehouse', 13, 2.2)}</span>Home-ERP</a>
    <nav aria-label="${T('工作区', 'Workspace')}">${groups}</nav>
    <div class="side-foot">${meMenu(actor)}<button class="me${active === 'settings' ? ' on' : ''}" type="button" data-action="me-menu" aria-haspopup="menu" aria-expanded="false">
    ${avatar(me.alias)}<span class="grow"><span class="bold t-sm ell">${esc(me.alias)}</span><span class="t-xs c3 ell">${esc(label(me.role))}</span></span></button></div></aside>`;
  const acting = actor.operator ? `<div class="acting-bar" role="status">${ic('user', 15)}<span class="grow ell">${T('正在代', 'Acting as')} <b>${esc(actor.alias)}</b>${T(' 操作 · 只有该合作伙伴的权限', ' · partner rights only')}</span>
    <button class="btn sm" type="button" data-action="act-stop">${T('返回我的账户', 'Return to my account')}</button></div>` : '';
  return `<div class="desk">${side}<button class="side-scrim" type="button" data-action="menu" aria-label="${T('关闭菜单', 'Close menu')}"></button>
    <div class="dmain">${acting}<header class="dtop"><button class="icon-btn m-menu" type="button" data-action="menu" aria-label="${T('菜单', 'Menu')}">${ic('menu', 18)}</button>
    <h1 class="ell">${esc(view.title)}</h1>${view.top || ''}</header>
    <main class="dbody"><div class="dinner">${view.sub ? `<p class="page-sub">${esc(view.sub)}</p>` : ''}${view.body}</div></main></div>${toast}</div>`;
}

function stockBar(parts) {
  const total = parts.reduce((sum, [, value]) => sum + value, 0);
  if (!total) return '<div class="stack-bar"></div>';
  return `<div class="stack-bar">${parts.filter(([, value]) => value > 0).map(([tone, value]) => `<i class="bg-${tone}" data-w="${(value / total * 100).toFixed(2)}"></i>`).join('')}</div>`;
}
function totals(rows) {
  const sum = (key) => rows.reduce((total, row) => total + row[key], 0);
  return { onHand: sum('onHand'), pending: sum('pending'), boxed: sum('boxed'), available: sum('available') };
}
async function overview(actor) {
  const [stock, warehouses, orders, tasks, requests] = await Promise.all([
    api('/inventory'), api('/warehouses'), api('/records?kind=outboundOrder'), api('/records?kind=task'), api('/records?kind=request'),
  ]);
  const all = totals(stock);
  const open = (rows) => rows.filter((row) => !finalStates.has(row.state));
  const kpis = [
    ['inventory', 'box', T('在库', 'On hand'), all.onHand], ['inventory', 'check', T('可用', 'Available'), all.available],
    ['inventory', 'process', T('待处理', 'Pending'), all.pending], ['inventory', 'truck', T('已装箱', 'Boxed'), all.boxed],
    ['orders', 'truck', T('进行中的工单', 'Open orders'), open(orders).length], ['tasks', 'tasks', T('进行中的任务', 'Open tasks'), open(tasks).length],
    ['requests', 'receipt', T('待审核申请', 'Pending requests'), requests.filter((row) => row.state === 'submitted').length],
  ].map(([key, icon, name, value]) => `<a class="kpi" href="#${key}"><span class="k">${ic(icon, 14)}${esc(name)}</span><b>${value}</b></a>`).join('');
  const pageOf = { outboundOrder: 'orders', task: 'tasks', request: 'requests' };
  const warehouseNames = lookup(warehouses);
  const queue = [...orders, ...tasks, ...requests].filter((row) => row.actions.length).sort((left, right) => right.updatedAt - left.updatedAt).slice(0, 8);
  const queueHtml = queue.length ? `<div class="queue">${queue.map((row) => `<a class="qi" href="#${pageOf[row.kind]}/${row.id}">
    <span class="tile">${ic(kindIcons[row.kind], 15)}</span><span class="grow"><span class="bold ell">${esc(row.title)}</span>
    <span class="t-xs c3 ell">${esc(warehouseNames[row.warehouseId]?.name || '')} · ${time(row.updatedAt)}</span></span>${pill(row.state)}</a>`).join('')}</div>`
    : `<div class="empty flat"><span class="tile">${ic('check', 18)}</span>${T('没有需要你处理的记录。', 'Nothing needs your attention.')}</div>`;
  const cards = warehouses.map((entry) => {
    const sums = totals(stock.filter((row) => row.warehouseId === entry.id));
    const todo = [...open(orders), ...open(tasks)].filter((row) => row.warehouseId === entry.id).length;
    return `<a class="pcard" href="#inventory/warehouse=${esc(entry.id)}"><div class="row">${avatar(entry.name)}<div class="grow"><div class="bold ell">${esc(entry.name)}</div>
      <div class="t-xs c3 ell">${esc(entry.location)}</div></div>${todo ? `<span class="pill accent">${todo} ${T('待办', 'open')}</span>` : ''}</div>
      <div class="pc-num"><b>${sums.onHand}</b><span class="c3 t-sm">${T('在库', 'on hand')}</span></div>
      ${stockBar([['available', sums.available], ['pending', sums.pending], ['allocated', sums.boxed]])}
      <div class="legend"><span><i class="sw bg-available"></i>${T('可用', 'Available')} <b>${sums.available}</b></span>
      <span><i class="sw bg-pending"></i>${T('待处理', 'Pending')} <b>${sums.pending}</b></span>
      <span><i class="sw bg-allocated"></i>${T('已装箱', 'Boxed')} <b>${sums.boxed}</b></span></div></a>`;
  }).join('');
  const setup = admin(actor) && !warehouses.length ? `<div class="banner info">${ic('alert', 16)}<span class="grow">${T('先在“账户”里添加合作伙伴和仓库，再到“产品”添加产品。', 'Add a partner and warehouse under Accounts, then add products in Catalog.')}</span>
    <a class="btn sm" href="#people">${T('去添加', 'Add partner')}</a></div>` : '';
  return page(pageName('overview'), `${setup}<div class="kpis">${kpis}</div><div class="ov-grid"><div class="stack">
    ${sectionHead(admin(actor) ? T('各仓库存', 'Warehouses') : T('我的仓库', 'My warehouse'))}${cards ? `<div class="pgrid">${cards}</div>` : empty(T('还没有仓库。', 'No warehouses yet.'), 'warehouse')}</div>
    <div class="stack">${sectionHead(T('需要处理', 'Needs attention'))}<section class="card">${queueHtml}</section></div></div>`);
}

async function catalog(actor) {
  const rows = await api('/products');
  const productFields = (row = {}) => inline(field(T('编码', 'Code'), 'code', 'required maxlength="48" autocapitalize="characters" spellcheck="false"', row.code) +
    field(T('中文分类（可选）', 'Category in Chinese (optional)'), 'categoryZh', 'maxlength="60"', row.categoryZh ?? '') +
    field(T('英文分类（可选）', 'Category in English (optional)'), 'category', 'maxlength="60"', row.category ?? ''));
  const create = admin(actor) ? fold(T('添加产品', 'Add product'), form('product', productFields() + importField(actor) + send(T('保存产品', 'Save product')))) : '';
  const edit = can(actor, 'products.edit');
  const cells = rows.map((row) => {
    const cells = [`<span class="bold mono">${esc(row.code)}</span>`, categoryName(row) ? tag(categoryName(row)) : '<span class="c3">—</span>',
      row.createdAt ? `<span class="c3 t-sm">${date(row.createdAt)}</span>${importedTag(row)}` : '<span class="c3">—</span>'];
    if (edit) cells.push(editButton('product-' + row.id) + editDialog('product-' + row.id, 'edit-product', row.id, T('编辑产品', 'Edit product'), productFields(row)));
    return cells;
  });
  return page(pageName('catalog'), stack(create + table([T('编码', 'Code'), T('分类', 'Category'), T('创建时间', 'Created'), ...(edit ? [''] : [])],
    cells, T('还没有产品。', 'No products yet.'))),
    { sub: T('一个编码代表一种货（通常是型号，如 F5A+），库存按编码计数。', 'One code is one kind of goods (usually the model, e.g. F5A+); stock is counted per code.') });
}

async function inventory(actor, raw = '') {
  const values = ['shipped', 'all'].includes(raw) ? { scope: raw } : filterValues(raw);
  const [stock, warehouses, products, receipts, lines] = await Promise.all([api('/inventory'), api('/warehouses'), api('/products'),
    api('/receipts'), api('/stock-lines?view=all')]);
  const active = lines.filter((row) => row.status !== 'shipped');
  const warehouseNames = lookup(warehouses);
  const productNames = lookup(products);
  const many = admin(actor) || warehouses.length > 1;
  const types = ['purchase', 'return', 'transfer', 'other'].map((key) => [key, label(key)]);
  const typeHelp = [
    ['purchase', T('新买进的库存：从供应商或商店买来、寄到家庭仓的货。', 'New stock bought from a supplier or store and shipped to the home warehouse.')],
    ['return', T('客户退回的商品，寄到家庭仓。', 'Goods sent back by a customer to the home warehouse.')],
    ['transfer', T('从其他仓库（其他家庭仓或商业仓）调过来的货。', 'Goods moved in from another warehouse (home or commercial).')],
    ['other', T('不属于以上三种，例如样品、赠品或盘点多出的数量；请在备注里写明。', 'Anything else, such as samples, gifts or a count surplus; explain in the notes.')],
  ].map(([key, text]) => `<span class="tip-row"><b>${esc(label(key))}</b>${esc(text)}</span>`).join('') +
    `<span class="tip-foot">${T('所有类型收货后都先计入「待处理」，处理完成后才变成可用。', 'Every type starts as pending and becomes available after processing.')}</span>`;
  const receive = !admin(actor) && warehouses.length && products.length ? fold(T('收货', 'Receive stock'), form('receipt',
    inline(warehouse(warehouses, actor) + product(products) + quantity() + choose(T('类型', 'Type'), 'kind', types, undefined, true, typeHelp)) +
    `<div class="checks">${checkbox('multipleReturns', T('多次退货（这批货之前已被退回过）', 'Multiple returns (these goods were returned before)'))}</div>` +
    notes() + importField(actor) + send(T('记录收货', 'Record receipt'))), 'receive') : '';
  const steps = [['inspect', T('检查机器状况', 'Inspect condition')], ['accessories', T('更换配件', 'Replace accessories')],
    ['label', T('更换标签', 'Replace labels')], ['package', T('包装', 'Package')]];
  const checks = steps.map(([key, name]) => `<label class="checkline"><input type="checkbox" name="steps" value="${key}"> ${esc(name)}</label>`).join('');
  const pendingLines = active.filter((row) => row.status === 'pending');
  const lineOptions = pendingLines.map((row) => `<option value="${esc(row.id)}" data-qty="${row.quantity}">${esc([row.code, ...(many ? [row.warehouse] : []),
    T(`待处理 ${row.quantity}`, `${row.quantity} pending`), date(row.createdAt), ...(row.notes ? [row.notes.slice(0, 30)] : [])].join(' · '))}</option>`).join('');
  const lineSelect = `<label class="field grow"><span class="lbl">${T('库存明细', 'Stock line')}</span><select class="input" name="stockLineId" required>${warehouses.length > 1 ? `<option value="">${T('请选择仓库和库存明细', 'Select a warehouse and stock line')}</option>` : ''}${lineOptions}</select></label>`;
  const firstQuantity = pendingLines[0]?.quantity ?? 1;
  const processStock = !admin(actor) && pendingLines.length ? fold(T('处理待处理库存', 'Process pending stock'), form('processing',
    inline(lineSelect + field(T('转为可用', 'Make available'), 'quantity', `type="number" min="0" max="${firstQuantity}" required inputmode="numeric"`, firstQuantity) +
      field(T('报废（损坏）', 'Dispose (damaged)'), 'disposed', `type="number" min="0" max="${firstQuantity}" required inputmode="numeric"`, 0)) +
    `<div class="field"><span class="lbl">${T('已完成的步骤', 'Completed steps')}</span>
    <div class="checks">${checks}</div></div>` + notes() + importField(actor) + send(T('保存处理结果', 'Save processing'))), 'process') : '';
  const cols = [T('编码', 'Code'), T('在库', 'On hand'), T('待处理', 'Pending'), T('已装箱', 'Boxed'), T('可用', 'Available')];
  const quantities = table(many ? [T('仓库', 'Warehouse'), ...cols] : cols, stock.map((row) => {
    const cells = [productCell(row), row.onHand, row.pending ? `<span class="tone-pending">${row.pending}</span>` : '0',
      row.boxed ? `<span class="tone-allocated">${row.boxed}</span>` : '0', `<b>${row.available}</b>`];
    return { cells: many ? [esc(row.warehouse), ...cells] : cells, attrs: `data-sum data-code="${esc(row.code)}" data-warehouse="${esc(row.warehouseId)}"` };
  }), T('还没有库存记录。', 'No stock recorded.'), many ? [2, 3, 4, 5] : [1, 2, 3, 4]);
  const codes = [...new Set(lines.map((row) => row.code))].sort();
  const filterFields = [
    ['code', T('产品', 'Product'), codes.map((code) => [code, code])],
    ...(many ? [['warehouse', T('仓库', 'Warehouse'), warehouses.map((row) => [row.id, row.name])]] : []),
  ];
  const flagFields = [['available', T('可用', 'Available')], ['boxed', T('已装箱', 'Boxed')],
    ['settled', T('已结算', 'Settled')], ['returns', T('多次退货', 'Multiple returns')]];
  const filterBar = filterToolbar({ target: 'inventory', values, fields: filterFields, flags: flagFields,
    scopes: [['active', T('在库', 'In stock')], ['shipped', T('已发货', 'Shipped')], ['all', T('全部', 'All')]], placeholder: T('搜索编码或备注', 'Search code or notes') });
  const orderLink = (row) => row.recordId ? ` <a class="link t-xs" href="#orders/${esc(row.recordId)}">${esc(row.record || T('工单', 'Order'))}</a>` : '';
  const reason = (row) => ['pending', 'shipped', 'disposed'].includes(row.status) ? ` <span class="c3 t-xs">${esc(label(row.status))}</span>` : '';
  const lineFields = (row) => `<p class="c3 t-sm">${esc([row.code, ...(many ? [row.warehouse] : []), T(`数量 ${row.quantity}`, `Quantity ${row.quantity}`)].join(' · '))}</p>
    <div class="checks">${checkbox('multipleReturns', T('多次退货', 'Multiple returns'), row.multipleReturns)}${admin(actor) ? checkbox('settled', T('已结算', 'Settled'), row.settled) : ''}</div>` + notes(row.notes);
  const lineCols = [T('编码', 'Code'), T('数量', 'Quantity'), T('可用', 'Available'), T('已装箱', 'Boxed'), T('已结算', 'Settled'),
    T('多次退货', 'Multiple returns'), T('备注', 'Notes'), T('入库日期', 'Received'), ''];
  const lineTable = table(many ? [T('仓库', 'Warehouse'), ...lineCols] : lineCols, lines.map((row) => {
    const cells = [productCell(row), `<b>${row.quantity}</b>`, yesNo(row.status === 'available', 'available', reason(row) + (row.status === 'shipped' ? orderLink(row) : '')),
      yesNo(row.status === 'boxed', 'allocated', row.status === 'boxed' ? orderLink(row) : ''), yesNo(row.settled), yesNo(row.multipleReturns, 'pending'),
      row.notes ? `<span class="cell-notes">${esc(row.notes)}</span>` : '<span class="c3">—</span>', `<span class="c3 t-sm">${date(row.createdAt)}</span>`,
      editButton('line-' + row.id) + editDialog('line-' + row.id, 'edit-stock-line', row.id, T('编辑库存明细', 'Edit stock line'), lineFields(row))];
    const flags = { available: row.status === 'available', boxed: row.status === 'boxed', settled: row.settled, returns: row.multipleReturns };
    const attrs = `data-line data-code="${esc(row.code)}" data-warehouse="${esc(row.warehouseId)}" data-qty="${row.quantity}" ` +
      `data-scope="${['shipped', 'disposed'].includes(row.status) ? row.status : 'active'}" data-search="${esc((row.code + ' ' + row.notes).toLowerCase())}" ` +
      Object.entries(flags).map(([key, value]) => `data-${key}="${value ? 'yes' : 'no'}"`).join(' ');
    return { cells: many ? [esc(row.warehouse), ...cells] : cells, attrs };
  }), T('还没有库存明细。', 'No stock lines yet.'), many ? [2] : [1]);
  const historyCols = [T('时间', 'Date'), T('产品', 'Product'), T('类型', 'Type'), T('数量', 'Quantity')];
  const history = table(many ? [historyCols[0], T('仓库', 'Warehouse'), ...historyCols.slice(1)] : historyCols, receipts.map((row) => {
    const cells = [productCell(productNames[row.productId]), tag(label(row.kind)) + importedTag(row), row.quantity];
    return many ? [time(row.createdAt), esc(warehouseNames[row.warehouseId]?.name), ...cells] : [time(row.createdAt), ...cells];
  }), T('还没有收货记录。', 'No receipts yet.'), many ? [4] : [3]);
  const actingHint = admin(actor) ? `<div class="banner info"><span class="grow">${T('收货和处理库存前，请先选择要代操作的合作伙伴。', 'Choose a partner before receiving or processing stock.')}</span><a class="btn sm" href="#people/acting">${T('代为操作', 'Act as a partner')}</a></div>` : '';
  return page(pageName('inventory'), stack(actingHint + receive + processStock + filterBar + quantities + noMatch('sum') +
    sectionHead(T('库存明细', 'Stock lines'), '<span class="c3 t-sm" data-filter-count></span>') + lineTable + noMatch('line') +
    sectionHead(T('最近收货', 'Recent receipts')) + history),
    { sub: T('可用 = 在库 − 待处理 − 已装箱。装箱会冻结库存，装箱的货不再可用。', 'Available = on hand − pending − boxed. Boxing freezes stock, so boxed units are no longer available.') });
}

function orderLine(products, item = {}) {
  return `<div class="order-line">${product(products, item.productId)}${quantity(item.quantity)}${button('remove-line', T('移除', 'Remove'), '', '', 'ghost')}</div>`;
}
function orderBox(products, box = {}) {
  const lines = (box.items?.length ? box.items : [{}]).map((item) => orderLine(products, item)).join('');
  return `<div class="home-block order-box" data-box><div class="home-block-h"><span class="home-title box-title">${T('箱', 'Box')}</span>
    ${button('remove-box', T('移除这箱', 'Remove box'), '', '', 'ghost')}</div>` +
    inline(field(T('尺寸（厘米，选填）', 'Size in cm (optional)'), 'sizeCm', 'maxlength="40" placeholder="45×40×31"', box.sizeCm ?? '') +
      field(T('重量（千克，选填）', 'Weight in kg (optional)'), 'weightKg', 'type="number" min="0" step="any" max="1000" inputmode="decimal"', box.weightKg ?? '') +
      field(T('箱唛文件名（选填）', 'Label filename (optional)'), 'label', 'maxlength="200"', box.label)) +
    `<div class="lines" data-lines>${lines}</div><div>${button('add-line', T('添加产品', 'Add product'), '', '', 'ghost')}</div></div>`;
}
function recordForm(kind, actor, warehouses, products, existing) {
  const common = field(T('标题', 'Title'), 'title', 'required maxlength="120"', existing?.title) + notes(existing?.notes);
  const details = existing?.details || {};
  const attrs = `data-kind="${kind}" data-id="${existing?.id || ''}"`;
  if (kind === 'outboundOrder') {
    const order = inline((existing ? '' : warehouse(warehouses, actor)) +
      field(T('目的地（商业仓地址，选填）', 'Destination (commercial warehouse, optional)'), 'destination', 'maxlength="200"', details.destination) +
      field(T('运单号', 'Tracking number'), 'tracking', '', details.tracking));
    const boxes = (details.boxes ?? (details.items ? [{ items: details.items }] : [{}])).map((box) => orderBox(products, box)).join('');
    return form('record', common + order + (existing ? '' : importField(actor)) +
      `<div class="field"><span class="lbl">${T('箱子（产品合计按各箱相加）', 'Boxes (item totals add up the boxes)')}</span><div class="boxes" data-boxes>${boxes}</div></div>
      <div>${button('add-box', T('添加一箱', 'Add box'), '', '', 'ghost')}</div><template data-box-template>${orderBox(products)}</template>
      <template data-line-template>${orderLine(products)}</template>` + send(existing?.state === 'completed' ? T('保存修改', 'Save changes') : T('保存草稿', 'Save draft')), attrs);
  }
  if (kind === 'task') {
    return form('record', common + inline(warehouse(warehouses, actor) + field(T('截止日期', 'Due date'), 'due', 'type="date"') +
      field(T('固定报酬', 'Fixed reward'), 'reward', 'type="number" min="0" step="0.01"', 0) + currency()) +
      field(T('参考链接', 'Reference URL'), 'referenceUrl', 'type="url"') + send(T('发布并指派', 'Assign task')), attrs);
  }
  return form('record', common + inline((warehouses.length > 1 ? warehouse(warehouses, actor) : '') + choose(T('申请类型', 'Request type'), 'category', [['reimbursement', label('reimbursement')], ['workClaim', label('workClaim')]]) +
    field(T('金额', 'Amount'), 'amount', 'type="number" min="0.01" step="0.01" required') + currency() +
    field(T('日期', 'Date'), 'date', 'type="date" required', isoDate())) + send(T('提交申请', 'Submit request')), attrs);
}
async function recordList(actor, key, raw = '') {
  const kind = kinds[key];
  const [records, warehouses, products, fields] = await Promise.all([api('/records?kind=' + kind), api('/warehouses'), api('/products'),
    key === 'orders' ? api('/order-fields') : { definitions: [], values: [] }]);
  const warehouseNames = lookup(warehouses);
  const create = (kind === 'outboundOrder' && !admin(actor) && warehouses.length && products.length) ||
    (kind === 'task' && admin(actor) && warehouses.length) || (kind === 'request' && !admin(actor) && warehouses.length);
  const createTitle = { outboundOrder: T('新建工单', 'New outbound order'), task: T('发布任务', 'New task'), request: T('新建报销/核销', 'New request') }[kind];
  const createForm = create ? fold(createTitle, recordForm(kind, actor, warehouses, products)) : '';
  const manage = key === 'orders' && manageColumns(actor);
  const unlocked = manage && editing.columns;
  const columnBar = manage ? columnsBar(actor, warehouses, unlocked, fields.definitions.length) : '';
  const values = new Map(fields.values.map((entry) => [entry.recordId + '/' + entry.fieldId, entry.value]));
  const customCell = (row, definition) => {
    const value = values.get(row.id + '/' + definition.id) || '';
    const applies = !definition.warehouseId || definition.warehouseId === row.warehouseId;
    const editable = admin(actor) || (row.state === 'draft' && definition.visibility === 'edit');
    if (!unlocked || !applies || !editable) return value ? esc(value) : '<span class="c3">—</span>';
    return `<input class="cell-input" data-rec="${row.id}" data-field="${definition.id}" value="${esc(value)}" maxlength="500" aria-label="${esc(fieldName(definition))} · ${esc(row.title)}">`;
  };
  const orders = key === 'orders';
  const productCodes = Object.fromEntries(products.map((row) => [row.id, row.code]));
  const codesOf = (row) => [...new Set((row.details?.items || []).map((item) => productCodes[item.productId]).filter(Boolean))];
  const rowAttrs = (row) => {
    const search = [row.title, row.notes, row.details?.destination, row.details?.tracking, ...codesOf(row),
      ...fields.definitions.map((definition) => values.get(row.id + '/' + definition.id))].filter(Boolean).join(' ').toLowerCase();
    return `data-line data-state="${row.state}" data-warehouse="${esc(row.warehouseId)}" data-code="${esc(codesOf(row).join('|'))}" data-search="${esc(search)}"`;
  };
  const rows = records.map((row) => ({
    href: `#${key}/${row.id}`,
    cells: [`<a class="bold" href="#${key}/${row.id}">${esc(row.title)}</a>`, esc(warehouseNames[row.warehouseId]?.name), pill(row.state), `<span class="c3">${time(row.updatedAt)}</span>`,
      ...fields.definitions.map((definition) => customCell(row, definition))],
    ...(orders ? { attrs: rowAttrs(row) } : {}),
  }));
  const states = ['draft', 'submitted', 'completed', 'cancelled'];
  const codes = [...new Set(records.flatMap(codesOf))].sort();
  const filterBar = orders && records.length ? filterToolbar({
    target: key, values: filterValues(raw), count: true,
    fields: [['state', T('状态', 'Status'), states.map((state) => [state, label(state)])],
      ...(codes.length ? [['code', T('产品', 'Product'), codes.map((code) => [code, code])]] : []),
      ...(admin(actor) || warehouses.length > 1 ? [['warehouse', T('仓库', 'Warehouse'), warehouses.map((row) => [row.id, row.name])]] : [])],
    placeholder: T('搜索标题、目的地、运单号或自定义列', 'Search title, destination, tracking or custom columns'),
  }) : '';
  const customHeader = (definition) => {
    const notes = [definition.warehouseId && (admin(actor) || warehouses.length > 1) ? T('仅 ', 'Only ') + warehouseNames[definition.warehouseId]?.name : '',
      admin(actor) ? { admin: T('仅管理员可见', 'Admin only'), view: T('合作伙伴只读', 'Partners read only') }[definition.visibility] : ''].filter(Boolean);
    const remove = unlocked ? `<button class="icon-btn th-del" type="button" data-action="delete-field" data-id="${definition.id}" data-name="${esc(fieldName(definition))}"
      title="${T('删除这一列', 'Delete column')}" aria-label="${T('删除这一列', 'Delete column')}">${ic('trash', 13)}</button>` : '';
    return { html: `<div class="th-field"><span class="cell-2"><span>${esc(fieldName(definition))}</span>${notes.length ? `<span class="th-note">${esc(notes.join(' · '))}</span>` : ''}</span>${remove}</div>` };
  };
  const headers = [T('记录', 'Record'), T('仓库', 'Warehouse'), T('状态', 'Status'), T('更新时间', 'Updated'),
    ...fields.definitions.map(customHeader)];
  const subs = {
    outboundOrder: T('把可用库存从家庭仓发出；提交时装箱（冻结库存），完成时扣减。', 'Ship available stock; submitting boxes it (frozen) and completing deducts it.'),
    task: T('管理员指派给合作伙伴的工作，通过后计入结算。', 'Work assigned to partners; approved rewards go to settlement.'),
    request: T('合作伙伴提交的报销和核销，通过后计入结算。', 'Reimbursements and work claims; approved amounts go to settlement.'),
  };
  return page(pageName(key), stack(createForm + columnBar + filterBar + table(headers, rows) + (filterBar ? noMatch('line') : '')), { sub: subs[kind] });
}
function columnsBar(actor, warehouses, unlocked, count) {
  const text = unlocked
    ? T('自定义列已解锁：直接修改单元格，离开输入框即保存。记录、仓库、状态、更新时间是固定列，不能在这里修改。',
      'Custom columns are unlocked: edit cells in place; a change saves when you leave the cell. Record, warehouse, status and updated are fixed columns.')
    : T(`${count} 个自定义列 · 已锁定`, `${count} custom ${count === 1 ? 'column' : 'columns'} · locked`);
  const scope = admin(actor)
    ? choose(T('适用仓库', 'Warehouse scope'), 'warehouseId', [['', T('全部仓库', 'All warehouses')], ...warehouses.map((row) => [row.id, row.name])], '', false) +
      choose(T('合作伙伴权限', 'Partner access'), 'visibility', [['edit', T('可编辑', 'Can edit')], ['view', T('只读', 'Read only')], ['admin', T('仅管理员可见', 'Admin only')]])
    : warehouse(warehouses, actor);
  const dialog = `<dialog class="modal" data-dialog="add-column">${form('add-field', `<h2>${T('添加自定义列', 'Add custom column')}</h2>
    ${inline(field(T('中文列名', 'Chinese name'), 'nameZh', 'required maxlength="60"') + field(T('英文列名', 'English name'), 'name', 'required maxlength="60"'))}
    <p class="t-xs c3">${T('两种语言都要填，界面按当前语言显示对应的列名。', 'Both names are required; the table shows the one for the current language.')}</p>
    ${scope ? inline(scope) : ''}<div class="form-foot"><button type="button" class="btn" data-action="close-dialog">${T('取消', 'Cancel')}</button>
    <button type="submit" class="btn primary">${T('添加列', 'Add column')}</button></div>`)}</dialog>`;
  return `<div class="col-bar${unlocked ? ' open' : ''}"><span class="grow">${ic(unlocked ? 'unlock' : 'lock', 15)}<span>${esc(text)}</span></span>
    ${unlocked ? `<button class="btn sm" type="button" data-action="add-column">${ic('plus', 14)}${T('添加列', 'Add column')}</button>` : ''}
    <button class="btn sm${unlocked ? ' primary' : ''}" type="button" data-action="columns-lock" aria-pressed="${unlocked}">${ic(unlocked ? 'lock' : 'unlock', 14)}${unlocked ? T('完成并锁定', 'Done and lock') : T('解锁编辑', 'Unlock to edit')}</button></div>${dialog}`;
}

const fileExpired = (file) => file.state === 'expired' || (file.state === 'stored' && file.expiresAt != null && file.expiresAt <= Date.now());
const fileLink = (file) => `<a href="/api/files/${encodeURIComponent(file.id)}" download>${ic('file', 14)} ${esc(file.name)}</a>`;

function boxTable(boxes, products, files) {
  let units = 0;
  let weight = 0;
  let weighed = 0;
  const rows = boxes.map((box, index) => {
    const quantity = box.items.reduce((sum, item) => sum + item.quantity, 0);
    units += quantity;
    if (box.weightKg != null) {
      weight += box.weightKg;
      weighed += 1;
    }
    const contents = box.items.map((item) => `<span class="mono">${esc(products[item.productId]?.code ?? '?')}</span> × ${item.quantity}`).join('<br>');
    const file = files.find((entry) => entry.name === box.label && entry.state === 'stored' && !fileExpired(entry));
    return [index + 1, contents, quantity, esc(box.sizeCm || '—'), box.weightKg ?? '—', file ? fileLink(file) : esc(box.label || '—')];
  });
  const sum = weight.toLocaleString(locale(), { maximumSignificantDigits: 15 });
  const totalWeight = !weighed ? '—' : weighed === boxes.length ? sum : T(`${sum}（${weighed}/${boxes.length} 箱）`, `${sum} (${weighed}/${boxes.length} boxes)`);
  return table([T('箱号', 'Box no.'), T('产品', 'Product'), T('数量', 'Quantity'), T('尺寸（厘米）', 'Size (cm)'), T('重量（千克）', 'Weight (kg)'), T('箱唛', 'Label')],
    rows, '', [0, 2, 4], [T(`合计（${boxes.length} 箱）`, `Total (${boxes.length} ${boxes.length === 1 ? 'box' : 'boxes'})`), '', units, '', totalWeight, '']);
}

function fileTable(files, manage = false) {
  const rows = files.map((file) => {
    const expired = fileExpired(file);
    const name = file.state === 'stored' && !expired ? fileLink(file) : esc(file.name);
    const row = [name, tag(label(file.category)), expired ? pill('expired', T('文件已过期', 'File expired')) : pill(file.state),
      file.expiresAt == null ? T('永久', 'Permanent') : date(file.expiresAt)];
    if (manage) {
      row.unshift(file.state === 'stored' ? `<input type="checkbox" name="fileId" form="bulk-files" value="${file.id}" aria-label="${esc(file.name)}">` : '');
      const key = Object.keys(kinds).find((name) => kinds[name] === file.entity);
      row.push(`<a href="#${key}/${file.rec}">${esc(label(file.entity))} · ${file.rec.slice(0, 8)}</a>`);
      const edit = button('expiry', T('修改有效期', 'Set expiry'), file.id, `data-date="${file.expiresAt ? isoDate(file.expiresAt) : ''}"`);
      row.push(file.state === 'stored' ? `<div class="toolbar">${edit}${file.expiresAt == null ? '' : button('permanent', T('设为永久', 'Make permanent'), file.id)}</div>` : '');
    } else {
      row.push(file.canDelete ? button('delete-file', T('删除', 'Delete'), file.id, '', 'danger') : '');
    }
    return row;
  });
  const cols = manage
    ? [T('选择', 'Select'), T('文件', 'File'), T('分类', 'Category'), T('状态', 'Status'), T('有效期', 'Expiry'), T('关联记录', 'Record'), T('操作', 'Actions')]
    : [T('文件', 'File'), T('分类', 'Category'), T('状态', 'Status'), T('有效期', 'Expiry'), ''];
  return table(cols, rows, T('没有附件。', 'No attachments.'));
}
async function recordDetail(actor, key, id) {
  const safe = encodeURIComponent(id);
  const [record, files, warehouses, products, fields] = await Promise.all([api('/records/' + safe), api('/files?rec=' + safe), api('/warehouses'), api('/products'),
    key === 'orders' ? api('/order-fields?rec=' + safe) : { definitions: [], values: [] }]);
  if (record.kind !== kinds[key]) throw new Error(T('找不到记录', 'Record not found'));
  const info = record.details;
  const warehouseNames = lookup(warehouses);
  const productNames = lookup(products);
  const meta = [[T('仓库', 'Warehouse'), esc(warehouseNames[record.warehouseId]?.name)], [T('创建时间', 'Created'), date(record.createdAt) + importedTag(record)]];
  if ('destination' in info) meta.push([T('目的地', 'Destination'), info.destination ? esc(info.destination) : '—'], [T('运单号', 'Tracking'), info.tracking ? `<span class="mono">${esc(info.tracking)}</span>` : '—']);
  if ('rewardCents' in info) meta.push([T('报酬', 'Reward'), money(info.rewardCents, info.currency)], [T('截止', 'Due'), esc(info.due || '—')], [T('参考', 'Reference'), link(info.referenceUrl)]);
  if ('requestedCents' in info) {
    meta.push([T('类型', 'Type'), esc(label(info.category))], [T('申请金额', 'Requested'), money(info.requestedCents, info.currency)],
      [T('批准金额', 'Approved'), info.approvedCents == null ? '—' : money(info.approvedCents, info.currency)], [T('日期', 'Date'), esc(info.date)]);
  }
  const details = `<dl class="meta">${meta.map(([name, value]) => `<div><dt>${esc(name)}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  const comment = [[T('备注', 'Notes'), record.notes], [T('结果', 'Result'), info.result], [T('原因', 'Reason'), record.reason]]
    .filter(([, text]) => text).map(([name, text]) => `<div class="note"><span class="t-xs c3">${esc(name)}</span>${esc(text)}</div>`).join('');
  const items = info.items ? table([T('产品', 'Product'), T('合计', 'Total')],
    info.items.map((item) => [productCell(productNames[item.productId]), item.quantity]), '', [1]) : '';
  const boxes = info.boxes?.length ? boxTable(info.boxes, productNames, files) : '';
  const actions = record.actions.map((action) => `<button type="submit" class="btn ${actionTones[action] || ''}" value="${action}">${esc(T(...actionNames[action]))}</button>`).join('');
  const editCompleted = record.kind === 'outboundOrder' && record.state === 'completed' && can(actor, 'orders.editCompleted');
  const transition = actions ? form('transition', `<div class="btn-col">${actions}</div>`,
    `data-id="${record.id}" data-kind="${record.kind}" data-state="${record.state}" data-amount="${info.requestedCents ?? ''}"`)
    : editCompleted ? '' : `<div class="lockbox">${ic('lock', 15)}${finalStates.has(record.state) ? T('记录已结案。', 'This record is final.') : T('当前没有你可执行的操作。', 'No actions available to you right now.')}</div>`;
  const editDraft = record.kind === 'outboundOrder' && record.state === 'draft' && !admin(actor);
  const edit = editCompleted || editDraft ? fold(editCompleted ? T('编辑工单', 'Edit order') : T('编辑草稿', 'Edit draft'), recordForm(record.kind, actor, warehouses, products, record), 'sliders') : '';
  const values = new Map(fields.values.map((entry) => [entry.fieldId, entry.value]));
  const extras = fields.definitions.map((definition) => {
    const value = values.get(definition.id) || '';
    if (!admin(actor) && (record.state !== 'draft' || definition.visibility !== 'edit')) {
      return `<div class="kv-row"><span class="c3">${esc(fieldName(definition))}</span><span>${esc(value || '—')}</span></div>`;
    }
    return form('custom-value', `<div class="inline-save">${field(fieldName(definition), 'value', 'maxlength="500"', value)}<button type="submit" class="btn">${T('保存', 'Save')}</button></div>`,
      `data-id="${record.id}" data-field="${definition.id}"`);
  }).join('');
  const picker = `<label class="field"><span class="lbl">${T('选择文件', 'Choose file')}</span><input class="input" type="file" name="file" accept="image/*,application/pdf" required></label>`;
  const upload = finalStates.has(record.state) && !editCompleted ? '' : form('upload', `<div class="inline-save">${choose(T('分类', 'Category'), 'category', [['label', label('label')], ['evidence', label('evidence')]],
    record.kind === 'outboundOrder' ? 'label' : 'evidence')}${picker}<button type="submit" class="btn">${T('上传', 'Upload')}</button></div>
    <small class="c3 t-xs">${T('图片或 PDF，最大 10 MB。', 'Images and PDFs up to 10 MB.')}</small>`, `data-id="${record.id}" data-kind="${record.kind}"`);
  const history = record.history.map((event) => {
    const next = typeof event.payload.to === 'string' ? event.payload.to : '';
    return `<div class="tl"><span class="d bg-${tones[next] || 'neutral'}"></span><div><div class="t-sm bold">${esc(label(event.action))}${next ? ' → ' + esc(label(next)) : ''}</div>
      <div class="t-xs c3">${time(event.time)}</div></div></div>`;
  }).join('');
  const main = card(T('详情', 'Details'), stack(details + comment)) + (items ? sectionHead(T('产品合计', 'Item totals')) + items : '') +
    (boxes ? sectionHead(T(`装箱明细（${info.boxes.length} 箱）`, `Boxes (${info.boxes.length})`)) + boxes : '') + edit +
    (extras ? card(T('自定义列', 'Custom fields'), stack(extras)) : '') +
    card(T('附件', 'Attachments'), stack(fileTable(files.filter((file) => file.state !== 'deleted')) + upload));
  const side = card(T('状态', 'Status'), stack(`<div>${pill(record.state)}</div>` + transition)) +
    card(T('变更历史', 'Change history'), history ? `<div class="timeline">${history}</div>` : `<p class="c3 t-sm">${T('还没有变更记录。', 'No changes yet.')}</p>`);
  return page(record.title, `<div class="split"><div class="stack">${main}</div><aside class="stack">${side}</aside></div>`, {
    top: `<span class="pill nodot">${esc(label(record.kind))}</span><a class="btn sm ghost" href="#${key}">${ic('chevL', 14)}${T('返回列表', 'Back to list')}</a>`,
  });
}

const provinces = [
  'AB Alberta', 'BC British Columbia', 'MB Manitoba', 'NB New Brunswick', 'NL Newfoundland and Labrador', 'NS Nova Scotia',
  'NT Northwest Territories', 'NU Nunavut', 'ON Ontario', 'PE Prince Edward Island', 'QC Quebec', 'SK Saskatchewan', 'YT Yukon',
];
const states = [
  'AL Alabama', 'AK Alaska', 'AZ Arizona', 'AR Arkansas', 'CA California', 'CO Colorado', 'CT Connecticut', 'DE Delaware',
  'DC District of Columbia', 'FL Florida', 'GA Georgia', 'HI Hawaii', 'ID Idaho', 'IL Illinois', 'IN Indiana', 'IA Iowa',
  'KS Kansas', 'KY Kentucky', 'LA Louisiana', 'ME Maine', 'MD Maryland', 'MA Massachusetts', 'MI Michigan', 'MN Minnesota',
  'MS Mississippi', 'MO Missouri', 'MT Montana', 'NE Nebraska', 'NV Nevada', 'NH New Hampshire', 'NJ New Jersey', 'NM New Mexico',
  'NY New York', 'NC North Carolina', 'ND North Dakota', 'OH Ohio', 'OK Oklahoma', 'OR Oregon', 'PA Pennsylvania', 'RI Rhode Island',
  'SC South Carolina', 'SD South Dakota', 'TN Tennessee', 'TX Texas', 'UT Utah', 'VT Vermont', 'VA Virginia', 'WA Washington',
  'WV West Virginia', 'WI Wisconsin', 'WY Wyoming',
];
function addressFields(kind, caption, value = {}) {
  const options = (list) => list.map((entry) => {
    const code = entry.slice(0, 2);
    return `<option value="${code}"${code === value.region ? ' selected' : ''}>${esc(code + ' · ' + entry.slice(3))}</option>`;
  }).join('');
  const region = `<label class="field"><span class="lbl">${T('省/州', 'Province / State')}</span><select class="input" name="region" required>
    <option value="">${T('请选择', 'Select')}</option><optgroup label="${T('加拿大', 'Canada')}">${options(provinces)}</optgroup>
    <optgroup label="${T('美国', 'United States')}">${options(states)}</optgroup></select></label>`;
  const legend = caption ? `<legend class="addr-h">${esc(caption)}</legend>` : '';
  return `<fieldset class="addr" data-address="${kind}">${legend}<div class="addr-grid">` +
    field(T('街道地址', 'Street address'), 'street1', 'required maxlength="120" autocomplete="off" placeholder="2150 W 41st Ave"', value.street1) +
    field(T('单元/公寓号（选填）', 'Apt, suite, unit (optional)'), 'street2', 'maxlength="60" autocomplete="off"', value.street2) +
    field(T('城市', 'City'), 'city', 'required maxlength="80" autocomplete="off"', value.city) + region +
    field(T('邮编', 'Postal / ZIP code'), 'postalCode', 'required maxlength="10" autocomplete="off" autocapitalize="characters" placeholder="A1A 1A1 / 12345"', value.postalCode) +
    '</div></fieldset>';
}
const homeFields = (home = {}) => addressFields('home', '', home);
const homeSummary = (home) => `<span class="cell-2"><span class="bold">${esc(home.name)}</span><span class="t-xs c3">${esc(home.location)}</span></span>`;
function accountDialog(actor, row) {
  const resettable = row.id !== actor.id && row.role !== 'superAdmin' && (actor.role === 'superAdmin' || row.role === 'partner');
  const profile = can(actor, 'accounts.edit') && (row.role === 'partner' || can(actor, 'accounts.admins'));
  const homesEditable = row.role === 'partner' && can(actor, 'warehouses.edit');
  if (!resettable && !profile && !homesEditable) return '';
  const section = (title, html) => `<section class="dlg-sec"><h3 class="dlg-h">${esc(title)}</h3>${html}</section>`;
  const aliasForm = form('edit-account', `<div class="inline-save">${field(T('显示名', 'Alias'), 'alias', 'required maxlength="80"', row.alias)}
    <button type="submit" class="btn">${T('保存', 'Save')}</button></div>
    <p class="t-xs c3">${T('用户名创建后不能修改。修改显示名会同步更新家庭仓名称。', 'The username cannot be changed. Renaming also renames the home warehouses.')}</p>`,
    `data-id="${esc(row.id)}"`);
  const homeItem = (home) => `<details class="home-item"><summary>${homeSummary(home)}<span class="home-edit">${ic('pencil', 13)}${T('编辑', 'Edit')}</span></summary>
    ${form('edit-warehouse', homeFields(home) + send(T('保存家庭仓', 'Save home warehouse')), `data-id="${esc(home.id)}"`)}</details>`;
  const addHome = row.active ? `<details class="home-item add"><summary><span class="row">${ic('plus', 14)}${T('添加家庭仓', 'Add home warehouse')}</span></summary>
    ${form('add-warehouse', homeFields() + send(T('添加家庭仓', 'Add home warehouse')), `data-id="${esc(row.id)}"`)}</details>` : '';
  const status = button('activate', row.active ? T('停用账户', 'Deactivate account') : T('启用账户', 'Activate account'), row.id,
    `data-active="${row.active}"`, row.active ? 'danger' : '');
  const sections = (profile ? section(T('账户信息', 'Account'), aliasForm) : '') +
    (homesEditable ? section(T('家庭仓', 'Home warehouses'), `<div class="home-list">${row.warehouses.map(homeItem).join('')}${addHome}</div>`) : '') +
    (resettable ? section(T('密码与状态', 'Password and status'), `<div class="toolbar">${button('reset', T('重置密码', 'Reset password'), row.id)}${status}</div>`) : '');
  return editButton('account-' + row.id) + `<dialog class="modal wide" data-dialog="account-${esc(row.id)}"><div class="dlg-top">${avatar(row.alias, 'sm')}
    <div class="cell-2 grow"><h2>${esc(row.alias)}</h2><span class="t-xs c3"><span class="mono">${esc(row.username)}</span> · ${esc(label(row.role))}</span></div>
    <button class="icon-btn" type="button" data-action="close-dialog" aria-label="${T('关闭', 'Close')}">${ic('x', 16)}</button></div>${sections}</dialog>`;
}
async function people(actor, sub) {
  const onActing = sub === 'acting';
  if (onActing && !can(actor, 'actAs')) throw new Error(T('页面不可用', 'Page not available'));
  const tabs = can(actor, 'actAs') ? `<div class="seg tabs"><a class="${onActing ? '' : 'on'}" href="#people">${ic('users', 14)}${T('账户', 'Accounts')}</a>
    <a class="${onActing ? 'on' : ''}" href="#people/acting">${ic('user', 14)}${T('代为操作', 'Act as a partner')}</a></div>` : '';
  if (onActing) return acting(tabs);
  const rows = await api('/people');
  const role = actor.role === 'superAdmin' ? choose(T('角色', 'Role'), 'role', [['partner', label('partner')], ['admin', label('admin')]]) : '<input type="hidden" name="role" value="partner">';
  const user = inline(role + field(T('显示名', 'Alias'), 'alias', 'required') + field(T('用户名', 'Username'), 'username', 'required autocapitalize="none"') +
    field(T('初始密码', 'Initial password'), 'password', passwordAttrs(actor)));
  const block = (removable) => `<div class="home-block" data-home><div class="home-block-h"><span class="home-title">${T('家庭仓', 'Home warehouse')}</span>
    ${removable ? `<button class="btn sm ghost" type="button" data-action="remove-home">${T('移除', 'Remove')}</button>` : ''}</div>${homeFields()}</div>`;
  const partnerWarehouse = `<div class="stack" data-warehouse-inputs><div class="homes" data-homes>${block(false)}</div>
    <div><button class="btn sm ghost" type="button" data-action="add-home">${ic('plus', 14)}${T('再添加一个家庭仓', 'Add another home warehouse')}</button></div>
    <template data-home-template>${block(true)}</template></div>`;
  const entry = fold(T('添加账户', 'Add account'), form('people', user + partnerWarehouse + send(T('创建账户', 'Create account'))));
  const cells = rows.map((row) => [`<div class="row">${avatar(row.alias, 'sm')}<span class="bold">${esc(row.alias)}</span></div>`, `<span class="mono">${esc(row.username)}</span>`,
    esc(label(row.role)), row.warehouses.length ? `<div class="stack-tight">${row.warehouses.map(homeSummary).join('')}</div>` : '—',
    pill(row.active ? 'active' : 'inactive', row.active ? T('正常', 'Active') : T('已停用', 'Inactive')), accountDialog(actor, row)]);
  return page(pageName('people'), stack(tabs + entry + table(
    [T('显示名', 'Alias'), T('用户名', 'Username'), T('角色', 'Role'), T('仓库', 'Warehouse'), T('状态', 'Status'), ''], cells)),
  { sub: T('账户、角色、密码和仓库。', 'Accounts, roles, passwords and warehouses.') });
}
async function acting(tabs) {
  const rows = await api('/people');
  const partners = rows.filter(row => row.role === 'partner' && row.active && row.warehouses.length);
  return page(pageName('people'), stack(tabs + table([T('合作伙伴', 'Partner'), T('仓库', 'Warehouse'), T('操作', 'Action')], partners.map(row => [
    `<div class="cell-2"><b>${esc(row.alias)}</b><span class="t-xs c3">${esc(row.username)}</span></div>`,
    row.warehouses.map(home => esc(home.name)).join(' · '),
    `<button class="btn sm" type="button" data-action="act-as" data-id="${esc(row.id)}" data-name="${esc(row.alias)}">${ic('user', 14)}${T('代其操作', 'Act as')}</button>`,
  ]), T('暂无可代操作的合作伙伴。', 'No partners available to act as.'))),
  { sub: T('以合作伙伴的身份和权限操作，所有修改都会记入审计日志。', 'Work with a partner\'s view and rights. Every change is recorded in the audit log.') });
}
async function files(_actor, raw) {
  const [rows, defaults] = await Promise.all([api('/files'), api('/file-settings')]);
  const values = Object.fromEntries(new URLSearchParams(raw));
  const now = Date.now();
  const visible = rows.filter((file) => (!values.category || file.category === values.category) &&
    (!values.state || file.state === values.state) && (!values.rec || file.rec === values.rec) &&
    (!values.due || (file.state === 'stored' && file.expiresAt >= now && file.expiresAt <= now + 7 * 86400000)));
  const usage = rows.filter((file) => file.state === 'stored').reduce((sum, file) => sum + file.size, 0);
  const retentionFields = field(T('面单保留天数', 'Label days'), 'label', 'type="number" min="1" required', defaults.label) +
    field(T('凭证保留天数', 'Evidence days'), 'evidence', 'type="number" min="1" required', defaults.evidence);
  const retention = fold(T('默认保留期', 'Retention defaults'), form('file-defaults', `<div class="inline-save">${retentionFields}<button type="submit" class="btn">${T('保存', 'Save defaults')}</button></div>`), 'calendar');
  const linked = [...new Map(rows.map((file) => [file.rec, label(file.entity) + ' · ' + file.rec.slice(0, 8)]))];
  const all = (name, key, options) => choose(name, key, [['', T('全部', 'All')], ...options], values[key] || '', false);
  const filters = all(T('分类', 'Category'), 'category', [['label', label('label')], ['evidence', label('evidence')]]) +
    all(T('状态', 'State'), 'state', ['stored', 'expired', 'deleted'].map((state) => [state, label(state)])) + all(T('关联记录', 'Linked record'), 'rec', linked);
  const due = `<label class="checkline"><input type="checkbox" name="due" ${values.due ? 'checked' : ''}> ${T('7 天内过期', 'Expires within 7 days')}</label>`;
  const filter = `<section class="card">${form('file-filter', `<div class="inline-save">${filters}${due}<button type="submit" class="btn">${T('筛选', 'Apply filters')}</button></div>`)}</section>`;
  const bulk = form('bulk', `<div><button type="submit" class="btn sm danger">${ic('trash', 14)}${T('删除所选', 'Delete selected')}</button></div>`, 'id="bulk-files"');
  return page(pageName('files'), stack(retention + filter + bulk + fileTable(visible, true)),
    { sub: T('已存储：', 'Stored usage: ') + (usage / 1048576).toFixed(2) + ' MB' });
}
async function settlement(actor) {
  const [entries, warehouses] = await Promise.all([api('/settlements'), api('/warehouses')]);
  const warehouseNames = lookup(warehouses);
  const sums = new Map();
  for (const row of entries) sums.set(row.currency, (sums.get(row.currency) || 0) + row.amountCents);
  const strip = sums.size ? `<div class="kpis">${[...sums].map(([code, cents]) => `<div class="kpi"><span class="k">${ic('wallet', 14)}${T('合计', 'Total')} · ${code}</span><b>${money(cents, code)}</b></div>`).join('')}</div>` : '';
  const cols = [T('日期', 'Date'), T('记录', 'Record'), ...(admin(actor) || warehouses.length > 1 ? [T('仓库', 'Warehouse')] : []), T('金额', 'Amount')];
  return page(pageName('settlement'), stack(strip + table(cols, entries.map((row) => [date(row.createdAt), esc(row.title),
    ...(admin(actor) || warehouses.length > 1 ? [esc(warehouseNames[row.warehouseId]?.name)] : []), `<b>${money(row.amountCents, row.currency)}</b>`]),
  T('还没有结算行。', 'No settlement lines yet.'), [cols.length - 1])), { sub: T('任务和申请通过后生成的金额，只做记录，不涉及真实付款。', 'Amounts from approved tasks and requests. Record only; no real payment.') });
}
async function audit() {
  const [entries, accounts] = await Promise.all([api('/audit'), api('/people')]);
  const names = lookup(accounts);
  return page(pageName('audit'), table([T('时间', 'Time'), T('操作人', 'Actor'), T('渠道', 'Channel'), T('对象', 'Entity'), T('动作', 'Action'), T('记录', 'Record')],
    entries.map((row) => [`<span class="c3">${time(row.time)}</span>`, esc(names[row.actor]?.alias || label('system')) +
      (row.onBehalfOf ? `<span class="c3">${T(' 代 ', ' for ')}</span>${esc(names[row.onBehalfOf]?.alias || '')}` : ''), tag(label(row.channel)),
      esc(label(row.entity)), `<span class="bold">${esc(label(row.action))}</span>`, `<span class="mono c3">${esc(row.recordId.slice(0, 8))}</span>`])),
  { sub: T('最近 200 条数据变更。', 'The latest 200 data changes.') });
}

const databaseTableNames = {
  audit: ['审计日志', 'Audit log'], files: ['文件', 'Files'], order_fields: ['工单自定义列', 'Order fields'],
  order_field_values: ['工单自定义值', 'Order field values'], products: ['产品', 'Products'], receipts: ['收货记录', 'Receipts'],
  records: ['工单、任务和申请', 'Orders, tasks and requests'], sessions: ['登录会话', 'Sessions'], settings: ['设置', 'Settings'],
  settlements: ['结算明细', 'Settlement lines'], stock_lines: ['库存明细', 'Stock lines'], stock_processing: ['库存处理', 'Processing'],
  users: ['账户', 'Accounts'], warehouses: ['仓库', 'Warehouses'],
};
let databaseGrid;
// SUP-08: each editable column saves through the API used by the business screen.
const databaseEdits = {
  products: {
    editors: { code: 'input', category: 'input', category_zh: 'input' },
    save: (row) => api('/products/' + row.id, { method: 'PATCH', data: { code: row.code, category: row.category, categoryZh: row.category_zh } }),
  },
  warehouses: {
    editors: { street1: 'input', street2: 'input', city: 'input', region: 'input', postal_code: 'input' },
    save: (row) => api('/warehouses/' + row.id, {
      method: 'PATCH', data: { street1: row.street1, street2: row.street2, city: row.city, region: row.region, postalCode: row.postal_code },
    }),
  },
  users: {
    editors: { alias: 'input', active: 'tickCross' },
    allows: (row, field) => field === 'alias' || row.role !== 'superAdmin',
    save: (row, field) => api('/people/' + row.id, { method: 'PATCH', data: field === 'alias' ? { alias: row.alias } : { active: row.active === 1 } }),
  },
  stock_lines: {
    editors: { notes: 'textarea', settled: 'tickCross', multiple_returns: 'tickCross' },
    save: (row, field) => api('/stock-lines/' + row.id, {
      method: 'PATCH', data: field === 'notes' ? { notes: row.notes } : { [field === 'settled' ? 'settled' : 'multipleReturns']: row[field] === 1 },
    }),
  },
  order_field_values: {
    editors: { value: 'input' },
    save: (row) => api(`/records/${row.record_id}/fields`, { method: 'PUT', data: { fieldId: row.field_id, value: row.value } }),
  },
  settings: {
    editors: { value: 'number' },
    allows: (row) => ['label', 'evidence'].includes(row.key),
    save: async (row) => api('/file-settings', { method: 'PATCH', data: { ...await api('/file-settings'), [row.key]: Number(row.value) } }),
  },
};
const databaseEditorParams = {
  input: {}, textarea: { enterSubmit: true, shiftEnterNewLine: true }, tickCross: { trueValue: 1, falseValue: 0 }, number: { min: 1, max: 36500, step: 1 },
};
function databaseColumn(table, name) {
  const edit = databaseEdits[table];
  const editor = edit?.editors[name];
  if (!editor) return { title: name, field: name };
  return {
    title: name, field: name, editor, cssClass: 'db-editable', editorParams: databaseEditorParams[editor],
    editable: (cell) => edit.allows?.(cell.getRow().getData(), name) ?? true,
  };
}
function databaseCell(cell) {
  const value = cell.getValue();
  const element = document.createElement('span');
  element.textContent = value === null ? 'NULL' : value === '' ? '""' : String(value);
  if (value === null || value === '') element.className = 'db-null';
  return element;
}
function databaseValue(value) {
  if (value === null) return 'NULL';
  const text = String(value);
  if (!/^\s*[[{]/.test(text)) return text;
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
async function database(_actor, raw = '') {
  const query = new URLSearchParams(raw);
  const data = await api('/database?' + query);
  const choices = data.tables.map(name => [name, databaseTableNames[name] ? T(...databaseTableNames[name]) + ' · ' + name : name]);
  const select = choose(T('选择数据表', 'Select table'), 'databaseTable', choices, data.table);
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const link = (number, text) => `<a class="btn sm" href="#database/table=${encodeURIComponent(data.table)}&amp;page=${number}">${esc(text)}</a>`;
  const pager = `<div class="toolbar"><span class="c3 t-sm">${T(`共 ${data.total} 行 · 第 ${data.page} / ${pages} 页`, `${data.total} rows · Page ${data.page} of ${pages}`)}</span>
    ${data.page > 1 ? link(data.page - 1, T('上一页', 'Previous')) : ''}${data.page < pages ? link(data.page + 1, T('下一页', 'Next')) : ''}</div>`;
  const detail = `<section class="card db-detail" data-db-detail hidden>
    <div class="card-h"><span class="mono c3" data-db-detail-label></span>
      <button class="icon-btn" type="button" data-db-detail-close aria-label="${T('关闭', 'Close')}">${ic('x', 16)}</button></div>
    <pre class="db-detail-value" data-db-detail-value></pre></section>`;
  const failure = '<div class="form-error" role="alert" data-db-error hidden></div>';
  const offset = (data.page - 1) * data.pageSize;
  const mount = async (root) => {
    const element = root.querySelector('[data-db-grid]');
    const { TabulatorFull } = await import('/vendor/tabulator/js/tabulator_esm.min.mjs');
    if (!element.isConnected) return;
    databaseGrid?.destroy();
    databaseGrid = new TabulatorFull(element, {
      data: data.rows,
      columns: data.columns.map(name => databaseColumn(data.table, name)),
      columnDefaults: { formatter: databaseCell, headerSort: false, maxInitialWidth: 320, minWidth: 48 },
      editTriggerEvent: 'dblclick',
      rowHeader: {
        title: '#', headerSort: false, resizable: false, frozen: true, hozAlign: 'right', cssClass: 'db-rownum',
        formatter: (cell) => {
          const number = document.createElement('span');
          cell.getRow().watchPosition((position) => { number.textContent = String(offset + position); });
          return number;
        },
      },
      layout: 'fitDataFill',
      maxHeight: '70vh',
      renderVertical: 'basic',
      nestedFieldSeparator: false,
      resizableRows: true,
      placeholder: T('此表暂无记录。', 'This table is empty.'),
      persistence: { columns: ['width'] },
      persistenceID: 'database-' + data.table,
    });
    const panel = root.querySelector('[data-db-detail]');
    const error = root.querySelector('[data-db-error]');
    let active;
    databaseGrid.on('rowResized', (row) => row.getElement().classList.add('db-row-tall'));
    databaseGrid.on('cellEdited', async (cell) => {
      const grid = databaseGrid;
      error.hidden = true;
      try {
        await databaseEdits[data.table].save(cell.getRow().getData(), cell.getField());
        const fresh = await api('/database?' + new URLSearchParams({ table: data.table, page: String(data.page) }));
        if (grid !== databaseGrid) return;
        const holder = element.querySelector('.tabulator-tableholder');
        const { scrollLeft, scrollTop } = holder;
        await grid.replaceData(fresh.rows);
        holder.scrollLeft = scrollLeft;
        holder.scrollTop = scrollTop;
      } catch (problem) {
        if (grid !== databaseGrid) return;
        cell.restoreOldValue();
        error.textContent = `${cell.getField()}: ${problem.message}`;
        error.hidden = false;
      }
    });
    databaseGrid.on('cellClick', (_event, cell) => {
      const field = cell.getField();
      if (field === undefined) return;
      active?.classList.remove('db-cell-active');
      active = cell.getElement();
      active.classList.add('db-cell-active');
      panel.querySelector('[data-db-detail-label]').textContent = `${field} · #${offset + cell.getRow().getPosition()}`;
      panel.querySelector('[data-db-detail-value]').textContent = databaseValue(cell.getValue());
      panel.hidden = false;
      // Scrolling between the two clicks of a double-click would move an editable cell away from the pointer.
      if (!active.classList.contains('tabulator-editable')) panel.scrollIntoView({ block: 'nearest' });
    });
    panel.querySelector('[data-db-detail-close]').addEventListener('click', () => {
      panel.hidden = true;
      active?.classList.remove('db-cell-active');
    });
  };
  return page(pageName('database'), stack(`<div class="db-controls">${select}${pager}</div>${failure}<div class="db-grid" data-db-grid></div>${detail}`), { mount });
}

async function account(actor) {
  const me = actor.operator ?? actor;
  const sessions = await api('/auth/sessions');
  const profile = `<section class="card profile">${avatar(me.alias, 'lg')}<div class="grow"><div class="t-h2">${esc(me.alias)}</div>
    <div class="t-sm c3"><span class="mono">${esc(me.username)}</span> · ${esc(label(me.role))}</div></div></section>`;
  const fields = field(T('当前密码', 'Current password'), 'currentPassword', 'type="password" required autocomplete="current-password"') +
    field(T('新密码', 'New password'), 'password', passwordAttrs(actor));
  const change = card(T('修改密码', 'Change password'), form('password', inline(fields) + `<p class="t-xs c3">${T('修改后其他设备会自动退出。', 'Other devices are signed out after the change.')}</p>` +
    send(T('更新密码', 'Update password'))));
  const active = table([T('设备', 'Device'), T('登录时间', 'Signed in'), ''], sessions.map((session) => [
    `<span class="t-sm ell device">${esc(session.device)}</span>`, time(session.createdAt),
    session.current ? `<span class="pill accent">${T('当前设备', 'This device')}</span>` : button('revoke', T('移除', 'Revoke'), session.id, '', 'danger'),
  ]));
  const signOut = `<section class="card set-row"><div><div class="bold">${T('退出登录', 'Sign out')}</div><div class="t-sm c3">${T('在这台设备上退出 Home-ERP。', 'Sign out of Home-ERP on this device.')}</div></div>
    <button class="btn danger" type="button" data-action="logout">${ic('logout', 15)}${T('退出登录', 'Sign out')}</button></section>`;
  return profile + change + sectionHead(T('登录设备', 'Sessions')) + active + signOut;
}
async function settings(actor, sub) {
  const onAccount = sub === 'account';
  const tabs = `<div class="seg tabs"><a class="${onAccount ? '' : 'on'}" href="#settings">${ic('sliders', 14)}${T('通用', 'General')}</a>
    <a class="${onAccount ? 'on' : ''}" href="#settings/account">${ic('user', 14)}${T('我的账户', 'My account')}</a></div>`;
  if (onAccount) return page(pageName('settings'), stack(tabs + await account(actor)));
  const general = `<section class="card list">
    <div class="set-row"><div><div class="bold">${ic('sun', 15)} ${T('外观', 'Appearance')}</div><div class="t-sm c3">${T('跟随系统，或固定使用浅色/深色。', 'Follow the system, or always use light or dark.')}</div></div>${themeSeg(true)}</div>
    <div class="set-row"><div><div class="bold">${ic('globe', 15)} ${T('语言', 'Language')}</div><div class="t-sm c3">${T('界面语言，保存在你的账户里。', 'Interface language, saved to your account.')}</div></div>${languageSeg()}</div></section>`;
  const accountLink = `<a class="card set-link" href="#settings/account">${avatar(actor.alias)}<div class="grow"><div class="bold">${esc(actor.alias)}</div>
    <div class="t-sm c3">${T('密码、登录设备、退出登录', 'Password, sessions and sign out')}</div></div><span class="c3">${ic('chevR', 16)}</span></a>`;
  return page(pageName('settings'), stack(tabs + sectionHead(T('偏好', 'Preferences')) + general + sectionHead(T('我的账户', 'My account')) + accountLink),
    { sub: T('偏好保存在账户里，换设备也会保留。', 'Preferences are saved to your account and follow you across devices.') });
}
const views = { overview, catalog, inventory, people, files, settlement, audit, database, settings };

export { kinds, admin, allowed, pageName, shell, login, page, recordList, recordDetail, views, isoDate, editing };
