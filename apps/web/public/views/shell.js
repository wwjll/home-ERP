import { ic } from '../icons.js';
import { T, locale, preferences } from '../preferences.js';
import { actingPage, avatar, esc, field, form, label, pages, sections, visiblePage } from './shared.js';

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

const loginFrame = (title, sub, body) => `<main class="login-page"><div class="login-prefs">${themeSeg(false)}${languageSeg()}</div>
  <section class="login-card"><span class="logo-xl">${ic('warehouse', 22, 2)}</span>
  <div><h1 class="t-title">${esc(title)}</h1>${sub ? `<p class="c3 t-sm">${esc(sub)}</p>` : ''}</div>${body}</section></main>`;
const submitBlock = (text) => `<button type="submit" class="btn primary block">${esc(text)}</button>`;
const altLink = (mode, text) => `<button type="button" class="login-alt" data-action="login-mode" data-mode="${mode}">${esc(text)}</button>`;

// DEV-01 and DEV-02: shown only when the server runs with DEBUG_PANEL=1; switches the data set, saves and resets test data.
// A floating button on every page, before and after sign-in; app.js keeps it outside the page so it survives re-renders.
export function debugFloat(debug) {
  if (!debug?.state) return '';
  const { state, open, notice } = debug;
  const names = { test: T('测试数据', 'Test data'), real: T('真实数据', 'Real data') };
  const active = state.sources.find((row) => row.key === state.source);
  const buttons = state.sources.map((row) => `<button type="button" class="${row.key === state.source ? 'on' : ''}" data-action="debug-use" data-source="${row.key}"
    aria-pressed="${row.key === state.source}">${esc(names[row.key])} <span class="mono t-xs">${esc(row.directory)}</span></button>`).join('');
  const saved = active?.saved ? new Date(active.saved).toLocaleString(locale()) : '';
  const where = active ? T(`当前：${active.directory}，种子目录 ${active.seed}${active.seeded ? '' : '（还没有数据文件）'}`,
    `In use: ${active.directory}, seeded from ${active.seed}${active.seeded ? '' : ' (no data files yet)'}`) +
    (saved ? T(`。最后保存于 ${saved}。`, `. Last saved ${saved}.`) : '')
    : T(`当前：${state.directory}（不是这两个数据目录）`, `In use: ${state.directory} (neither data directory)`);
  const reset = active
    ? `<button type="button" class="btn block" data-action="debug-save">${T('保存当前数据', 'Save current data')}</button>
      <button type="button" class="btn danger block" data-action="debug-reset" data-directory="${esc(active.directory)}">${T('重置数据', 'Reset data')}</button>`
    : `<button type="button" class="btn block" disabled>${T('保存当前数据', 'Save current data')}</button>
      <button type="button" class="btn danger block" disabled>${T('重置数据', 'Reset data')}</button>`;
  const title = T('调试', 'Debug');
  return `<details class="debug-float"${open ? ' open' : ''}><summary class="debug-fab" title="${esc(title)}" aria-label="${esc(title)}">${ic('db', 18)}</summary>
    <div class="debug-pop"><div class="debug-head">${ic('db', 14)}<b class="grow">${esc(title)}</b><span class="t-xs c3">DEBUG_PANEL</span>
    <button type="button" class="icon-btn debug-close" data-action="debug-close" title="${T('关闭', 'Close')}" aria-label="${T('关闭', 'Close')}">${ic('x', 15)}</button></div>
    <div class="seg debug-seg" role="group">${buttons}</div><p class="t-xs c3">${esc(where)}</p>${reset}
    ${notice ? `<p class="t-xs c2" role="status">${esc(notice)}</p>` : ''}</div></details>`;
}

