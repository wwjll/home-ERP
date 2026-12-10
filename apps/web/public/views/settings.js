import { api } from '../client.js';
import { ic } from '../icons.js';
import { T } from '../preferences.js';
import { avatar, button, card, esc, field, form, inline, label, page, pageName, passwordAttrs, sectionHead, send, stack, table, time } from './shared.js';
import { languageSeg, themeSeg } from './shell.js';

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
export async function settings(actor, sub) {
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
