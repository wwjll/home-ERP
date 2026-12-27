import { api, post, patch, prepareFile } from '../data/api-client';
import { T } from '../i18n/preferences';

export function inlineActions(ctx) {
  const { render, toast, signedOut } = ctx;
  async function saveCell(input) {
    const value = input.value.trim();
    if (value === input.defaultValue || input.classList.contains('saving')) return;
    input.classList.remove('saved', 'failed');
    input.classList.add('saving');
    try {
      // CF-10: inbound number cells (data-inbound holds the batch id) save to the fixed field.
      if (input.dataset.inbound !== undefined) {
        await api('/records/' + input.dataset.rec + '/inbound-number', { method: 'PUT', data: { batchId: input.dataset.inbound, value } });
      } else {
        await api('/records/' + input.dataset.rec + '/fields', { method: 'PUT', data: { fieldId: input.dataset.field, value } });
      }
      input.value = value;
      input.defaultValue = value;
      input.classList.add('saved');
    } catch (error) {
      if (signedOut(error)) return;
      input.classList.add('failed');
      toast(error.message, true);
    } finally {
      input.classList.remove('saving');
    }
  }

  // FILE-07, BKP-02: storage settings save on change; when the server reports files or backups that would go, ask first.
  async function saveStorage(select) {
    const box = select.closest('[data-storage-settings]');
    const values = Object.fromEntries([...box.querySelectorAll('select')].map((entry) => [entry.name, Number(entry.value)]));
    const restore = () => box.querySelectorAll('select').forEach((entry) => { entry.value = entry.dataset.saved; });
    box.querySelectorAll('select').forEach((entry) => { entry.disabled = true; });
    try {
      let result = await patch('/storage-settings', values);
      if (!result.saved) {
        const { files, backups } = result.confirm;
        const size = (bytes) => (bytes / 1048576).toFixed(2) + ' MB';
        const parts = [files.count && T(`清理 ${files.count} 个单据（${size(files.bytes)}）`, `clear ${files.count} documents (${size(files.bytes)})`),
          backups.count && T(`删除 ${backups.count} 个备份（${size(backups.bytes)}）`, `delete ${backups.count} backups (${size(backups.bytes)})`)].filter(Boolean);
        if (!confirm(T('新的设置会立即', 'The new settings will ') + parts.join(T('，并', ' and ')) + T('。继续吗？', '. Continue?'))) {
          restore();
          return;
        }
        result = await patch('/storage-settings', { ...values, confirm: true });
      }
      const done = [result.cleared && T(`已清理 ${result.cleared} 个单据。`, `Cleared ${result.cleared} documents.`),
        result.deleted && T(`已删除 ${result.deleted} 个备份。`, `Deleted ${result.deleted} backups.`)].filter(Boolean).join(' ');
      ctx.flash = { text: T('设置已保存。', 'Settings saved.') + (done ? ' ' + done : '') };
    } catch (error) {
      if (signedOut(error)) return;
      restore();
      const message = error.status === 403 && select.name === 'backupCapMb'
        ? T('降低上限会立即删除备份，请由超级管理员操作。', 'Only the super admin can lower the cap when it would delete backups.')
        : error.message;
      ctx.flash = { text: message, error: true };
    }
    await render();
  }

  // OUT-06: choosing a file in a box's label cell uploads it as that box's label.
  async function uploadBoxLabel(input) {
    if (ctx.busy || !input.files[0]) return;
    ctx.busy = true;
    try {
      const data = new FormData();
      data.set('file', await prepareFile(input.files[0]));
      data.set('rec', input.dataset.rec);
      data.set('entity', 'outboundOrder');
      data.set('category', 'label');
      data.set('box', input.dataset.boxLabel);
      await post('/files', data);
      ctx.flash = { text: T('箱唛已上传。', 'Box label uploaded.') };
    } catch (error) {
      if (signedOut(error)) return;
      ctx.flash = { text: error.message, error: true };
    } finally {
      ctx.busy = false;
    }
    await render();
  }
  return { saveCell, saveStorage, uploadBoxLabel };
}
