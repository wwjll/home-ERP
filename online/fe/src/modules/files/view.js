import { api } from '../../data/api-client';
import { ic } from '../../shared/icons.js';
import { locale, T } from '../../i18n/preferences';
import { mountSelection, rowPicker, selectionToolbar } from '../../shared/tableSelection';
import { admin, button, can, card, choose, date, esc, filterValues, label, page, pageName, pill, stack, table, tag } from '../../shared/fields.js';

export const megabytes = (bytes) => (bytes / 1048576).toFixed(2) + ' MB';
const capName = (mb) => mb ? (mb >= 1024 ? mb / 1024 + ' GB' : mb + ' MB') : T('不限', 'No limit');

// FILE-08: Documents (#files, filters in the address) and Backup (#files/backup); partners see Backup only (BKP-05).
export async function files(actor, raw) {
  const onBackup = !admin(actor) || raw === 'backup';
  const tabs = admin(actor) ? `<div class="seg tabs"><a class="${onBackup ? '' : 'on'}" href="#files">${ic('file', 14)}${T('单据', 'Documents')}</a>
    <a class="${onBackup ? 'on' : ''}" href="#files/backup">${ic('db', 14)}${T('备份', 'Backup')}</a></div>` : '';
  return onBackup ? backupTab(actor, tabs) : documentsTab(raw, tabs);
}

const selectableDocument = file => file.state === 'stored' && file.canDelete;

function fileTable(files) {
  const rows = files.map((file) => {
    const stored = file.state === 'stored';
    const name = stored ? `<a href="/api/files/${encodeURIComponent(file.id)}" download>${ic('file', 14)} ${esc(file.name)}</a>` : esc(file.name);
    const pick = selectableDocument(file) ? rowPicker('document', file.id, T(`选择单据 ${file.name}`, `Select document ${file.name}`)) : '';
    const state = file.state === 'cleared' ? pill('cleared', T('文件已清理', 'File cleared')) : pill(file.state);
    const link = `<a href="#orders/${encodeURIComponent(file.rec)}">${esc(label(file.entity))} · ${esc(file.rec.slice(0, 8))}</a>`;
    return [`<span class="row">${pick}${name}</span>`, tag(label(file.category)), state, date(file.uploadedAt), link];
  });
  return table([T('文件', 'File'), T('分类', 'Category'), T('状态', 'Status'), T('上传时间', 'Uploaded'), T('关联记录', 'Record')],
    rows, T('没有附件。', 'No attachments.'));
}

async function documentsTab(raw, tabs) {
  const rows = await api('/files');
  const values = filterValues(raw);
  const visible = rows.filter((file) => (!values.state || file.state === values.state) && (!values.rec || file.rec === values.rec));
  const usage = rows.filter((file) => file.state === 'stored').reduce((sum, file) => sum + file.size, 0);
  const linked = [...new Map(rows.map((file) => [file.rec, label(file.entity) + ' · ' + file.rec.slice(0, 8)]))];
  const all = (name, key, options) => choose(name, key, [['', T('全部', 'All')], ...options], values[key] || '', false);
  // Each select applies on change through the shared page-filters handler.
  const filters = `<div class="page-filters" data-page-filters="files">
    ${all(T('状态', 'State'), 'state', ['stored', 'cleared', 'deleted'].map((state) => [state, label(state)]))}${all(T('关联记录', 'Linked record'), 'rec', linked)}</div>`;
  const selectable = visible.some(selectableDocument);
  const documents = `<div class="stack" data-document>${selectable ? selectionToolbar('document') : ''}${fileTable(visible)}</div>`;
  return page(pageName('files'), stack(tabs + filters + documents), {
    sub: T('已存储：', 'Stored usage: ') + megabytes(usage),
    mount: selectable ? root => mountSelection(root, 'document') : undefined,
  });
}

