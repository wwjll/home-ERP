import { ic } from '../icons.js';
import { T, preferences } from '../preferences.js';
import { admin, avatar, esc, field, form, label, pages, sections, visiblePage } from './shared.js';

function seg(key, options, current) {
  const buttons = options.map(([value, html, title]) => `<button type="button" class="${value === current ? 'on' : ''}" data-action="pref"
    data-key="${key}" data-value="${value}" aria-pressed="${value === current}"${title ? ` title="${esc(title)}" aria-label="${esc(title)}"` : ''}>${html}</button>`);
  return `<div class="seg" role="group">${buttons.join('')}</div>`;
}
export function themeSeg(withText) {
  const options = [['system', 'monitor', T('跟随系统', 'System')], ['light', 'sun', T('浅色', 'Light')], ['dark', 'moon', T('深色', 'Dark')]];
  return seg('theme', options.map(([value, icon, text]) => [value, ic(icon, 14) + (withText ? esc(text) : ''), withText ? '' : text]), preferences().theme);
}
export const languageSeg = () => seg('language', [['zh', '中文'], ['en', 'EN']], preferences().language);

export function login(message) {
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
export function shell(actor, active, view, notice) {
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
