import { T } from '../i18n/preferences';
import { esc } from '../shared/fields.js';
import { ic } from '../shared/icons.js';

// A destructive action confirmed by typing `word`; resolves true only when Delete is pressed with the exact text.
export function confirmTyped(title, text, word, action = T('删除', 'Delete')) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'modal';
    dialog.innerHTML = `<form class="form" method="dialog"><h2></h2><p class="t-sm c2"></p>
      <label class="field"><span class="lbl"></span><input class="input" autocomplete="off" spellcheck="false"></label>
      <div class="form-foot"><button class="btn" type="submit" value="cancel" formnovalidate>${T('取消', 'Cancel')}</button>
      <button class="btn danger" type="submit" value="ok" disabled>${esc(action)}</button></div></form>`;
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('p').textContent = text;
    dialog.querySelector('.lbl').textContent = T(`输入“${word}”确认${action}`, `Type "${word}" to confirm`);
    const input = dialog.querySelector('input');
    /** @type {HTMLButtonElement} */
    const confirmButton = dialog.querySelector('button[value=ok]');
    input.addEventListener('input', () => { confirmButton.disabled = input.value.trim() !== word; });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (!confirmButton.disabled) dialog.close('ok');
    });
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'ok' && input.value.trim() === word);
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
  });
}
export async function previewLabel(button) {
  const proof = button.dataset.action === 'preview-proof';
  const id = encodeURIComponent(button.dataset.id);
  const url = proof ? '/api/transactions/payments/' + id + '/proof' : '/api/files/' + id;
  const dialog = document.createElement('dialog');
  dialog.className = 'modal label-preview';
  dialog.setAttribute('aria-labelledby', 'label-preview-title');
  dialog.innerHTML = `<header><h2 id="label-preview-title">${proof ? T('付款凭证', 'Payment proof') : T('箱唛预览', 'Label preview')}</h2>
    <a class="btn sm" href="${url}" download>${T('下载', 'Download')}</a>
    <button type="button" class="icon-btn" data-action="close-dialog" aria-label="${T('关闭', 'Close')}" autofocus>${ic('x', 18)}</button></header>
    <div class="preview-body"><span class="c3" role="status">${T('正在加载…', 'Loading…')}</span></div>`;
  const body = dialog.querySelector('.preview-body');
  const controller = new AbortController();
  let source;
  const close = () => dialog.close();
  window.addEventListener('hashchange', close);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => {
    window.removeEventListener('hashchange', close);
    controller.abort();
    if (source) URL.revokeObjectURL(source);
    dialog.remove();
  });
  document.querySelector('#app').append(dialog);
  dialog.showModal();
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error();
    const blob = await response.blob();
    if (!dialog.open) return;
    const pdf = blob.type === 'application/pdf';
    if (!pdf && !blob.type.startsWith('image/')) throw new Error();
    const media = document.createElement(pdf ? 'iframe' : 'img');
    media.title = button.title;
    source = URL.createObjectURL(blob);
    media.src = source;
    if (media instanceof HTMLImageElement) {
      media.alt = button.title;
      await media.decode();
    }
    body.replaceChildren(media);
  } catch {
    body.textContent = T('无法预览，请尝试下载。', 'Preview unavailable. Try downloading the file.');
  }
}