async function backupTab(actor, tabs) {
  const manage = admin(actor);
  const access = can(actor, 'backups.manage');
  const [list, settings] = await Promise.all([api('/backups'), manage ? api('/storage-settings') : null]);
  let storage = '';
  if (settings) {
    // FILE-02, BKP-02, BKP-04: each select saves on change; the storage form asks before anything would be cleared.
    const pick = (name, key, values, text, help) => choose(name, key, values.map((value) => [String(value), text(value)]), String(settings[key]), true, help)
      .replace('<select', `<select data-saved="${settings[key]}"`);
    const fields = pick(T('单据空间上限', 'Document storage cap'), 'fileCapMb', [500, 1024, 2048, 5120, 0], capName,
      T('从最早上传的箱唛开始清理，不影响付款凭证。', 'The oldest box labels are cleared first. Payment proofs are kept separately.')) +
      pick(T('数据库备份频率', 'Backup frequency'), 'backupEvery', [0, 1, 7],
        (days) => ({ 0: T('变更时', 'On change'), 1: T('每日', 'Daily'), 7: T('每周', 'Weekly') })[days],
        T('“变更时”会在最后一次变更 10 分钟后备份。“每日”从服务器时间 03:00 起检查，“每周”从周日 03:00 起检查。上次备份后有变更才会备份，每个周期最多自动备份一次。',
          'On change waits 10 minutes after the last change. Daily checks start at 03:00 server time and weekly checks at 03:00 on Sunday. Each period gets at most one automatic backup, only if data changed since the last backup.')) +
      pick(T('备份空间上限', 'Backup storage cap'), 'backupCapMb', [100, 500, 1024, 0], capName,
        T('超出上限时自动删除最早的备份，自动清理会保留最新一份。', 'Automatic cleanup removes the oldest backups first and keeps the newest.'));
    const used = `<p class="t-sm c3">${T('单据已用', 'Documents use')} ${megabytes(settings.fileBytes)} / ${esc(capName(settings.fileCapMb))} ·
      ${T('备份已用', 'Backups use')} ${megabytes(settings.backupBytes)} / ${esc(capName(settings.backupCapMb))}</p>`;
    storage = card(T('空间与频率', 'Storage and frequency'), stack(`<div class="page-filters" data-storage-settings>${fields}</div>` + used));
  }
  const selectable = access && list.length > 0;
  const download = (backup) => `<a class="btn sm" href="/api/backups/${encodeURIComponent(backup.name)}" download>${ic('file', 14)}${T('下载', 'Download')}</a>`;
  const clock = new Intl.DateTimeFormat(locale(), { dateStyle: 'medium', timeStyle: 'medium' });
  const precise = new Intl.DateTimeFormat(locale(), { year: 'numeric', month: 'short', day: 'numeric',
    hour: 'numeric', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 });
  const rows = list.map((backup, index) => {
    const sameSecond = (row) => row && Math.floor(row.time / 1000) === Math.floor(backup.time / 1000);
    const timestamp = sameSecond(list[index - 1]) || sameSecond(list[index + 1]) ? precise : clock;
    const taken = timestamp.format(backup.time);
    if (!manage) return [taken];
    const size = megabytes(backup.size);
    if (!access) return [taken, size];
    const pick = rowPicker('backup', backup.name, T(`选择备份 ${taken}`, `Select backup ${taken}`));
    return [`<span class="row">${pick}<span>${esc(taken)}</span></span>`, size, download(backup)];
  });
  const cols = [T('备份时间', 'Taken')];
  if (manage) cols.push(T('大小', 'Size'));
  if (access) cols.push('');
  const note = access ? T('下载完整数据库（.sqlite，含密码哈希，请妥善保管）。', 'Full database downloads include password hashes. Keep the .sqlite file safe.')
    : T('仅超级管理员可下载或删除备份。', 'Only the super admin can download or delete backups.');
  const head = manage ? button('take-backup', T('立即备份', 'Back up now')) : '';
  const listTable = table(cols, rows, T('还没有备份。', 'No backups yet.'));
  const content = `<div class="stack backup-list" data-backup>
    <p class="t-sm c3">${note}</p>${selectable ? selectionToolbar('backup') : ''}${listTable}</div>`;
  const backups = card(T('数据库备份', 'Database backups'), content, head);
  return page(pageName('files'), stack(tabs + storage + backups), {
    mount: selectable ? root => mountSelection(root, 'backup') : undefined,
  });
}
