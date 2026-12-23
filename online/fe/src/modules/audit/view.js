import { api } from '../../data/api-client';
import { T } from '../../i18n/preferences';
import { esc, label, lookup, page, pageName, table, tag, time } from '../../shared/fields.js';

export async function audit() {
  const [entries, accounts] = await Promise.all([api('/audit'), api('/people')]);
  const names = lookup(accounts);
  return page(pageName('audit'), table([T('时间', 'Time'), T('操作人', 'Actor'), T('渠道', 'Channel'), T('对象', 'Entity'), T('动作', 'Action'), T('记录', 'Record')],
    entries.map((row) => [`<span class="c3">${time(row.time)}</span>`, esc(names[row.actor]?.alias || label('system')) +
      (row.onBehalfOf ? `<span class="c3">${T(' 代 ', ' for ')}</span>${esc(names[row.onBehalfOf]?.alias || '')}` : ''), tag(label(row.channel)),
      esc(label(row.entity)), `<span class="bold">${esc(label(row.action))}</span>`, `<span class="mono c3">${esc(row.recordId.slice(0, 8))}</span>`])),
  { sub: T('最近 200 条数据变更。', 'The latest 200 data changes.') });
}
