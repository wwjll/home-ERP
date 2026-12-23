import { api } from '../../data/api-client';
import { ic } from '../../shared/icons.js';
import { T } from '../../i18n/preferences';
import { admin, choose, date, esc, field, fieldName, filterValues, fold, form, inline, kinds, lookup, manageColumns, page, pageName, pill, stack, table, time, warehouse } from '../../shared/fields.js';
import { recordForm } from './forms.js';
export async function recordList(actor, key, raw = '') {
  const kind = kinds[key];
  const orders = key === 'orders';
  const [records, warehouses, products, fields, people, stockOptions] = await Promise.all([api('/records?kind=' + kind), api('/warehouses'), api('/products'),
    orders ? api('/order-fields') : { definitions: [], values: [] }, orders && admin(actor) ? api('/people') : [], kind === 'task' && admin(actor) ? api('/task-stock') : []]);
  const warehouseNames = lookup(warehouses);
  const create = (kind === 'outboundOrder' && !admin(actor) && warehouses.length && products.length) ||
    (kind === 'task' && admin(actor) && warehouses.length) || (kind === 'request' && !admin(actor) && warehouses.length);
  const createTitle = { outboundOrder: T('新建工单', 'New outbound order'), task: T('发布任务', 'New task'), request: T('新建核销', 'New request') }[kind];
  const createForm = create ? fold(createTitle, recordForm(kind, actor, warehouses, products, stockOptions)) : '';
  const actHint = kind === 'outboundOrder' && admin(actor) ? T('新建、编辑工单和送仓操作需要代合作伙伴操作，点这里开始。', 'Creating, editing and shipping outbound orders needs partner rights. Start here.') : '';
  const manage = key === 'orders' && manageColumns(actor);
  const columnBar = manage ? columnsBar(actor, warehouses, fields.definitions.length) : '';
  const values = new Map(fields.values.map((entry) => [entry.recordId + '/' + entry.fieldId, entry.value]));
  const customCell = (row, definition) => {
    const value = values.get(row.id + '/' + definition.id) || '';
    const applies = !definition.warehouseId || definition.warehouseId === row.warehouseId;
    // CF-12: only admins edit custom values; partners read them.
    if (!admin(actor) || !applies) return value ? esc(value) : '<span class="c3">—</span>';
    return `<input class="cell-input" data-rec="${row.id}" data-field="${definition.id}" value="${esc(value)}" maxlength="500" aria-label="${esc(fieldName(definition))} · ${esc(row.title)}">`;
  };
  // Outbound orders: one row of single-choice selects like the inventory page: user (admins), warehouse and time range on the created date.
  // Each is optional and shows all when empty; the values live in the address.
  const picked = filterValues(raw);
  const partners = people.filter((person) => person.role === 'partner');
  const user = partners.some((person) => person.id === picked.user) ? picked.user : '';
  const userWarehouses = user ? warehouses.filter((row) => row.partnerId === user) : warehouses;
  const warehouseId = userWarehouses.some((row) => row.id === picked.warehouse) ? picked.warehouse : '';
  const ranges = [['', T('全部时间', 'All time')], ['30', T('最近 30 天', 'Last 30 days')], ['90', T('最近 90 天', 'Last 90 days')],
    ['180', T('最近 180 天', 'Last 180 days')]];
  // range=custom uses from/to (YYYY-MM-DD, local days, both inclusive); a missing end means one day.
  const isDay = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text ?? '');
  const dayStart = (text, add = 0) => {
    const [year, month, day] = text.split('-').map(Number);
    return new Date(year, month - 1, day + add).getTime();
  };
  const from = isDay(picked.from) ? picked.from : '';
  const to = from && isDay(picked.to) && picked.to >= from ? picked.to : from;
  const custom = picked.range === 'custom' && from;
  const range = custom ? 'custom' : ranges.some(([value]) => value === picked.range) ? picked.range : '';
  const since = custom ? dayStart(from) : Date.now() - Number(range) * 86400000;
  const until = custom ? dayStart(to, 1) : Infinity;
  const customName = custom ? (from === to ? date(dayStart(from)) : `${date(dayStart(from))} – ${date(dayStart(to))}`) : '';
  const rangeChoices = [...ranges, ...(custom ? [['custom', customName]] : []), ['pick', T('自定义…', 'Custom…')]];
  // Outbound (OUT-10): a shipping plan lists under Plan and each of its shipment batches under Process or History by the batch's state;
  // The creation timestamp still drives the time range filter.
  const scoped = !orders ? records : records.filter((row) => userWarehouses.some((home) => home.id === row.warehouseId) &&
    (!warehouseId || row.warehouseId === warehouseId));
  const entries = scoped.flatMap((row) => {
    const batches = orders ? row.details.batches : undefined;
    if (!batches) return [{ row, stage: 'history', created: row.createdAt }];
    return [{ row, stage: 'plan', created: row.createdAt }, ...[...batches].reverse().map((batch) =>
      ({ row, batch, stage: batch.state === 'processing' ? 'process' : 'history', created: batch.createdAt ?? row.createdAt }))];
  }).filter((entry) => !orders || !range || (entry.created >= since && entry.created < until));
  const filters = orders ? `<div class="page-filters" data-page-filters="orders">
    ${admin(actor) ? choose(T('用户', 'User'), 'user', [['', T('全部用户', 'All users')], ...partners.map((person) => [person.id, person.alias])], user, false) : ''}
    ${choose(T('仓库', 'Warehouse'), 'warehouse', [['', T('全部仓库', 'All warehouses')], ...userWarehouses.map((row) => [row.id, row.name])], warehouseId, false)}
    ${choose(T('时间范围', 'Time range'), 'range', rangeChoices, range, false)}
    ${custom ? `<input type="hidden" name="from" value="${from}"><input type="hidden" name="to" value="${to}">` : ''}</div>` : '';
  // CF-10: the inbound number is a fixed field of a batch; the partner, or an admin acting as one, edits it in Process.
  const inboundCell = ({ row, batch, stage }) => {
    const value = (batch ?? row.details)?.inboundNumber ?? '';
    if (admin(actor) || stage !== 'process') return value ? esc(value) : '<span class="c3">—</span>';
    return `<input class="cell-input" data-rec="${row.id}" data-inbound="${esc(batch.id)}" value="${esc(value)}" maxlength="100"
      aria-label="${T('入库单号', 'Inbound number')} · ${esc([row.title, batch.date].filter(Boolean).join(' · '))}">`;
  };
  const entryHref = ({ row, batch }) => `#${key}/${row.id}` + (batch ? '/' + batch.id : '');
  const rowsOf = (part, inbound) => part.map((entry) => {
    const { row, batch } = entry;
    const dates = (batch ?? row.details).dueDates ?? [];
    const muted = value => `<span class="c3">${value}</span>`;
    return {
      href: entryHref(entry),
      cells: [`<a class="bold" href="${esc(entryHref(entry))}">${esc(row.title)}</a>`, esc(warehouseNames[row.warehouseId]?.name),
        ...(orders ? [] : [pill(row.state)]), muted(time(row.updatedAt)),
        ...(orders ? [muted(dates.map(time).join('<br>') || '—')] : []),
        ...(inbound ? [muted(esc(batch.date || '—')), inboundCell(entry)] : []),
        ...fields.definitions.map(definition => customCell(row, definition))],
    };
  });
  const customHeader = (definition) => {
    const notes = [definition.warehouseId && (admin(actor) || warehouses.length > 1) ? T('仅 ', 'Only ') + warehouseNames[definition.warehouseId]?.name : '',
      admin(actor) && definition.visibility === 'admin' ? T('仅管理员可见', 'Admin only') : ''].filter(Boolean);
    const filled = fields.values.filter((entry) => entry.fieldId === definition.id && entry.value).length;
    const remove = manage ? `<button class="icon-btn th-del" type="button" data-action="delete-field" data-id="${definition.id}" data-name="${esc(fieldName(definition))}" data-count="${filled}"
      title="${T('删除这一列', 'Delete column')}" aria-label="${T('删除这一列', 'Delete column')}">${ic('trash', 13)}</button>` : '';
    return { html: `<div class="th-field"><span class="cell-2"><span>${esc(fieldName(definition))}</span>${notes.length ? `<span class="th-note">${esc(notes.join(' · '))}</span>` : ''}</span>${remove}</div>` };
  };
  // Outbound lists drop the Status column: the section dot carries the stage (docs/ui/style.md, decided 2026-12-15).
  const headersOf = inbound => [orders ? T('标题', 'Title') : T('记录', 'Record'), T('仓库', 'Warehouse'),
    ...(orders ? [] : [T('状态', 'Status')]), T('更新时间', 'Updated'), ...(orders ? [T('到期时间', 'Due date')] : []),
    ...(inbound ? [T('送仓日期', 'Ship date'), T('入库单号', 'Inbound number')] : []), ...fields.definitions.map(customHeader)];
  const subs = {
    outboundOrder: T('保存发货计划时立即装箱；勾选箱子安排实际送仓，箱子标为完成时扣减库存。', 'Saving a shipping plan boxes its stock; select boxes for a shipment batch, and stock is deducted when they are completed.'),
    task: T('管理员指派给合作伙伴的工作，由管理员审批。', 'Work assigned to partners and approved by an admin.'),
    request: T('合作伙伴提交的报销和核销，由管理员审批。', 'Reimbursements and work claims, approved by an admin.'),
  };
  const filtering = Boolean(user || warehouseId || range);
  // Outbound: Plan, Process and History sections (docs/ui/style.md, decided 2026-12-15).
  const section = (stage, [zh, en], tone, none) => {
    const part = entries.filter((entry) => entry.stage === stage);
    const inbound = stage !== 'plan';
    return `<div class="sec-h"><h2 class="sec-title">${esc(T(`${zh}（${part.length}）`, `${en} (${part.length})`))}<span class="sec-dot ${tone}" aria-hidden="true"></span></h2></div>` +
      table(headersOf(inbound), rowsOf(part, inbound), filtering ? T('没有符合条件的工单。', 'No orders match.') : none);
  };
  const list = orders
    ? section('plan', ['计划', 'Plan'], 'allocated', T('没有计划中的工单。', 'No plans.')) +
      section('process', ['进行中', 'Process'], 'pending', T('没有进行中的送仓批次。', 'No shipments in progress.')) +
      section('history', ['已送仓', 'History'], 'available', T('还没有已送仓的记录。', 'Nothing shipped yet.'))
    : table(headersOf(false), rowsOf(entries, false));
  return page(pageName(key), stack(createForm + columnBar + filters + list), { sub: subs[kind], actHint });
}
function columnsBar(actor, warehouses, count) {
  const text = T(`${count} 个自定义列 · 直接修改单元格，离开输入框即保存。标题、仓库、更新时间、到期时间、送仓日期和入库单号是固定列。`,
    `${count} custom ${count === 1 ? 'column' : 'columns'} · Edit cells in place; a change saves when you leave the cell. Title, warehouse, updated, due date, ship date and inbound number are fixed columns.`);
  const scope = admin(actor)
    ? choose(T('适用仓库', 'Warehouse scope'), 'warehouseId', [['', T('全部仓库', 'All warehouses')], ...warehouses.map((row) => [row.id, row.name])], '', false) +
      choose(T('可见范围', 'Visibility'), 'visibility', [['view', T('合作伙伴可见', 'Visible to partners')], ['admin', T('仅管理员可见', 'Admin only')]])
    : warehouse(warehouses, actor);
  const dialog = `<dialog class="modal" data-dialog="add-column">${form('add-field', `<h2>${T('添加自定义列', 'Add custom column')}</h2>
    ${inline(field(T('中文列名', 'Chinese name'), 'nameZh', 'required maxlength="60"') + field(T('英文列名', 'English name'), 'name', 'required maxlength="60"'))}
    <p class="t-xs c3">${T('两种语言都要填，界面按当前语言显示对应的列名。', 'Both names are required; the table shows the one for the current language.')}</p>
    ${scope ? inline(scope) : ''}<div class="form-foot"><button type="button" class="btn" data-action="close-dialog">${T('取消', 'Cancel')}</button>
    <button type="submit" class="btn primary">${T('添加列', 'Add column')}</button></div>`)}</dialog>`;
  return `<div class="col-bar"><span class="grow"><span>${esc(text)}</span></span>
    <button class="btn sm" type="button" data-action="add-column">${ic('plus', 14)}${T('添加列', 'Add column')}</button></div>${dialog}`;
}