// AUTH-13 and AUTH-14: with email sending configured, the page offers password or email code, and password reset by code.
export function login(message, { emailCode = false, mode = 'password', identifier = '', notice = '', wait = 0 } = {}) {
  const error = message ? `<div class="form-error" role="alert">${esc(message)}</div>` : '';
  const reset = emailCode && mode === 'reset';
  const byCode = emailCode && (mode === 'code' || reset);
  const tabs = emailCode && !reset ? `<div class="seg login-tabs" role="tablist">${[['password', T('密码登录', 'Password')], ['code', T('验证码登录', 'Email code')]]
    .map(([value, text]) => `<button type="button" role="tab" class="${(byCode ? 'code' : 'password') === value ? 'on' : ''}" aria-selected="${(byCode ? 'code' : 'password') === value}"
      data-action="login-mode" data-mode="${value}">${esc(text)}</button>`).join('')}</div>` : '';
  if (!byCode) {
    const fields = field(T('用户名', 'Username'), 'username', 'required autocomplete="username" autocapitalize="none"') +
      field(T('密码', 'Password'), 'password', 'type="password" required autocomplete="current-password"');
    return loginFrame(T('登录 Home-ERP', 'Sign in to Home-ERP'), T('家庭仓网络的库存、工单与任务', 'Stock, orders and tasks for home warehouses'),
      tabs + error + form('login', fields + submitBlock(T('登录', 'Sign in')) + (emailCode ? altLink('reset', T('忘记密码？', 'Forgot password?')) : '')));
  }
  const sendLabel = wait ? T(`重新发送（${wait} 秒）`, `Resend (${wait}s)`) : T('发送验证码', 'Send code');
  const fields = `<div class="inline-save">${field(T('邮箱或用户名', 'Email or username'), 'identifier',
    'required maxlength="254" autocomplete="username" autocapitalize="none" spellcheck="false"', identifier)}
    <button class="btn" type="button" data-action="send-code"${wait ? ' disabled' : ''}>${esc(sendLabel)}</button></div>` +
    field(T('验证码', 'Code'), 'code', 'required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="000000"') +
    (reset ? field(T('新密码', 'New password'), 'password', 'type="password" required maxlength="128" autocomplete="new-password"') : '') +
    (notice ? `<p class="t-xs c3" role="status">${esc(notice)}</p>` : '');
  const body = form('login-code', fields + submitBlock(reset ? T('重置密码并登录', 'Reset password and sign in') : T('登录', 'Sign in')) +
    (reset ? altLink('password', T('返回密码登录', 'Back to password sign-in')) : ''), `data-mode="${reset ? 'reset' : 'code'}"`);
  return reset
    ? loginFrame(T('重置密码', 'Reset password'), T('验证码会发到账户绑定的邮箱。没有绑定邮箱的账户请联系管理员。', 'The code goes to the email on the account. Without one, ask an admin.'), error + body)
    : loginFrame(T('登录 Home-ERP', 'Sign in to Home-ERP'), T('验证码会发到账户绑定的邮箱。', 'The code goes to the email on the account.'), tabs + error + body);
}

