import { api } from '../../data/api-client';
import { ic } from '../../shared/icons.js';
import { T } from '../../i18n/preferences';
import { fileTable } from '../records/detail.js';
import { admin, button, card, choose, esc, filterValues, form, label, page, pageName, stack, table, time } from '../../shared/fields.js';

export const megabytes = (bytes) => (bytes / 1048576).toFixed(2) + ' MB';
const capName = (mb) => mb ? (mb >= 1024 ? mb / 1024 + ' GB' : mb + ' MB') : T('不限', 'No limit');

// FILE-08: Documents (#files, filters in the address) and Backup (#files/backup); partners see Backup only (BKP-05).
export async function files(actor, raw) {
  const onBackup = !admin(actor) || raw === 'backup';
  const tabs = admin(actor) ? `<div class="seg tabs"><a class="${onBackup ? '' : 'on'}" href="#files">${ic('file', 14)}${T('单据', 'Documents')}</a>
    <a class="${onBackup ? 'on' : ''}" href="#files/backup">${ic('db', 14)}${T('备份', 'Backup')}</a></div>` : '';
  return onBackup ? backupTab(actor, tabs) : documentsTab(raw, tabs);
}

async function documentsTab(raw, tabs) {
  const rows = await api('/files');
  const values = filterValues(raw);
  const visible = rows.filter((file) => (!values.category || file.category === values.category) &&
    (!values.state || file.state === values.state) && (!values.rec || file.rec === values.rec));
  const usage = rows.filter((file) => file.state === 'stored').reduce((sum, file) => sum + file.size, 0);
  const linked = [...new Map(rows.map((file) => [file.rec, label(file.entity) + ' · ' + file.rec.slice(0, 8)]))];
  const all = (name, key, options) => choose(name, key, [['', T('全部', 'All')], ...options], values[key] || '', false);
  // Each select applies on change through the shared page-filters handler.
  const filters = `<div class="page-filters" data-page-filters="files">${all(T('分类', 'Category'), 'category', [['label', label('label')], ['evidence', label('evidence')]])}
    ${all(T('状态', 'State'), 'state', ['stored', 'cleared', 'deleted'].map((state) => [state, label(state)]))}${all(T('关联记录', 'Linked record'), 'rec', linked)}</div>`;
  const bulk = form('bulk', `<div><button type="submit" class="btn sm danger">${ic('trash', 14)}${T('删除所选', 'Delete selected')}</button></div>`, 'id="bulk-files"');
  return page(pageName('files'), stack(tabs + filters + bulk + fileTable(visible, true)), { sub: T('已存储：', 'Stored usage: ') + megabytes(usage) });
}

async function backupTab(actor, tabs) {
  const manage = admin(actor);
  const [list, settings] = await Promise.all([api('/backups'), manage ? api('/storage-settings') : null]);
  let storage = '';
  if (settings) {
    // FILE-02, BKP-02, BKP-04: each select saves on change; the storage form asks before anything would be cleared.
    const pick = (name, key, values, text, help) => choose(name, key, values.map((value) => [String(value), text(value)]), String(settings[key]), true, help)
      .replace('<select', `<select data-saved="${settings[key]}"`);
    const fields = pick(T('单据空间上限', 'Document storage cap'), 'fileCapMb', [500, 1024, 2048, 5120, 0], capName,
      T('超出后从最早上传的单据开始清理。', 'Over the cap, the oldest uploads are cleared first.')) +
      pick(T('数据库备份频率', 'Backup frequency'), 'backupEvery', [0, 1, 7],
        (days) => ({ 0: T('变更时', 'On change'), 1: T('每日', 'Daily'), 7: T('每周', 'Weekly') })[days],
        T('变更时：改动后 10 分钟内没有新改动就备份。每日 03:00、每周日 03:00，没有改动时跳过。',
          'On change: 10 minutes after the last change. Daily at 03:00, weekly on Sunday 03:00; skipped when nothing changed.')) +
      pick(T('备份空间上限', 'Backup storage cap'), 'backupCapMb', [100, 500, 1024, 0], capName,
        T('超出后删除最早的备份，最新一份始终保留。', 'Over the cap, the oldest backups are deleted; the newest always stays.'));
    const used = `<p class="t-sm c3">${T('单据已用', 'Documents use')} ${megabytes(settings.fileBytes)} / ${esc(capName(settings.fileCapMb))} ·
      ${T('备份已用', 'Backups use')} ${megabytes(settings.backupBytes)} / ${esc(capName(settings.backupCapMb))}</p>`;
    storage = card(T('空间与频率', 'Storage and frequency'), stack(`<div class="page-filters" data-storage-settings>${fields}</div>` + used));
  }
  const download = (backup) => `<a class="btn sm" href="/api/backups/${encodeURIComponent(backup.name)}" download>${ic('file', 14)}${T('下载', 'Download')}</a>`;
  const rows = list.map((backup) => manage ? [time(backup.time), megabytes(backup.size), download(backup)] : [time(backup.time), download(backup)]);
  const cols = manage ? [T('备份时间', 'Taken'), T('大小', 'Size'), ''] : [T('备份时间', 'Taken'), ''];
  const note = manage ? T('下载完整数据库（.sqlite，含密码哈希，请妥善保管）。', 'Downloads are the full database (.sqlite, password hashes included); keep them safe.')
    : T('下载的是这份备份里你自己的数据（JSON）。', 'Downloads hold your own data from that backup (JSON).');
  const head = manage ? button('take-backup', T('立即备份', 'Back up now')) : '';
  const backups = card(T('数据库备份', 'Database backups'), stack(`<p class="t-sm c3">${note}</p>` + table(cols, rows, T('还没有备份。', 'No backups yet.'))), head);
  return page(pageName('files'), stack(tabs + storage + backups));
}
