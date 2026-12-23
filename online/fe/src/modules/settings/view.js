import { api } from '../../data/api-client';
import { ic } from '../../shared/icons.js';
import { T } from '../../i18n/preferences';
import { avatar, button, card, esc, field, form, inline, label, page, pageName, passwordAttrs, sectionHead, send, stack, table, time } from '../../shared/fields.js';
import { languageSeg, themeSeg } from '../../components/auth.js';

async function account(actor) {
  const me = actor.operator ?? actor;
  const [sessions, email] = await Promise.all([api('/auth/sessions'), api('/auth/email')]);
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
  return profile + signInEmail(email) + change + sectionHead(T('登录设备', 'Sessions')) + active + signOut;
}
// AUTH-11 and AUTH-12 (ADR-0011): the address is bound only after the link sent to it is opened and confirmed.
function signInEmail({ enabled, email, pending }) {
  const current = email
    ? `<div class="set-row flush"><div><div class="bold">${esc(email)}</div><div class="t-sm c3">${T('可用于验证码登录和找回密码。', 'Used for sign-in codes and password reset.')}</div></div><span class="pill available">${T('已验证', 'Verified')}</span></div>`
    : `<p class="t-sm c3">${T('还没有绑定邮箱。绑定后可以用邮箱验证码登录，忘记密码时也能自己重置。', 'No email yet. With one you can sign in with an email code and reset a forgotten password yourself.')}</p>`;
  const waiting = pending ? `<div class="set-row flush"><div><div class="bold">${T('等待验证', 'Waiting for confirmation')} · ${esc(pending.email)}</div>
    <div class="t-sm c3">${T(`请打开发到这个邮箱的链接，${time(pending.expiresAt)} 前有效。`, `Open the link sent to this address before ${time(pending.expiresAt)}.`)}</div></div>
    ${button('cancel-email', T('取消', 'Cancel'))}</div>` : '';
  const fields = field(email ? T('新邮箱', 'New email') : T('邮箱', 'Email'), 'email', 'type="email" required maxlength="254" autocomplete="email" autocapitalize="none" spellcheck="false"') +
    field(T('当前密码', 'Current password'), 'currentPassword', 'type="password" required autocomplete="current-password"');
  const bind = enabled ? form('email', inline(fields) + `<p class="t-xs c3">${email
    ? T('验证链接会发到新邮箱，24 小时内有效。确认前旧邮箱继续有效，确认后会通知旧邮箱。', 'The link goes to the new address and lasts 24 hours. The old address works until you confirm, then it gets a notice.')
    : T('验证链接会发到这个邮箱，24 小时内有效，打开并确认后才生效。', 'The link goes to this address and lasts 24 hours. It takes effect once you open and confirm it.')}</p>` +
    send(T('发送验证链接', 'Send verification link')))
    : `<p class="t-xs c3">${T('邮件发送还没有配置，暂时不能绑定或更换邮箱。', 'Email sending is not set up yet, so the email cannot be added or changed.')}</p>`;
  return card(T('登录邮箱', 'Sign-in email'), current + waiting + bind);
}
export async function settings(actor, sub) {
  const onAccount = sub === 'account';
  const tabs = `<div class="seg tabs"><a class="${onAccount ? '' : 'on'}" href="#settings">${ic('sliders', 14)}${T('通用', 'General')}</a>
    <a class="${onAccount ? 'on' : ''}" href="#settings/account">${ic('user', 14)}${T('我的账户', 'My account')}</a></div>`;
  if (onAccount) return page(pageName('settings'), stack(tabs + await account(actor)));
  const general = `<section class="card list">
    <div class="set-row"><div><div class="bold">${ic('sun', 15)} ${T('外观', 'Appearance')}</div><div class="t-sm c3">${T('跟随系统，或固定使用浅色/深色。', 'Follow the system, or always use light or dark.')}</div></div>${themeSeg(true)}</div>
    <div class="set-row"><div><div class="bold">${ic('globe', 15)} ${T('语言', 'Language')}</div><div class="t-sm c3">${T('界面语言，保存在你的账户里。', 'Interface language, saved to your account.')}</div></div>${languageSeg()}</div></section>`;
  const accountLink = `<a class="card set-link" href="#settings/account">${avatar(actor.alias)}<div class="grow"><div class="bold">${esc(actor.alias)}</div>
    <div class="t-sm c3">${T('登录邮箱、密码、登录设备、退出登录', 'Sign-in email, password, sessions and sign out')}</div></div><span class="c3">${ic('chevR', 16)}</span></a>`;
  return page(pageName('settings'), stack(tabs + sectionHead(T('偏好', 'Preferences')) + general + sectionHead(T('我的账户', 'My account')) + accountLink),
    { sub: T('偏好保存在账户里，换设备也会保留。', 'Preferences are saved to your account and follow you across devices.') });
}
