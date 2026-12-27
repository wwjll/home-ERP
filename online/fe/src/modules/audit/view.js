import { api } from '../../data/api-client';
import { T } from '../../i18n/preferences';
import { can, esc, label, lookup, page, pageName, table, tag, time } from '../../shared/fields.js';
import { mountSelection, rowPicker, selectionToolbar } from '../../shared/tableSelection';

export async function audit(actor) {
  const [entries, accounts] = await Promise.all([api('/audit'), api('/people')]);
  const names = lookup(accounts);
  const selectable = can(actor, 'audit.manage') && entries.length > 0;
  const rows = entries.map((row, index) => {
    const pick = selectable ? rowPicker('audit', row.id, T(`选择第 ${index + 1} 条日志`, `Select entry ${index + 1}`)) : '';
    return [
      `<span class="row c3">${pick}${time(row.time)}</span>`,
      esc(names[row.actor]?.alias || label('system')) +
        (row.onBehalfOf ? `<span class="c3">${T(' 代 ', ' for ')}${esc(names[row.onBehalfOf]?.alias || '')}</span>` : ''),
      tag(label(row.channel)), esc(label(row.entity)), `<span class="bold">${esc(label(row.action))}</span>`,
      `<span class="mono c3" title="${esc(row.recordId)}">${esc(row.recordId.slice(0, 8))}</span>`,
    ];
  });
  const headers = [T('时间', 'Time'), T('操作人', 'Actor'), T('渠道', 'Channel'), T('对象', 'Entity'), T('动作', 'Action'), T('记录', 'Record')];
  return page(pageName('audit'), `<section class="stack" data-audit>${selectable ? selectionToolbar('audit') : ''}${table(headers, rows)}</section>`,
    { sub: T('最近 200 条数据变更。', 'The latest 200 data changes.'), mount: selectable ? root => mountSelection(root, 'audit') : undefined });
}
