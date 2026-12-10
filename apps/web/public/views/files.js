import { api } from '../client.js';
import { ic } from '../icons.js';
import { T } from '../preferences.js';
import { fileTable } from './records.js';
import { choose, field, fold, form, label, page, pageName, stack } from './shared.js';

export async function files(_actor, raw) {
  const [rows, defaults] = await Promise.all([api('/files'), api('/file-settings')]);
  const values = Object.fromEntries(new URLSearchParams(raw));
  const now = Date.now();
  const visible = rows.filter((file) => (!values.category || file.category === values.category) &&
    (!values.state || file.state === values.state) && (!values.rec || file.rec === values.rec) &&
    (!values.due || (file.state === 'stored' && file.expiresAt >= now && file.expiresAt <= now + 7 * 86400000)));
  const usage = rows.filter((file) => file.state === 'stored').reduce((sum, file) => sum + file.size, 0);
  const retentionFields = field(T('面单保留天数', 'Label days'), 'label', 'type="number" min="1" required', defaults.label) +
    field(T('凭证保留天数', 'Evidence days'), 'evidence', 'type="number" min="1" required', defaults.evidence);
  const retention = fold(T('默认保留期', 'Retention defaults'), form('file-defaults', `<div class="inline-save">${retentionFields}<button type="submit" class="btn">${T('保存', 'Save defaults')}</button></div>`), 'calendar');
  const linked = [...new Map(rows.map((file) => [file.rec, label(file.entity) + ' · ' + file.rec.slice(0, 8)]))];
  const all = (name, key, options) => choose(name, key, [['', T('全部', 'All')], ...options], values[key] || '', false);
  const filters = all(T('分类', 'Category'), 'category', [['label', label('label')], ['evidence', label('evidence')]]) +
    all(T('状态', 'State'), 'state', ['stored', 'expired', 'deleted'].map((state) => [state, label(state)])) + all(T('关联记录', 'Linked record'), 'rec', linked);
  const due = `<label class="checkline"><input type="checkbox" name="due" ${values.due ? 'checked' : ''}> ${T('7 天内过期', 'Expires within 7 days')}</label>`;
  const filter = `<section class="card">${form('file-filter', `<div class="inline-save">${filters}${due}<button type="submit" class="btn">${T('筛选', 'Apply filters')}</button></div>`)}</section>`;
  const bulk = form('bulk', `<div><button type="submit" class="btn sm danger">${ic('trash', 14)}${T('删除所选', 'Delete selected')}</button></div>`, 'id="bulk-files"');
  return page(pageName('files'), stack(retention + filter + bulk + fileTable(visible, true)),
    { sub: T('已存储：', 'Stored usage: ') + (usage / 1048576).toFixed(2) + ' MB' });
}