// AUTH-11 (ADR-0011): the page a verification link opens; it works signed in or out.
export function confirmEmail({ token = '', email = '', alias = '', username = '', error = '', done = false, signedIn = false }) {
  const home = `<a class="btn block" href="#${signedIn ? 'settings/account' : ''}">${signedIn ? T('回到我的账户', 'Back to my account') : T('去登录', 'Go to sign in')}</a>`;
  const body = error ? `<div class="form-error" role="alert">${esc(error)}</div>${home}`
    : done ? `<p class="t-sm">${esc(T(`已绑定 ${email}。以后可以用它接收登录验证码，忘记密码时也能自己重置。`, `${email} is now your sign-in email. Use it for sign-in codes and to reset a forgotten password.`))}</p>${home}`
    : `<dl class="meta"><div><dt>${T('邮箱', 'Email')}</dt><dd>${esc(email)}</dd></div><div><dt>${T('账户', 'Account')}</dt><dd>${esc(alias)} · <span class="mono">${esc(username)}</span></dd></div></dl>` +
      form('confirm-email', submitBlock(T('确认绑定', 'Confirm')), `data-token="${esc(token)}"`);
  return loginFrame(T('确认登录邮箱', 'Confirm sign-in email'), done || error ? '' : T('确认用这个邮箱登录 Home-ERP？', 'Use this email to sign in to Home-ERP?'), body);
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
// PTN-03: admins act as a partner from any workspace page and stay on it. A record detail names its warehouse partner (view.partnerId).
function actFloat(actor, active, view, partners, notice) {
  // A round icon button; the name goes in the tooltip and accessible name. Further polish is tracked in docs/TODO.md.
  const round = (classes, text, inner) => `class="act-fab ${classes}" title="${esc(text)}" aria-label="${esc(text)}">${inner}`;
  if (actor.operator) {
    const status = T(`正在代 ${actor.alias} 操作`, `Acting as ${actor.alias}`);
    // Shown once, right after switching to the partner (notice.acting).
    const pop = notice?.acting ? `<div class="act-pop" role="alertdialog" aria-labelledby="act-pop-title">
      <div class="act-pop-head">${avatar(actor.alias, 'sm')}<b id="act-pop-title" class="grow ell">${T(`已切换为 ${actor.alias}`, `Now acting as ${actor.alias}`)}</b></div>
      <p class="t-sm">${T(`你现在看到的是 ${actor.alias} 的页面和权限，所有改动都会记录为你代其操作。点右下角圆形按钮可返回你的账户。`,
        `You now see ${actor.alias}'s pages and rights. Every change is recorded as made on their behalf. Use the round button to return to your account.`)}</p>
      <div class="form-foot"><button class="btn sm primary" type="button" data-action="act-pop-close">${T('知道了', 'Got it')}</button></div></div>` : '';
    return pop + `<details class="act-float acting"><summary ${round('', status, esc([...actor.alias.trim()][0]?.toUpperCase() || '?'))}</summary>
      <div class="act-menu" role="menu"><span class="act-status" role="status">${ic('user', 15)}<span class="ell">${T('正在代', 'Acting as')} <b>${esc(actor.alias)}</b>${T(' 操作', '')}</span></span>
      <button class="mm-item" role="menuitem" type="button" data-action="act-stop">${ic('logout', 15)}${T('返回我的账户', 'Return to my account')}</button></div></details>`;
  }
  if (!partners || !actingPage(active)) return '';
  const choices = view.partnerId ? partners.filter((partner) => partner.id === view.partnerId) : partners;
  if (!choices.length) return '';
  // A page can explain why acting is needed (view.actHint) in a bubble beside the button until the admin closes it for this session.
  const hint = view.actHint && !sessionStorage.getItem('act-hint-off') ? `<div class="act-hint" role="note"><span class="act-hint-icon">${ic('info', 15)}</span>
    <span class="grow">${esc(view.actHint)}</span><button class="act-hint-close" type="button" data-action="act-hint-close" aria-label="${T('关闭提示', 'Dismiss tip')}">${ic('x', 14)}</button></div>` : '';
  const target = (partner) => `type="button" data-action="act-as" data-stay data-id="${esc(partner.id)}" data-name="${esc(partner.alias)}"`;
  if (choices.length === 1) {
    return `<div class="act-float"><button ${target(choices[0])} ${round('', T(`代为操作 · ${choices[0].alias}`, `Act as a partner · ${choices[0].alias}`), ic('pencil', 20))}</button></div>${hint}`;
  }
  const items = choices.map((partner) => `<button class="mm-item" role="menuitem" ${target(partner)}>${avatar(partner.alias)}<span class="grow ell">${esc(partner.alias)}</span>
    <span class="t-xs c3 ell">${partner.warehouses.map((home) => esc(home.name)).join(' · ')}</span></button>`).join('');
  return `<details class="act-float"><summary ${round('', T('代为操作', 'Act as a partner'), ic('pencil', 20))}</summary><div class="act-menu" role="menu">${items}</div></details>${hint}`;
}
export function shell(actor, active, view, notice, partners) {
  const me = actor.operator ?? actor;
  const nav = (key, icon, name) => `<a class="nav" href="#${key}"${active === key ? ' aria-current="page"' : ''}>${ic(icon)}<span class="ell">${esc(name)}</span></a>`;
  // A section shows when the user can open at least one of its pages (partners see Administration with Files only, BKP-05).
  const groups = sections.map(([group, name]) => [name, pages.filter((entry) => entry[3] === group && visiblePage(actor, entry))])
    .filter(([, shown]) => shown.length)
    .map(([name, shown]) => `<div class="side-sec">${esc(name())}</div>` + shown.map(([key, icon, title]) => nav(key, icon, title())).join('')).join('');
  const toast = notice && !(notice.acting && actor.operator) ? `<div class="toast-host"><div class="toast${notice.error ? ' err' : ''}" role="status">${esc(notice.text)}</div></div>` : '';
  const side = `<aside class="side"><a class="brand" href="#overview"><span class="brand-mark">${ic('warehouse', 13, 2.2)}</span>Home-ERP</a>
    <nav aria-label="${T('工作区', 'Workspace')}">${groups}</nav>
    <div class="side-foot">${meMenu(actor)}<button class="me${active === 'settings' ? ' on' : ''}" type="button" data-action="me-menu" aria-haspopup="menu" aria-expanded="false">
    ${avatar(me.alias)}<span class="grow"><span class="bold t-sm ell">${esc(me.alias)}</span><span class="t-xs c3 ell">${esc(label(me.role))}</span></span></button></div></aside>`;
  return `<div class="desk${actor.operator ? ' acting' : ''}">${side}<button class="side-scrim" type="button" data-action="menu" aria-label="${T('关闭菜单', 'Close menu')}"></button>
    <div class="dmain"><header class="dtop"><button class="icon-btn m-menu" type="button" data-action="menu" aria-label="${T('菜单', 'Menu')}">${ic('menu', 18)}</button>
    <h1 class="ell">${esc(view.title)}</h1>${view.top || ''}</header>
    <main class="dbody"><div class="dinner">${view.sub ? `<p class="page-sub">${esc(view.sub)}</p>` : ''}${view.body}</div></main></div>${actFloat(actor, active, view, partners, notice)}${toast}</div>`;
}
