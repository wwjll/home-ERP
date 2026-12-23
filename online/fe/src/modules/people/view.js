import { api } from '../../data/api-client';
import { ic } from '../../shared/icons.js';
import { T } from '../../i18n/preferences';
import { actablePartners, avatar, button, can, choose, editButton, esc, field, fold, form, inline, label, page, pageName, passwordAttrs, pill, send, stack, table } from '../../shared/fields.js';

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
  // AUTH-15: admins can only remove an email; binding needs the account holder to open the link.
  const emailRow = `<div class="set-row flush"><div><div class="lbl">${T('登录邮箱', 'Sign-in email')}</div>
    <div class="${row.email ? 'bold' : 't-sm c3'}">${row.email ? esc(row.email) : T('未绑定（只能由本人在“我的账户”里绑定）', 'None (only the account holder can add one in My account)')}</div></div>
    ${row.email ? button('remove-email', T('解绑', 'Remove'), row.id, `data-email="${esc(row.email)}"`, 'danger') : ''}</div>`;
  const homeItem = (home) => `<details class="home-item"><summary>${homeSummary(home)}<span class="home-edit">${ic('pencil', 13)}${T('编辑', 'Edit')}</span></summary>
    ${form('edit-warehouse', homeFields(home) + send(T('保存家庭仓', 'Save home warehouse')), `data-id="${esc(home.id)}"`)}</details>`;
  const addHome = row.active ? `<details class="home-item add"><summary><span class="row">${ic('plus', 14)}${T('添加家庭仓', 'Add home warehouse')}</span></summary>
    ${form('add-warehouse', homeFields() + send(T('添加家庭仓', 'Add home warehouse')), `data-id="${esc(row.id)}"`)}</details>` : '';
  const status = button('activate', row.active ? T('停用账户', 'Deactivate account') : T('启用账户', 'Activate account'), row.id,
    `data-active="${row.active}"`, row.active ? 'danger' : '');
  const sections = (profile ? section(T('账户信息', 'Account'), aliasForm + emailRow) : '') +
    (homesEditable ? section(T('家庭仓', 'Home warehouses'), `<div class="home-list">${row.warehouses.map(homeItem).join('')}${addHome}</div>`) : '') +
    (resettable ? section(T('密码与状态', 'Password and status'), `<div class="toolbar">${button('reset', T('重置密码', 'Reset password'), row.id)}${status}</div>`) : '');
  return editButton('account-' + row.id) + `<dialog class="modal wide" data-dialog="account-${esc(row.id)}"><div class="dlg-top">${avatar(row.alias, 'sm')}
    <div class="cell-2 grow"><h2>${esc(row.alias)}</h2><span class="t-xs c3"><span class="mono">${esc(row.username)}</span> · ${esc(label(row.role))}</span></div>
    <button class="icon-btn" type="button" data-action="close-dialog" aria-label="${T('关闭', 'Close')}">${ic('x', 16)}</button></div>${sections}</dialog>`;
}
export async function people(actor, sub) {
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
  const partners = actablePartners(rows);
  return page(pageName('people'), stack(tabs + table([T('合作伙伴', 'Partner'), T('仓库', 'Warehouse'), T('操作', 'Action')], partners.map(row => [
    `<div class="cell-2"><b>${esc(row.alias)}</b><span class="t-xs c3">${esc(row.username)}</span></div>`,
    row.warehouses.map(home => esc(home.name)).join(' · '),
    `<button class="btn sm" type="button" data-action="act-as" data-id="${esc(row.id)}" data-name="${esc(row.alias)}">${ic('user', 14)}${T('代其操作', 'Act as')}</button>`,
  ]), T('暂无可代操作的合作伙伴。', 'No partners available to act as.'))),
  { sub: T('以合作伙伴的身份和权限操作，所有修改都会记入审计日志。', 'Work with a partner\'s view and rights. Every change is recorded in the audit log.') });
}
