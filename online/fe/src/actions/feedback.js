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
  return { updateCodeButton, toast, toggleMenu };
}
