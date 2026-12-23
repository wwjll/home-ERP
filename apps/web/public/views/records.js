import { api } from '../client.js';
import { ic } from '../icons.js';
import { T, locale } from '../preferences.js';
import { actionNames, actionTones, admin, button, can, card, choose, currency, date, empty, esc, field, fieldName, filterValues, finalStates, fold, form, importField, importedTag, inline, isoDate, kinds, label, link, lookup, manageColumns, money, notes, page, pageName, pill, product, productCell, quantity, sectionHead, send, stack, table, tag, time, warehouse } from './shared.js';
import { artScale, boxCards, boxLabel, boxTotals, boxView, boxViewSwitch } from './box-cards.js';

function orderLine(products, item = {}) {
  return `<div class="order-line">${product(products, item.productId)}${quantity(item.quantity)}${button('remove-line', T('移除', 'Remove'), '', '', 'ghost')}</div>`;
}
// TSK-07: a stock line offered for linking to a task, with its warehouse so the new-task form can filter by warehouse.
function stockSelect(options) {
  // A line that belongs to an outbound order is linked whole, so its quantity is locked.
  const choices = options.map((line) => `<option value="${esc(line.id)}" data-warehouse="${esc(line.warehouseId)}" data-qty="${line.quantity}"${line.recordId ? ' data-whole' : ''}>${esc([line.code, label(line.status),
    T(`${line.quantity} 件`, `${line.quantity} units`), ...(line.recordId ? [T('整行关联', 'linked whole')] : []), ...(line.notes ? [line.notes.slice(0, 30)] : [])].join(' · '))}</option>`).join('');
  return `<label class="field"><span class="lbl">${T('库存明细', 'Stock line')}</span><select class="input" name="stockLineId" required>
    <option value="">${T('请选择库存明细', 'Select a stock line')}</option>${choices}</select></label>`;
}
const stockRow = (options) => `<div class="order-line">${stockSelect(options)}${quantity()}${button('remove-stock-row', T('移除', 'Remove'), '', '', 'ghost')}</div>`;
// OUT-06: length, width and height have their own number fields; the form joins them as L×W×H.
function sizeField(sizeCm = '') {
  const sides = sizeCm ? sizeCm.split(/\s*[×xX*]\s*/) : [];
  const dimensions = [[T('长（cm）', 'Length (cm)'), 'L'], [T('宽（cm）', 'Width (cm)'), 'W'], [T('高（cm）', 'Height (cm)'), 'H']];
  const inputs = dimensions.map(([name, short], index) => `<div class="size-dimension"><span class="size-dimension-label">${name}<span>${short}</span></span><input class="input" type="number" data-side min="0.1" max="500" step="any"
    inputmode="decimal" placeholder="cm" aria-label="${T(`${name}（厘米）`, `${name} in cm`)}" value="${esc(sides[index] ?? '')}"></div>`).join('');
  return `<div class="field"><span class="lbl">${T('尺寸（厘米，选填）', 'Size in cm (optional)')}</span><div class="size-input">${inputs}</div></div>`;
}
// A single box edited on its own (plan dialogs) has no numbered header and cannot be removed.
function orderBox(products, box = {}, removable = true) {
  const lines = (box.items?.length ? box.items : [{}]).map((item) => orderLine(products, item)).join('');
  const head = removable ? `<div class="home-block-h"><span class="home-title box-title">${T('箱', 'Box')}</span>
    ${button('remove-box', T('移除这箱', 'Remove box'), '', '', 'ghost')}</div>` : '';
  return `<div class="home-block order-box" data-box>${head}` +
    inline(sizeField(box.sizeCm) +
      field(T('重量（千克，选填）', 'Weight in kg (optional)'), 'weightKg', 'type="number" min="0" step="any" max="1000" inputmode="decimal"', box.weightKg ?? '')) +
    // OUT-06: the label is uploaded from the order detail; editing keeps the current one.
    `<input type="hidden" name="label" value="${esc(box.label ?? '')}">` +
    `<div class="lines" data-lines>${lines}</div><div>${button('add-line', T('添加产品', 'Add product'), '', '', 'ghost')}</div></div>`;
}
function recordForm(kind, actor, warehouses, products, existing, stockOptions = []) {
  const common = field(T('标题', 'Title'), 'title', 'required maxlength="120"', existing?.title) + notes(existing?.notes);
  const details = existing?.details || {};
  const attrs = `data-kind="${kind}" data-id="${existing?.id || ''}"`;
  if (kind === 'outboundOrder') {
    // CF-10: a new plan has no inbound number; each shipment batch sets its own (2026-12-21).
    const order = inline((existing ? '' : warehouse(warehouses, actor)) +
      field(T('目的地（商业仓地址，选填）', 'Destination (commercial warehouse, optional)'), 'destination', 'maxlength="200"', details.destination) +
      (existing ? field(T('入库单号', 'Inbound number'), 'inboundNumber', 'maxlength="100"', details.inboundNumber) : ''));
    const boxes = (details.boxes ?? (details.items ? [{ items: details.items }] : [{}])).map((box) => orderBox(products, box)).join('');
    return form('record', common + order + (existing ? '' : importField(actor)) +
      `<div class="field"><span class="lbl">${T('箱子（产品合计按各箱相加）', 'Boxes (item totals add up the boxes)')}</span><div class="boxes" data-boxes>${boxes}</div></div>
      <div>${button('add-box', T('添加一箱', 'Add box'), '', '', 'ghost')}</div><template data-box-template>${orderBox(products)}</template>
      <template data-line-template>${orderLine(products)}</template>` +
      send(existing ? T('保存修改', 'Save changes') : T('保存计划（立即装箱）', 'Save plan (boxes stock now)')), attrs);
  }
  if (kind === 'task') {
    const stock = `<div class="field"><span class="lbl">${T('关联库存（选填）', 'Linked stock (optional)')}</span><div class="lines" data-task-stock></div>
      <div>${button('add-task-stock', T('添加库存行', 'Add stock line'), '', '', 'ghost')}</div><template data-stock-template>${stockRow(stockOptions)}</template></div>`;
    return form('record', common + inline(warehouse(warehouses, actor) + field(T('截止日期', 'Due date'), 'due', 'type="date"') +
      field(T('固定报酬', 'Fixed reward'), 'reward', 'type="number" min="0" step="0.01"', 0) + currency()) +
      field(T('参考链接', 'Reference URL'), 'referenceUrl', 'type="url"') + stock + send(T('发布并指派', 'Assign task')), attrs);
  }
  return form('record', common + inline((warehouses.length > 1 ? warehouse(warehouses, actor) : '') + choose(T('申请类型', 'Request type'), 'category', [['reimbursement', label('reimbursement')], ['workClaim', label('workClaim')]]) +
    field(T('金额', 'Amount'), 'amount', 'type="number" min="0.01" step="0.01" required') + currency() +
    field(T('日期', 'Date'), 'date', 'type="date" required', isoDate())) + send(T('提交申请', 'Submit request')), attrs);
}
export async function recordList(actor, key, raw = '') {
  const kind = kinds[key];
  const orders = key === 'orders';
  const [records, warehouses, products, fields, people, stockOptions] = await Promise.all([api('/records?kind=' + kind), api('/warehouses'), api('/products'),
    orders ? api('/order-fields') : { definitions: [], values: [] }, orders && admin(actor) ? api('/people') : [], kind === 'task' && admin(actor) ? api('/task-stock') : []]);
  const warehouseNames = lookup(warehouses);
  const create = (kind === 'outboundOrder' && !admin(actor) && warehouses.length && products.length) ||
    (kind === 'task' && admin(actor) && warehouses.length) || (kind === 'request' && !admin(actor) && warehouses.length);
  const createTitle = { outboundOrder: T('新建工单', 'New outbound order'), task: T('发布任务', 'New task'), request: T('新建核销', 'New request') }[kind];
  const createForm = create ? fold(createTitle, recordForm(kind, actor, warehouses, products, undefined, stockOptions)) : '';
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
  // a completed order without batches lists under History. The time range matches each row's created time.
  const scoped = !orders ? records : records.filter((row) => userWarehouses.some((home) => home.id === row.warehouseId) &&
    (!warehouseId || row.warehouseId === warehouseId));
  const entries = scoped.flatMap((row) => {
    const batches = orders ? row.details?.batches : undefined;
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
      aria-label="${T('入库单号', 'Inbound number')} · ${esc(batch.name)}">`;
  };
  const entryHref = ({ row, batch }) => `#${key}/${row.id}` + (batch ? '/' + batch.id : '');
  const titleCell = (entry) => {
    const { row, batch } = entry;
    const title = `<a class="bold" href="${esc(entryHref(entry))}">${esc(batch?.name ?? row.title)}</a>`;
    return batch ? `<div class="cell-2">${title}<span class="c3 t-xs">${esc(row.title)}</span></div>` : title;
  };
  const rowsOf = (part, inbound) => part.map((entry) => ({
    href: entryHref(entry),
    cells: [titleCell(entry), esc(warehouseNames[entry.row.warehouseId]?.name), ...(orders ? [] : [pill(entry.row.state)]),
      ...(orders ? [`<span class="c3">${time(entry.created)}</span>`] : []), `<span class="c3">${time(entry.row.updatedAt)}</span>`,
      ...(inbound ? [inboundCell(entry)] : []), ...fields.definitions.map((definition) => customCell(entry.row, definition))],
  }));
  const customHeader = (definition) => {
    const notes = [definition.warehouseId && (admin(actor) || warehouses.length > 1) ? T('仅 ', 'Only ') + warehouseNames[definition.warehouseId]?.name : '',
      admin(actor) && definition.visibility === 'admin' ? T('仅管理员可见', 'Admin only') : ''].filter(Boolean);
    const filled = fields.values.filter((entry) => entry.fieldId === definition.id && entry.value).length;
    const remove = manage ? `<button class="icon-btn th-del" type="button" data-action="delete-field" data-id="${definition.id}" data-name="${esc(fieldName(definition))}" data-count="${filled}"
      title="${T('删除这一列', 'Delete column')}" aria-label="${T('删除这一列', 'Delete column')}">${ic('trash', 13)}</button>` : '';
    return { html: `<div class="th-field"><span class="cell-2"><span>${esc(fieldName(definition))}</span>${notes.length ? `<span class="th-note">${esc(notes.join(' · '))}</span>` : ''}</span>${remove}</div>` };
  };
  // Outbound lists drop the Status column: the section dot carries the stage (docs/ui/style.md, decided 2026-12-15).
  const headersOf = (inbound) => [T('记录', 'Record'), T('仓库', 'Warehouse'), ...(orders ? [T('创建时间', 'Created')] : [T('状态', 'Status')]), T('更新时间', 'Updated'),
    ...(inbound ? [T('入库单号', 'Inbound number')] : []), ...fields.definitions.map(customHeader)];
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
  const text = T(`${count} 个自定义列 · 直接修改单元格，离开输入框即保存。记录、仓库、时间和入库单号是固定列。`,
    `${count} custom ${count === 1 ? 'column' : 'columns'} · Edit cells in place; a change saves when you leave the cell. Record, warehouse, times and inbound number are fixed columns.`);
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

const fileLink = (file) => `<a href="/api/files/${encodeURIComponent(file.id)}" download>${ic('file', 14)} ${esc(file.name)}</a>`;

// `extra` adds a prefix to the box number cell and trailing columns, used by shipping plans and batches.
// `extra.labelRec` is the record id when the user may upload box labels (OUT-06).
function boxTable(boxes, products, files, extra = {}) {
  const { number = (_box, index) => index + 1, heads = [], cells = () => [], labelRec } = extra;
  const rows = boxes.map((box, index) => {
    const quantity = box.items.reduce((sum, item) => sum + item.quantity, 0);
    const contents = box.items.map((item) => `<span class="mono">${esc(products[item.productId]?.code ?? '?')}</span> × ${item.quantity}`).join('<br>');
    const n = number(box, index);
    const numberCell = extra.selectable && !box.restoreBlocked
      ? `<label class="box-pick"><input type="checkbox" data-shipment-pick hidden disabled data-units="${quantity}" value="${esc(box.id)}"
          aria-label="${T(`选择第 ${n} 箱`, `Select box ${n}`)}"><span>${n}</span></label>` : n;
    return [numberCell, contents, quantity, esc(box.sizeCm || '—'), box.weightKg ?? '—', boxLabel(box, index, files, labelRec), ...cells(box)];
  });
  // OUT-06: the volume adds up each box's L×W×H in cm and shows in m³.
  const { units, volume: totalVolume, weight: totalWeight } = boxTotals(boxes);
  const boxNo = T('箱号', 'Box no.');
  const edit = T('选择箱子', 'Select boxes');
  const numberHead = extra.selectable ? { html: `<div class="box-select-head">
    <label class="box-pick"><input type="checkbox" data-shipment-all hidden disabled
      aria-label="${T('全选可操作的箱子', 'Select all eligible boxes')}"><span>${boxNo}</span></label>
    <button type="button" class="icon-btn" data-action="toggle-box-selection" aria-expanded="false"
      aria-label="${edit}" title="${edit}">${ic('pencil', 15)}</button></div>` } : boxNo;
  return `<div class="box-tbl">${table([numberHead, T('产品', 'Product'), T('数量', 'Quantity'), T('尺寸（厘米）', 'Size (cm)'), T('重量（千克）', 'Weight (kg)'), T('箱唛', 'Label'), ...heads],
    rows, '', [2, 4], [T(`合计（${boxes.length} 箱）`, `Total (${boxes.length} ${boxes.length === 1 ? 'box' : 'boxes'})`), '', units, totalVolume, totalWeight, '', ...heads.map(() => '')])}</div>`;
}

// OUT-10: scope quantities and actions to the opened row, keeping original box numbers.
function shipmentView(info, batchId) {
  const batch = batchId ? info.batches.find(entry => entry.id === batchId) : undefined;
  if (batchId && !batch) throw new Error(T('找不到这个送仓批次。', 'Shipment batch not found.'));
  const boxes = (batch ?? info).boxes.filter(box => box.status === (batch?.state ?? 'planned'));
  const numbers = new Map(info.boxes.map((box, index) => [box.id, index + 1]));
  const totals = new Map();
  for (const box of boxes) {
    for (const { productId, quantity } of box.items) totals.set(productId, (totals.get(productId) ?? 0) + quantity);
  }
  const items = Array.from(totals, ([productId, quantity]) => ({ productId, quantity }));
  return { batch, boxes, numbers, items, units: items.reduce((sum, item) => sum + item.quantity, 0) };
}

// OUT-06: the bar above a card group: the selection pencil and select-all, the group totals and its controls.
function cardBar(boxes, selectable, controls = '') {
  const edit = T('选择箱子', 'Select boxes');
  const pencil = selectable ? `<button type="button" class="icon-btn bx-pencil" data-action="toggle-box-selection" aria-expanded="false"
    aria-label="${edit}" title="${edit}">${ic('pencil', 15)}</button><label class="box-pick" data-selection-only hidden><input type="checkbox" data-shipment-all hidden disabled
    aria-label="${T('全选可操作的箱子', 'Select all eligible boxes')}"><span>${T('全选', 'All')}</span></label>` : '';
  const { units, volume, weightKg } = boxTotals(boxes);
  const parts = [T(`${boxes.length} 箱`, `${boxes.length} ${boxes.length === 1 ? 'box' : 'boxes'}`), T(`${units} 件`, `${units} units`), volume, weightKg].filter((part) => part !== '—');
  return `<div class="bx-bar">${pencil}<span class="c3 t-sm">${esc(parts.join(' · '))}</span><span class="grow"></span>${controls}</div>`;
}

function planSections(record, actor, products, productNames, files, labelRec, view) {
  const info = record.details;
  const { boxes, numbers } = view;
  const partner = !admin(actor);
  const boxActions = (box) => partner ? `<div class="toolbar">${button('open-dialog', T('编辑', 'Edit'), '', `data-dialog="box-${esc(box.id)}"`)}
    ${button('release-box', T('解除', 'Release'), box.id, `data-plan="${esc(record.id)}"`, 'danger')}</div>` : '';
  const lineTemplate = `<template data-line-template>${orderLine(products)}</template>`;
  const boxDialog = (box) => `<dialog class="modal wide" data-dialog="box-${esc(box.id)}">${form('plan-box', `<h2>${T(`编辑第 ${numbers.get(box.id)} 箱`, `Edit box ${numbers.get(box.id)}`)}</h2>
    <div data-boxes>${orderBox(products, box, false)}</div>${lineTemplate}
    <p class="t-xs c3">${T('保存后只调整差额：多出的数量从可用库存装箱，减少的数量释放为可用。', 'Only the difference changes: extra units are boxed from available stock and removed units become available.')}</p>
    <div class="form-foot"><button type="button" class="btn" data-action="close-dialog">${T('取消', 'Cancel')}</button>
    <button type="submit" class="btn primary">${T('保存', 'Save')}</button></div>`, `data-id="${esc(record.id)}" data-box="${esc(box.id)}"`)}</dialog>`;
  const planTable = boxes.length ? boxTable(boxes, productNames, files, {
    number: box => numbers.get(box.id), selectable: partner, labelRec, heads: partner ? [T('状态', 'Status'), T('操作', 'Actions')] : [T('状态', 'Status')],
    cells: (box) => partner ? [pill(box.status), boxActions(box)] : [pill(box.status)],
  }) : empty(T('暂无待分批的箱子。', 'No boxes awaiting assignment.'));
  const batchForm = partner && boxes.length ? card(T('安排实际送仓', 'Create shipment batch'), form('batch', inline(
    field(T('批次名称', 'Batch name'), 'name', `required maxlength="120" placeholder="${T('例如：批次 C', 'e.g. Batch C')}"`) +
    field(T('送仓日期（选填）', 'Date (optional)'), 'date', 'type="date"')) +
    `<p class="t-xs c3">${T('先在上面的表格里勾选要送的箱子。选入批次的箱子在完成或转回前不能修改或解除。', 'Select the boxes in the table above first. Boxes in a batch cannot be edited or released until they are completed or returned.')}</p>` +
    send(T('创建送仓批次', 'Create batch')), `data-id="${esc(record.id)}"`)) : '';
  const addBox = partner ? fold(T('添加一箱', 'Add box'), form('plan-box', `<div data-boxes>${orderBox(products, {}, false)}</div>${lineTemplate}` +
    send(T('添加并装箱', 'Add and box stock')), `data-id="${esc(record.id)}"`)) : '';
  const editPlan = partner ? fold(T('编辑', 'Edit'), form('plan', field(T('标题', 'Title'), 'title', 'required maxlength="120"', record.title) + notes(record.notes) +
    field(T('目的地（商业仓地址，选填）', 'Destination (commercial warehouse, optional)'), 'destination', 'maxlength="200"', info.destination) +
    send(T('保存', 'Save')), `data-id="${esc(record.id)}"`), 'sliders') : '';

  const { assigned, total } = info.progress;
  const counter = batchForm ? '<span class="t-sm c3" data-shipment-count aria-live="polite"></span>' : '';
  const title = T(`计划箱（已转 ${assigned}/${total} 箱）`, `Plan boxes (${assigned}/${total} assigned)`);
  if (boxView() === 'cards') {
    // OUT-06: a plan card opens in place; the partner (or an admin acting as one) edits or releases the box there.
    const footer = (extra, submit) => `<div class="bx-foot">${extra}<span class="grow"></span>
      <button type="button" class="btn sm" data-action="bx-cancel">${T('取消', 'Cancel')}</button><button type="submit" class="btn sm primary">${submit}</button></div>`;
    const editForm = (box) => form('plan-box', `<div data-boxes>${orderBox(products, box, false)}</div>${lineTemplate}` +
      `<p class="t-xs c3">${T('保存后只调整差额：多出的数量从可用库存装箱，减少的数量释放为可用。', 'Only the difference changes: extra units are boxed from available stock and removed units become available.')}</p>` +
      footer(button('release-box', T('解除装箱', 'Release'), box.id, `data-plan="${esc(record.id)}"`, 'ghost danger'), T('保存', 'Save')),
      `data-id="${esc(record.id)}" data-box="${esc(box.id)}"`);
    const addForm = partner ? form('plan-box', `<div data-boxes>${orderBox(products, {}, false)}</div>${lineTemplate}` + footer('', T('添加并装箱', 'Add and box stock')),
      `data-id="${esc(record.id)}"`) : '';
    const cards = boxes.length || partner ? boxCards(boxes, {
      number: box => numbers.get(box.id), products: productNames, files, labelRec, selectable: Boolean(batchForm), edit: partner ? editForm : undefined, add: addForm,
      note: T('代为操作合作伙伴后才能修改箱子。', 'Act as the partner to edit boxes.'),
    }) : empty(T('暂无待分批的箱子。', 'No boxes awaiting assignment.'));
    const heading = sectionHead(title, boxViewSwitch());
    const bar = boxes.length ? cardBar(boxes, Boolean(batchForm), counter) : '';
    const group = batchForm ? `<div class="stack" data-shipment-group>${bar}${cards}<div data-selection-only hidden>${batchForm}</div></div>` : bar + cards;
    return editPlan + heading + group;
  }
  const heading = sectionHead(title, `<div class="toolbar">${counter}${boxViewSwitch()}</div>`);
  const selection = batchForm ? `<div class="stack" data-shipment-group>${heading}${planTable}<div data-selection-only hidden>${batchForm}</div></div>`
    : heading + planTable;
  return editPlan + selection + (partner ? boxes.map(boxDialog).join('') : '') + addBox;
}

function batchSection(record, actor, productNames, files, labelRec, view) {
  const { batch, boxes, numbers } = view;
  const counts = T(`完成 ${batch.completed} · 转回 ${batch.returned} · 送仓中 ${batch.processing}`,
    `${batch.completed} completed · ${batch.returned} returned · ${batch.processing} processing`);
  const reasons = {
    assigned: T('已分配到其他批次', 'Assigned elsewhere'),
    released: T('已解除装箱', 'Unpacked'),
    edited: T('箱内商品或规格已改', 'Contents or dimensions changed'),
  };
  const cards = boxView() === 'cards';
  const scale = artScale(batch.boxes);
  const notes = {
    processing: T('送仓中的箱子内容锁定，转回计划后才能修改。', 'Boxes in a shipment are locked; return them to the plan to change them.'),
    completed: T('已完成的箱子只读，需要修改时先转回计划。', 'Completed boxes are read-only; return them to the plan to change them.'),
    returned: T('已转回的箱子在计划箱里修改。', 'Returned boxes are edited among the plan boxes.'),
  };

  function tableFor(list, summary = '', compact = false) {
    const state = list[0].status;
    const returned = state === 'returned';
    // OUT-07 and OUT-08: every batch action is the partner's; admins see batches read-only and act as the partner (2026-12-20).
    const ops = admin(actor) ? [] : returned ? ['restore'] : state === 'processing' ? ['complete', 'return'] : state === 'completed' ? ['return'] : [];
    const selectable = ops.length > 0 && list.some(box => !box.restoreBlocked);
    const captions = { restore: T('恢复送仓', 'Restore'), complete: T('完成', 'Complete'), return: T('转回计划', 'Return to plan') };
    const action = selectable ? ops.map((op, index) => button('shipment-selection', captions[op], batch.id,
      `disabled data-plan="${esc(record.id)}" data-name="${esc(batch.name)}" data-op="${op}" data-state="${state}" data-version="${record.updatedAt}"`, index ? '' : 'primary')).join('') : '';
    const counter = selectable ? '<span class="t-sm c3" data-shipment-count aria-live="polite"></span>' : '';
    const controls = action ? `<div class="toolbar" data-selection-only hidden>${action}${counter}</div>` : '';
    if (cards) {
      // OUT-06: shipment cards are read-only; selecting them drives the batch actions as in the table.
      return `<div class="stack" data-shipment-group>${cardBar(list, Boolean(selectable), controls)}${boxCards(list, {
        number: box => numbers.get(box.id) ?? '—', products: productNames, files, labelRec: returned ? undefined : labelRec, scale, compact,
        selectable: Boolean(selectable), reasons, note: notes[state] ?? '',
      })}</div>`;
    }
    const table = boxTable(list, productNames, files, {
      number: box => numbers.get(box.id) ?? '—', selectable, labelRec: returned ? undefined : labelRec, heads: [T('状态', 'Status')],
      cells: box => [box.restoreBlocked ? `<span class="t-xs c3">${esc(reasons[box.restoreBlocked])}</span>` : pill(box.status)],
    });
    const toolbar = summary ? `<div class="toolbar">${summary}${controls}</div>` : controls;
    return `<div class="stack" data-shipment-group>${toolbar}${table}</div>`;
  }

  const previous = (status, title) => {
    const list = batch.boxes.filter(box => box.status === status);
    return list.length ? fold(`${title} (${list.length})`, tableFor(list, '', true), 'box') : '';
  };
  const title = batch.date || T('送仓批次', 'Shipment batch');
  const summary = `<span class="t-sm c3">${esc(counts)}</span>`;
  const head = `<div class="toolbar">${cards ? summary : ''}${boxViewSwitch()}</div>`;
  const main = boxes.length ? tableFor(boxes, cards ? '' : summary) : stack((cards ? '' : summary) + empty(T('该批次没有已送仓的箱子。', 'No boxes shipped in this batch.')));
  // OUT-08 and CF-10: the partner, or an admin acting as one, edits the batch name, date and inbound number (2026-12-21).
  const edit = admin(actor) ? '' : fold(T('编辑', 'Edit'), form('batch-edit', inline(
    field(T('批次名称', 'Batch name'), 'name', 'required maxlength="120"', batch.name) +
    field(T('送仓日期（选填）', 'Date (optional)'), 'date', 'type="date"', batch.date ?? '') +
    field(T('入库单号', 'Inbound number'), 'inboundNumber', 'maxlength="100"', batch.inboundNumber ?? '')) +
    send(T('保存', 'Save')), `data-id="${esc(record.id)}" data-batch="${esc(batch.id)}"`), 'sliders');
  return edit + card(title, main, head) +
    (batch.processing ? previous('completed', T('已完成', 'Completed')) : '') +
    previous('returned', T('已转回计划', 'Returned to plan'));
}

export function fileTable(files, manage = false) {
  // FILE-02: files have no expiry; the upload time is what the storage cap clears by.
  const rows = files.map((file) => {
    const name = file.state === 'stored' ? fileLink(file) : esc(file.name);
    const row = [name, tag(label(file.category)), file.state === 'cleared' ? pill('cleared', T('文件已清理', 'File cleared')) : pill(file.state),
      date(file.uploadedAt)];
    if (manage) {
      row.unshift(file.state === 'stored' ? `<input type="checkbox" name="fileId" form="bulk-files" value="${file.id}" aria-label="${esc(file.name)}">` : '');
      const key = Object.keys(kinds).find((name) => kinds[name] === file.entity);
      row.push(`<a href="#${key}/${file.rec}">${esc(label(file.entity))} · ${file.rec.slice(0, 8)}</a>`);
    } else {
      row.push(file.canDelete ? button('delete-file', T('删除', 'Delete'), file.id, '', 'danger') : '');
    }
    return row;
  });
  const cols = manage
    ? [T('选择', 'Select'), T('文件', 'File'), T('分类', 'Category'), T('状态', 'Status'), T('上传时间', 'Uploaded'), T('关联记录', 'Record')]
    : [T('文件', 'File'), T('分类', 'Category'), T('状态', 'Status'), T('上传时间', 'Uploaded'), ''];
  return table(cols, rows, T('没有附件。', 'No attachments.'));
}

const historyFields = {
  title: ['标题', 'Title'], notes: ['备注', 'Notes'], destination: ['目的地', 'Destination'], inboundNumber: ['入库单号', 'Inbound number'],
  items: ['产品合计', 'Item totals'], boxes: ['箱子', 'Boxes'], reason: ['原因', 'Reason'], state: ['状态', 'Status'],
  import: ['补录', 'Imported'], date: ['原始日期', 'Original date'], result: ['结果', 'Result'],
  stockLine: ['库存明细', 'Stock line'], code: ['产品', 'Product'], quantity: ['数量', 'Quantity'], status: ['库存状态', 'Stock status'],
  splitFrom: ['拆自', 'Split from'], settled: ['已结算', 'Settled'], task: ['任务', 'Task'],
};
const historyField = (key) => historyFields[key] ? T(...historyFields[key]) : key;
function historyValue(key, value, products) {
  if (value === undefined || value === null || value === '') return '—';
  const items = (list) => list.map((item) => `${products[item.productId]?.code ?? '?'} × ${item.quantity}`).join(', ');
  if (key === 'items' && Array.isArray(value)) return items(value);
  if (key === 'boxes' && Array.isArray(value)) return value.map((box, index) => `${T('箱', 'Box')} ${index + 1}: ${items(box.items ?? [])}`).join('\n');
  if (key === 'state' || key === 'status') return label(value);
  if (typeof value === 'boolean') return value ? T('是', 'Yes') : T('否', 'No');
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
function historyActor(event) {
  const actor = event.actorName ?? label('system');
  return event.onBehalfOfName ? T(`${actor} 代 ${event.onBehalfOfName}`, `${actor} for ${event.onBehalfOfName}`) : actor;
}
// AUD-01: updates store `changes: { field: { from, to } }`; entries written before 2026-12-15 keep a whole `from`/`to` pair or a state pair.
function historyChanges(payload) {
  if (payload.changes) return payload.changes;
  const { from, to } = payload;
  if (typeof from === 'string' || typeof to === 'string') return { state: { from, to } };
  if (!from || !to || typeof from !== 'object' || typeof to !== 'object') return {};
  return Object.fromEntries([...new Set([...Object.keys(from), ...Object.keys(to)])]
    .filter((key) => JSON.stringify(from[key]) !== JSON.stringify(to[key])).map((key) => [key, { from: from[key], to: to[key] }]));
}
function historyDialog(event, products) {
  const { from: _from, to: _to, changes: _changes, visibility: _visibility, ...rest } = event.payload;
  const { state, ...fields } = historyChanges(event.payload);
  const meta = [[T('时间', 'Time'), time(event.time)], [T('操作人', 'Actor'), esc(historyActor(event))], [T('动作', 'Action'), esc(label(event.action))]];
  if (state) meta.push([T('状态', 'Status'), `${esc(label(state.from))} → ${esc(label(state.to))}`]);
  for (const [key, value] of Object.entries(rest)) meta.push([esc(historyField(key)), esc(historyValue(key, value, products))]);
  const changed = Object.entries(fields);
  const changes = changed.length ? table([T('字段', 'Field'), T('原值', 'Before'), T('新值', 'After')], changed.map(([key, change]) => [
    esc(historyField(key)), `<span class="pre-line">${esc(historyValue(key, change.from, products))}</span>`, `<span class="pre-line">${esc(historyValue(key, change.to, products))}</span>`,
  ])) : '';
  return `<dialog class="modal wide" data-dialog="history-${esc(event.id)}"><div class="dlg-top"><h2 class="grow">${T('变更详情', 'Change details')}</h2>
    <button class="icon-btn" type="button" data-action="close-dialog" aria-label="${T('关闭', 'Close')}">${ic('x', 16)}</button></div>
    <dl class="meta">${meta.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('')}</dl>${changes}</dialog>`;
}
function historyList(history, products) {
  return `<div class="hist">${history.map((event) => {
    const state = historyChanges(event.payload).state;
    const next = state ? ' → ' + label(state.to) : '';
    return `<button class="hist-row" type="button" data-action="open-dialog" data-dialog="history-${esc(event.id)}">
      <span class="hist-text">${esc(label(event.action) + next + ' · ' + historyActor(event))}</span><span class="hist-time">${time(event.time)}</span></button>${historyDialog(event, products)}`;
  }).join('')}</div>`;
}
// TSK-07: the stock lines a task covers; the admin and the assigned partner link and unlink them while the task is open.
function taskStockCard(record, options) {
  const units = record.stock.reduce((sum, line) => sum + line.quantity, 0);
  const rows = record.stock.map((line) => [`<span class="bold mono">${esc(line.code)}</span>`, String(line.quantity), pill(line.status),
    line.settled ? T('是', 'Yes') : T('否', 'No'), `<span class="c3">${esc(line.notes.slice(0, 40))}</span>`,
    record.stockEditable ? button('unlink-stock', T('移除', 'Remove'), record.id, `data-line="${esc(line.id)}"`, 'ghost') : '']);
  const list = table([T('产品', 'Product'), T('数量', 'Quantity'), T('状态', 'Status'), T('已结算', 'Settled'), T('备注', 'Notes'), ''], rows,
    T('还没有关联库存。', 'No stock linked yet.'), [1]);
  const choices = options.filter((line) => line.warehouseId === record.warehouseId);
  const add = !record.stockEditable ? '' : choices.length
    ? form('task-stock', `<div class="order-line">${stockSelect(choices)}${quantity()}<button class="btn" type="submit">${T('关联', 'Link')}</button></div>`, `data-id="${esc(record.id)}"`)
    : `<p class="c3 t-sm">${T('这个仓库没有可关联的库存明细。', 'No stock line of this warehouse can be linked.')}</p>`;
  return card(T(`关联库存（${units} 件）`, `Linked stock (${units} ${units === 1 ? 'unit' : 'units'})`), stack(list + add));
}
// OUT-07: a completed order's box opens in place as a form; saving sends the whole order so shipped stock is reconciled.
function completedBoxForms(record, products) {
  const boxes = record.details.boxes;
  const lineTemplate = `<template data-line-template>${orderLine(products)}</template>`;
  const footer = (extra, submit) => `<div class="bx-foot">${extra}<span class="grow"></span>
    <button type="button" class="btn sm" data-action="bx-cancel">${T('取消', 'Cancel')}</button><button type="submit" class="btn sm primary">${submit}</button></div>`;
  const note = `<p class="t-xs c3">${T('保存后按差额调整已发货库存：多出的数量从可用库存扣除，减少的数量恢复为可用。', 'Shipped stock follows the difference: extra units come from available stock and removed units become available again.')}</p>`;
  const edit = (box) => {
    const index = boxes.indexOf(box);
    const remove = boxes.length > 1 ? button('remove-order-box', T('移除这箱', 'Remove box'), record.id, `data-index="${index}"`, 'ghost danger') : '';
    return form('order-box', `<div data-boxes>${orderBox(products, box, false)}</div>${lineTemplate}${note}` + footer(remove, T('保存', 'Save')),
      `data-id="${esc(record.id)}" data-index="${index}"`);
  };
  const add = form('order-box', `<div data-boxes>${orderBox(products, {}, false)}</div>${lineTemplate}${note}` + footer('', T('添加一箱', 'Add box')),
    `data-id="${esc(record.id)}"`);
  return { edit, add };
}
function orderDetailsForm(record) {
  const info = record.details;
  return form('order-details', field(T('标题', 'Title'), 'title', 'required maxlength="120"', record.title) + notes(record.notes) +
    inline(field(T('目的地（商业仓地址，选填）', 'Destination (commercial warehouse, optional)'), 'destination', 'maxlength="200"', info.destination) +
      field(T('入库单号', 'Inbound number'), 'inboundNumber', 'maxlength="100"', info.inboundNumber)) + send(T('保存修改', 'Save changes')), `data-id="${esc(record.id)}"`);
}
export async function recordDetail(actor, key, id, batchId) {
  const safe = encodeURIComponent(id);
  const [record, files, warehouses, products] = await Promise.all([api('/records/' + safe), api('/files?rec=' + safe), api('/warehouses'), api('/products')]);
  if (record.kind !== kinds[key]) throw new Error(T('找不到记录', 'Record not found'));
  const stockOptions = record.stockEditable ? await api('/task-stock') : [];
  const info = record.details;
  const warehouseNames = lookup(warehouses);
  const productNames = lookup(products);
  const meta = [[T('仓库', 'Warehouse'), esc(warehouseNames[record.warehouseId]?.name)], [T('创建时间', 'Created'), date(record.createdAt) + importedTag(record)]];
  if ('destination' in info) meta.push([T('目的地', 'Destination'), info.destination ? esc(info.destination) : '—'], [T('入库单号', 'Inbound number'), info.inboundNumber ? `<span class="mono">${esc(info.inboundNumber)}</span>` : '—']);
  if ('rewardCents' in info) meta.push([T('报酬', 'Reward'), money(info.rewardCents, info.currency)], [T('截止', 'Due'), esc(info.due || '—')], [T('参考', 'Reference'), link(info.referenceUrl)]);
  if ('requestedCents' in info) {
    meta.push([T('类型', 'Type'), esc(label(info.category))], [T('申请金额', 'Requested'), money(info.requestedCents, info.currency)],
      [T('批准金额', 'Approved'), info.approvedCents == null ? '—' : money(info.approvedCents, info.currency)], [T('日期', 'Date'), esc(info.date)]);
  }
  const details = `<dl class="meta">${meta.map(([name, value]) => `<div><dt>${esc(name)}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  const comment = [[T('备注', 'Notes'), record.notes], [T('结果', 'Result'), info.result], [T('原因', 'Reason'), record.reason]]
    .filter(([, text]) => text).map(([name, text]) => `<div class="note"><span class="t-xs c3">${esc(name)}</span>${esc(text)}</div>`).join('');
  // Item totals as a bar chart; app.js sets each bar's width from data-bar because the CSP blocks inline styles.
  const outbound = record.kind === 'outboundOrder';
  const view = outbound && record.state === 'planned' ? shipmentView(info, batchId) : undefined;
  const totals = view?.items ?? info.items ?? [];
  const largest = Math.max(1, ...totals.map((item) => item.quantity));
  const units = view?.units ?? totals.reduce((sum, item) => sum + item.quantity, 0);
  const items = totals.length ? `<div class="card bars">${totals.map((item) => `<div class="bar-row">${productCell(productNames[item.productId])}
    <div class="bar-track"><span class="bar-fill" data-bar="${(item.quantity / largest) * 100}"></span></div><b class="bar-val">${item.quantity}</b></div>`).join('')}</div>` : '';
  const itemsHead = sectionHead(T(`产品合计（${units} 件）`, `Item totals (${units} units)`));
  // OUT-07: the partner, or an admin acting as one, edits a completed order (2026-12-21).
  const completed = outbound && record.state === 'completed';
  const editCompleted = completed && !admin(actor);
  const labelRec = !finalStates.has(record.state) || editCompleted ? record.id : undefined;
  const cardView = boxView() === 'cards';
  const boxes = view?.batch ? batchSection(record, actor, productNames, files, labelRec, view)
    : view ? planSections(record, actor, products, productNames, files, labelRec, view)
    : info.boxes?.length ? sectionHead(T(`装箱明细（${info.boxes.length} 箱）`, `Boxes (${info.boxes.length})`), boxViewSwitch()) + (cardView
      ? `<div class="stack">${cardBar(info.boxes, false)}${boxCards(info.boxes, { products: productNames, files, status: record.state, labelRec,
        ...(editCompleted ? completedBoxForms(record, products) : {}),
        note: completed ? T('代为操作合作伙伴后才能修改箱子。', 'Act as the partner to edit boxes.') : '' })}</div>`
      : boxTable(info.boxes, productNames, files, { labelRec })) : '';
  // OUT-06: outbound orders show their state in the page header; tasks and requests keep the status card with their actions.
  const actionButtons = record.actions.map((action) => `<button type="submit" class="btn ${actionTones[action] || ''}" value="${action}">${esc(T(...actionNames[action]))}</button>`).join('');
  const transition = record.actions.length ? form('transition', `<div class="btn-col">${actionButtons}</div>`, `data-id="${record.id}" data-kind="${record.kind}" data-amount="${info.requestedCents ?? ''}"`)
    : `<div class="state-notice">${ic('info', 15)}${finalStates.has(record.state) ? T('记录已结案。', 'This record is final.') : T('当前没有你可执行的操作。', 'No actions available to you right now.')}</div>`;
  // On cards, a completed order's boxes are edited on each card, so its Edit order fold keeps the order details only.
  const orderForm = editCompleted && cardView ? orderDetailsForm(record) : recordForm(record.kind, actor, warehouses, products, record);
  const edit = editCompleted ? fold(T('编辑', 'Edit'), orderForm, 'sliders') : '';
  // REQ-01: a reimbursement takes a single evidence image.
  const reimbursement = info.category === 'reimbursement';
  const picker = `<label class="field"><span class="lbl">${T('选择文件', 'Choose file')}</span><input class="input" type="file" name="file" accept="${reimbursement ? 'image/*' : 'image/*,application/pdf'}" required></label>`;
  const category = reimbursement ? '<input type="hidden" name="category" value="evidence">' : choose(T('分类', 'Category'), 'category', [['label', label('label')], ['evidence', label('evidence')]], 'evidence');
  const uploadHint = reimbursement ? T('一笔报销只能上传一张凭据图片，最大 10 MB。', 'A reimbursement takes one evidence image, up to 10 MB.') : T('图片或 PDF，最大 10 MB。', 'Images and PDFs up to 10 MB.');
  const evidenceStored = reimbursement && files.some((file) => file.state === 'stored');
  const upload = (finalStates.has(record.state) && !editCompleted) || evidenceStored ? '' : form('upload', `<div class="inline-save">${category}${picker}<button type="submit" class="btn">${T('上传', 'Upload')}</button></div>
    <small class="c3 t-xs">${uploadHint}</small>`, `data-id="${record.id}" data-kind="${record.kind}"`);
  const back = `<a class="btn sm ghost" href="#${key}">${ic('chevL', 14)}${T('返回列表', 'Back to list')}</a>`;
  const kindTag = `<span class="pill nodot">${esc(label(record.kind))}</span>`;
  // PTN-03: the floating control acts as the partner who owns this record's warehouse.
  const partnerId = warehouseNames[record.warehouseId]?.partnerId;
  if (outbound) {
    // OUT-06: outbound orders have no details or status card, take files only as box labels, and their custom values are edited in the order list (CF-10).
    const body = (items ? itemsHead + items : '') + edit + boxes;
    return page(view?.batch?.name ?? record.title, stack(body), { top: kindTag + pill(view?.batch?.state ?? record.state) + back, partnerId });
  }
  const main = card(T('详情', 'Details'), stack(details + comment)) + (items ? itemsHead + items : '') + (record.stock ? taskStockCard(record, stockOptions) : '') +
    card(T('附件', 'Attachments'), stack(fileTable(files.filter((file) => file.state !== 'deleted')) + upload));
  // AUD-03: only the super admin receives history, and never for outbound orders.
  const side = card(T('状态', 'Status'), stack(`<div>${pill(record.state)}</div>` + transition)) +
    (record.history.length ? card(T('变更历史', 'Change history'), historyList(record.history, productNames)) : '');
  return page(record.title, `<div class="split"><div class="stack">${main}</div><aside class="stack">${side}</aside></div>`, {
    top: kindTag + back, partnerId,
  });
}
