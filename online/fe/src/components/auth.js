import { ic } from '../shared/icons.js';
import { T, preferences } from '../i18n/preferences';
import { actingPage, avatar, esc, field, form, label } from '../shared/fields.js';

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
    return loginFrame(T('登录 Home-ERP', 'Sign in to Home-ERP'), T('家庭仓网络的库存与工单', 'Stock and outbound orders for home warehouses'),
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

export function meMenu(actor) {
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
export function actFloat(actor, active, view, partners, notice) {
  // A round icon button; the name goes in the tooltip and accessible name. Further polish is tracked in docs/TODO.md.
  const round = (classes, text, inner) => `class="act-fab ${classes}" title="${esc(text)}" aria-label="${esc(text)}">${inner}`;
  if (actor.operator) {
    const status = T(`正在代 ${actor.alias} 操作`, `Acting as ${actor.alias}`);
    // Shown once, right after switching to the partner (notice.acting).
    const pop = notice?.acting ? `<div class="act-pop" role="alertdialog" aria-labelledby="act-pop-title">
      <div class="act-pop-head">${avatar(actor.alias, 'sm')}<b id="act-pop-title" class="grow ell">${T(`已切换为 ${actor.alias}`, `Now acting as ${actor.alias}`)}</b></div>
      <p class="t-sm">${T(`你现在看到的是 ${actor.alias} 的页面和权限，所有改动都会记录为你代其操作。按 Esc 或点右下角圆形按钮可返回你的账户。`,
        `You now see ${actor.alias}'s pages and rights. Every change is recorded as made on their behalf. Press Esc or use the round button to return to your account.`)}</p>
      <div class="form-foot"><button class="btn sm primary" type="button" data-action="act-pop-close">${T('知道了', 'Got it')}</button></div></div>` : '';
    return pop + `<details class="act-float acting"><summary ${round('', status, esc([...actor.alias.trim()][0]?.toUpperCase() || '?'))}</summary>
      <div class="act-menu" role="menu"><span class="act-status" role="status">${ic('user', 15)}<span class="ell">${T('正在代', 'Acting as')} <b>${esc(actor.alias)}</b>${T(' 操作', '')}</span></span>
      <button class="mm-item" role="menuitem" type="button" data-action="act-stop" aria-keyshortcuts="Escape">${ic('logout', 15)}${T('返回我的账户', 'Return to my account')}</button></div></details>`;
  }
  if (!partners || !actingPage(active)) return '';
  const choices = view.partnerId ? partners.filter((partner) => partner.id === view.partnerId) : partners;
  if (!choices.length) return '';
  // A page can explain why acting is needed (view.actHint) in a bubble beside the button until the admin closes it for this session.
  const hint = view.actHint && !sessionStorage.getItem('act-hint-off') ? `<div class="act-hint" role="note"><span class="act-hint-icon">${ic('info', 15)}</span>
    <span class="grow">${esc(view.actHint)}</span><button class="act-hint-close" type="button" data-action="act-hint-close" aria-label="${T('关闭提示', 'Dismiss tip')}">${ic('x', 14)}</button></div>` : '';
  const actingIcon = ic(active === 'statistics' ? 'users' : 'pencil', 20);
  const target = (partner) => `type="button" data-action="act-as" data-stay data-id="${esc(partner.id)}" data-name="${esc(partner.alias)}"`;
  if (choices.length === 1) {
    return `<div class="act-float"><button ${target(choices[0])} ${round('', T(`代为操作 · ${choices[0].alias}`, `Act as a partner · ${choices[0].alias}`), actingIcon)}</button></div>${hint}`;
  }
  const items = choices.map((partner) => `<button class="mm-item" role="menuitem" ${target(partner)}>${avatar(partner.alias)}<span class="grow ell">${esc(partner.alias)}</span>
    <span class="t-xs c3 ell">${partner.warehouses.map((home) => esc(home.name)).join(' · ')}</span></button>`).join('');
  return `<details class="act-float"><summary ${round('', T('代为操作', 'Act as a partner'), actingIcon)}</summary><div class="act-menu" role="menu">${items}</div></details>${hint}`;
}
