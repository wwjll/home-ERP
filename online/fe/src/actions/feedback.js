import { T } from '../i18n/preferences';

export function feedback(ctx) {
  const { root, codeWait, signInState } = ctx;
  function updateCodeButton() {
    const button = root.querySelector('[data-action=send-code]');
    if (!button || !signInState.cooldownUntil) return;
    const wait = codeWait();
    button.disabled = wait > 0;
    button.textContent = wait ? T(`重新发送（${wait} 秒）`, `Resend (${wait}s)`) : T('重新发送', 'Resend');
  }
  function toast(text, error = false) {
    root.querySelector('.toast-host')?.remove();
    const host = document.createElement('div');
    host.className = 'toast-host';
    host.innerHTML = `<div class="toast${error ? ' err' : ''}" role="status"></div>`;
    host.firstChild.textContent = text;
    root.append(host);
    clearTimeout(ctx.toastTimer);
    ctx.toastTimer = setTimeout(() => host.remove(), 3600);
  }
  function toggleMenu(open) {
    const menu = root.querySelector('.me-menu');
    if (!menu) return;
    const show = open ?? menu.hidden;
    menu.hidden = !show;
    root.querySelector('[data-action=me-menu]').setAttribute('aria-expanded', String(show));
  }
  function toggleDrawer(open) {
    const desk = root.querySelector('.desk');
    if (!desk) return;
    const shown = desk.classList.contains('side-open');
    const show = open ?? !shown;
    if (shown === show) return;
    desk.classList.toggle('side-open', show);
    const trigger = desk.querySelector('.m-menu');
    trigger.setAttribute('aria-expanded', String(show));
    if (show) desk.querySelector('.nav[aria-current=page], .me.on')?.focus();
    else if (desk.querySelector('.side :focus, .side-scrim:focus')) trigger.focus();
  }
  return { updateCodeButton, toast, toggleMenu, toggleDrawer };
}
