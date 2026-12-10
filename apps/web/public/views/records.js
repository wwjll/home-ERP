import { api } from '../client.js';
import { ic } from '../icons.js';
import { T, locale } from '../preferences.js';
import { actionNames, actionTones, admin, button, can, card, choose, currency, date, editing, esc, field, fieldName, filterToolbar, filterValues, finalStates, fold, form, importField, importedTag, inline, isoDate, kinds, label, link, lookup, manageColumns, money, noMatch, notes, page, pageName, pill, product, productCell, quantity, sectionHead, send, stack, table, tag, time, tones, warehouse } from './shared.js';

function orderLine(products, item = {}) {
  return `<div class="order-line">${product(products, item.productId)}${quantity(item.quantity)}${button('remove-line', T('移除', 'Remove'), '', '', 'ghost')}</div>`;
}
function orderBox(products, box = {}) {
  const lines = (box.items?.length ? box.items : [{}]).map((item) => orderLine(products, item)).join('');
  return `<div class="home-block order-box" data-box><div class="home-block-h"><span class="home-title box-title">${T('箱', 'Box')}</span>
    ${button('remove-box', T('移除这箱', 'Remove box'), '', '', 'ghost')}</div>` +
    inline(field(T('尺寸（厘米，选填）', 'Size in cm (optional)'), 'sizeCm', 'maxlength="40" placeholder="45×40×31"', box.sizeCm ?? '') +
      field(T('重量（千克，选填）', 'Weight in kg (optional)'), 'weightKg', 'type="number" min="0" step="any" max="1000" inputmode="decimal"', box.weightKg ?? '') +
      field(T('箱唛文件名（选填）', 'Label filename (optional)'), 'label', 'maxlength="200"', box.label)) +
    `<div class="lines" data-lines>${lines}</div><div>${button('add-line', T('添加产品', 'Add product'), '', '', 'ghost')}</div></div>`;
}
function recordForm(kind, actor, warehouses, products, existing) {
  const common = field(T('标题', 'Title'), 'title', 'required maxlength="120"', existing?.title) + notes(existing?.notes);
  const details = existing?.details || {};
  const attrs = `data-kind="${kind}" data-id="${existing?.id || ''}"`;
  if (kind === 'outboundOrder') {
    const order = inline((existing ? '' : warehouse(warehouses, actor)) +
      field(T('目的地（商业仓地址，选填）', 'Destination (commercial warehouse, optional)'), 'destination', 'maxlength="200"', details.destination) +
      field(T('运单号', 'Tracking number'), 'tracking', '', details.tracking));
    const boxes = (details.boxes ?? (details.items ? [{ items: details.items }] : [{}])).map((box) => orderBox(products, box)).join('');
    return form('record', common + order + (existing ? '' : importField(actor)) +
      `<div class="field"><span class="lbl">${T('箱子（产品合计按各箱相加）', 'Boxes (item totals add up the boxes)')}</span><div class="boxes" data-boxes>${boxes}</div></div>
      <div>${button('add-box', T('添加一箱', 'Add box'), '', '', 'ghost')}</div><template data-box-template>${orderBox(products)}</template>
      <template data-line-template>${orderLine(products)}</template>` + send(existing?.state === 'completed' ? T('保存修改', 'Save changes') : T('保存草稿', 'Save draft')), attrs);
  }
  if (kind === 'task') {
    return form('record', common + inline(warehouse(warehouses, actor) + field(T('截止日期', 'Due date'), 'due', 'type="date"') +
      field(T('固定报酬', 'Fixed reward'), 'reward', 'type="number" min="0" step="0.01"', 0) + currency()) +
      field(T('参考链接', 'Reference URL'), 'referenceUrl', 'type="url"') + send(T('发布并指派', 'Assign task')), attrs);
  }
  return form('record', common + inline((warehouses.length > 1 ? warehouse(warehouses, actor) : '') + choose(T('申请类型', 'Request type'), 'category', [['reimbursement', label('reimbursement')], ['workClaim', label('workClaim')]]) +
    field(T('金额', 'Amount'), 'amount', 'type="number" min="0.01" step="0.01" required') + currency() +
    field(T('日期', 'Date'), 'date', 'type="date" required', isoDate())) + send(T('提交申请', 'Submit request')), attrs);
}
export async function recordList(actor, key, raw = '') {
  const kind = kinds[key];
  const [records, warehouses, products, fields] = await Promise.all([api('/records?kind=' + kind), api('/warehouses'), api('/products'),
    key === 'orders' ? api('/order-fields') : { definitions: [], values: [] }]);
  const warehouseNames = lookup(warehouses);
  const create = (kind === 'outboundOrder' && !admin(actor) && warehouses.length && products.length) ||
    (kind === 'task' && admin(actor) && warehouses.length) || (kind === 'request' && !admin(actor) && warehouses.length);
  const createTitle = { outboundOrder: T('新建工单', 'New outbound order'), task: T('发布任务', 'New task'), request: T('新建报销/核销', 'New request') }[kind];
  const createForm = create ? fold(createTitle, recordForm(kind, actor, warehouses, products)) : '';
  const manage = key === 'orders' && manageColumns(actor);
  const unlocked = manage && editing.columns;
  const columnBar = manage ? columnsBar(actor, warehouses, unlocked, fields.definitions.length) : '';
  const values = new Map(fields.values.map((entry) => [entry.recordId + '/' + entry.fieldId, entry.value]));
  const customCell = (row, definition) => {
    const value = values.get(row.id + '/' + definition.id) || '';
    const applies = !definition.warehouseId || definition.warehouseId === row.warehouseId;
    const editable = admin(actor) || (row.state === 'draft' && definition.visibility === 'edit');
    if (!unlocked || !applies || !editable) return value ? esc(value) : '<span class="c3">—</span>';
    return `<input class="cell-input" data-rec="${row.id}" data-field="${definition.id}" value="${esc(value)}" maxlength="500" aria-label="${esc(fieldName(definition))} · ${esc(row.title)}">`;
  };
  const orders = key === 'orders';
  const productCodes = Object.fromEntries(products.map((row) => [row.id, row.code]));
  const codesOf = (row) => [...new Set((row.details?.items || []).map((item) => productCodes[item.productId]).filter(Boolean))];
  const rowAttrs = (row) => {
    const search = [row.title, row.notes, row.details?.destination, row.details?.tracking, ...codesOf(row),
      ...fields.definitions.map((definition) => values.get(row.id + '/' + definition.id))].filter(Boolean).join(' ').toLowerCase();
    return `data-line data-state="${row.state}" data-warehouse="${esc(row.warehouseId)}" data-code="${esc(codesOf(row).join('|'))}" data-search="${esc(search)}"`;
  };
  const rows = records.map((row) => ({
    href: `#${key}/${row.id}`,
    cells: [`<a class="bold" href="#${key}/${row.id}">${esc(row.title)}</a>`, esc(warehouseNames[row.warehouseId]?.name), pill(row.state), `<span class="c3">${time(row.updatedAt)}</span>`,
      ...fields.definitions.map((definition) => customCell(row, definition))],
    ...(orders ? { attrs: rowAttrs(row) } : {}),
  }));
  const states = ['draft', 'submitted', 'completed', 'cancelled'];
  const codes = [...new Set(records.flatMap(codesOf))].sort();
  const filterBar = orders && records.length ? filterToolbar({
    target: key, values: filterValues(raw), count: true,
    fields: [['state', T('状态', 'Status'), states.map((state) => [state, label(state)])],
      ...(codes.length ? [['code', T('产品', 'Product'), codes.map((code) => [code, code])]] : []),
      ...(admin(actor) || warehouses.length > 1 ? [['warehouse', T('仓库', 'Warehouse'), warehouses.map((row) => [row.id, row.name])]] : [])],
    placeholder: T('搜索标题、目的地、运单号或自定义列', 'Search title, destination, tracking or custom columns'),
  }) : '';
  const customHeader = (definition) => {
    const notes = [definition.warehouseId && (admin(actor) || warehouses.length > 1) ? T('仅 ', 'Only ') + warehouseNames[definition.warehouseId]?.name : '',
      admin(actor) ? { admin: T('仅管理员可见', 'Admin only'), view: T('合作伙伴只读', 'Partners read only') }[definition.visibility] : ''].filter(Boolean);
    const remove = unlocked ? `<button class="icon-btn th-del" type="button" data-action="delete-field" data-id="${definition.id}" data-name="${esc(fieldName(definition))}"
      title="${T('删除这一列', 'Delete column')}" aria-label="${T('删除这一列', 'Delete column')}">${ic('trash', 13)}</button>` : '';
    return { html: `<div class="th-field"><span class="cell-2"><span>${esc(fieldName(definition))}</span>${notes.length ? `<span class="th-note">${esc(notes.join(' · '))}</span>` : ''}</span>${remove}</div>` };
  };
  const headers = [T('记录', 'Record'), T('仓库', 'Warehouse'), T('状态', 'Status'), T('更新时间', 'Updated'),
    ...fields.definitions.map(customHeader)];
  const subs = {
    outboundOrder: T('把可用库存从家庭仓发出；提交时装箱（冻结库存），完成时扣减。', 'Ship available stock; submitting boxes it (frozen) and completing deducts it.'),
    task: T('管理员指派给合作伙伴的工作，通过后计入结算。', 'Work assigned to partners; approved rewards go to settlement.'),
    request: T('合作伙伴提交的报销和核销，通过后计入结算。', 'Reimbursements and work claims; approved amounts go to settlement.'),
  };
  return page(pageName(key), stack(createForm + columnBar + filterBar + table(headers, rows) + (filterBar ? noMatch('line') : '')), { sub: subs[kind] });
}
function columnsBar(actor, warehouses, unlocked, count) {
  const text = unlocked
    ? T('自定义列已解锁：直接修改单元格，离开输入框即保存。记录、仓库、状态、更新时间是固定列，不能在这里修改。',
      'Custom columns are unlocked: edit cells in place; a change saves when you leave the cell. Record, warehouse, status and updated are fixed columns.')
    : T(`${count} 个自定义列 · 已锁定`, `${count} custom ${count === 1 ? 'column' : 'columns'} · locked`);
  const scope = admin(actor)
    ? choose(T('适用仓库', 'Warehouse scope'), 'warehouseId', [['', T('全部仓库', 'All warehouses')], ...warehouses.map((row) => [row.id, row.name])], '', false) +
      choose(T('合作伙伴权限', 'Partner access'), 'visibility', [['edit', T('可编辑', 'Can edit')], ['view', T('只读', 'Read only')], ['admin', T('仅管理员可见', 'Admin only')]])
    : warehouse(warehouses, actor);
  const dialog = `<dialog class="modal" data-dialog="add-column">${form('add-field', `<h2>${T('添加自定义列', 'Add custom column')}</h2>
    ${inline(field(T('中文列名', 'Chinese name'), 'nameZh', 'required maxlength="60"') + field(T('英文列名', 'English name'), 'name', 'required maxlength="60"'))}
    <p class="t-xs c3">${T('两种语言都要填，界面按当前语言显示对应的列名。', 'Both names are required; the table shows the one for the current language.')}</p>
    ${scope ? inline(scope) : ''}<div class="form-foot"><button type="button" class="btn" data-action="close-dialog">${T('取消', 'Cancel')}</button>
    <button type="submit" class="btn primary">${T('添加列', 'Add column')}</button></div>`)}</dialog>`;
  return `<div class="col-bar${unlocked ? ' open' : ''}"><span class="grow">${ic(unlocked ? 'unlock' : 'lock', 15)}<span>${esc(text)}</span></span>
    ${unlocked ? `<button class="btn sm" type="button" data-action="add-column">${ic('plus', 14)}${T('添加列', 'Add column')}</button>` : ''}
    <button class="btn sm${unlocked ? ' primary' : ''}" type="button" data-action="columns-lock" aria-pressed="${unlocked}">${ic(unlocked ? 'lock' : 'unlock', 14)}${unlocked ? T('完成并锁定', 'Done and lock') : T('解锁编辑', 'Unlock to edit')}</button></div>${dialog}`;
}

const fileExpired = (file) => file.state === 'expired' || (file.state === 'stored' && file.expiresAt != null && file.expiresAt <= Date.now());
const fileLink = (file) => `<a href="/api/files/${encodeURIComponent(file.id)}" download>${ic('file', 14)} ${esc(file.name)}</a>`;

function boxTable(boxes, products, files) {
  let units = 0;
  let weight = 0;
  let weighed = 0;
  const rows = boxes.map((box, index) => {
    const quantity = box.items.reduce((sum, item) => sum + item.quantity, 0);
    units += quantity;
    if (box.weightKg != null) {
      weight += box.weightKg;
      weighed += 1;
    }
    const contents = box.items.map((item) => `<span class="mono">${esc(products[item.productId]?.code ?? '?')}</span> × ${item.quantity}`).join('<br>');
    const file = files.find((entry) => entry.name === box.label && entry.state === 'stored' && !fileExpired(entry));
    return [index + 1, contents, quantity, esc(box.sizeCm || '—'), box.weightKg ?? '—', file ? fileLink(file) : esc(box.label || '—')];
  });
  const sum = weight.toLocaleString(locale(), { maximumSignificantDigits: 15 });
  const totalWeight = !weighed ? '—' : weighed === boxes.length ? sum : T(`${sum}（${weighed}/${boxes.length} 箱）`, `${sum} (${weighed}/${boxes.length} boxes)`);
  return table([T('箱号', 'Box no.'), T('产品', 'Product'), T('数量', 'Quantity'), T('尺寸（厘米）', 'Size (cm)'), T('重量（千克）', 'Weight (kg)'), T('箱唛', 'Label')],
    rows, '', [0, 2, 4], [T(`合计（${boxes.length} 箱）`, `Total (${boxes.length} ${boxes.length === 1 ? 'box' : 'boxes'})`), '', units, '', totalWeight, '']);
}

export function fileTable(files, manage = false) {
  const rows = files.map((file) => {
    const expired = fileExpired(file);
    const name = file.state === 'stored' && !expired ? fileLink(file) : esc(file.name);
    const row = [name, tag(label(file.category)), expired ? pill('expired', T('文件已过期', 'File expired')) : pill(file.state),
      file.expiresAt == null ? T('永久', 'Permanent') : date(file.expiresAt)];
    if (manage) {
      row.unshift(file.state === 'stored' ? `<input type="checkbox" name="fileId" form="bulk-files" value="${file.id}" aria-label="${esc(file.name)}">` : '');
      const key = Object.keys(kinds).find((name) => kinds[name] === file.entity);
      row.push(`<a href="#${key}/${file.rec}">${esc(label(file.entity))} · ${file.rec.slice(0, 8)}</a>`);
      const edit = button('expiry', T('修改有效期', 'Set expiry'), file.id, `data-date="${file.expiresAt ? isoDate(file.expiresAt) : ''}"`);
      row.push(file.state === 'stored' ? `<div class="toolbar">${edit}${file.expiresAt == null ? '' : button('permanent', T('设为永久', 'Make permanent'), file.id)}</div>` : '');
    } else {
      row.push(file.canDelete ? button('delete-file', T('删除', 'Delete'), file.id, '', 'danger') : '');
    }
    return row;
  });
  const cols = manage
    ? [T('选择', 'Select'), T('文件', 'File'), T('分类', 'Category'), T('状态', 'Status'), T('有效期', 'Expiry'), T('关联记录', 'Record'), T('操作', 'Actions')]
    : [T('文件', 'File'), T('分类', 'Category'), T('状态', 'Status'), T('有效期', 'Expiry'), ''];
  return table(cols, rows, T('没有附件。', 'No attachments.'));
}
export async function recordDetail(actor, key, id) {
  const safe = encodeURIComponent(id);
  const [record, files, warehouses, products, fields] = await Promise.all([api('/records/' + safe), api('/files?rec=' + safe), api('/warehouses'), api('/products'),
    key === 'orders' ? api('/order-fields?rec=' + safe) : { definitions: [], values: [] }]);
  if (record.kind !== kinds[key]) throw new Error(T('找不到记录', 'Record not found'));
  const info = record.details;
  const warehouseNames = lookup(warehouses);
  const productNames = lookup(products);
  const meta = [[T('仓库', 'Warehouse'), esc(warehouseNames[record.warehouseId]?.name)], [T('创建时间', 'Created'), date(record.createdAt) + importedTag(record)]];
  if ('destination' in info) meta.push([T('目的地', 'Destination'), info.destination ? esc(info.destination) : '—'], [T('运单号', 'Tracking'), info.tracking ? `<span class="mono">${esc(info.tracking)}</span>` : '—']);
  if ('rewardCents' in info) meta.push([T('报酬', 'Reward'), money(info.rewardCents, info.currency)], [T('截止', 'Due'), esc(info.due || '—')], [T('参考', 'Reference'), link(info.referenceUrl)]);
  if ('requestedCents' in info) {
    meta.push([T('类型', 'Type'), esc(label(info.category))], [T('申请金额', 'Requested'), money(info.requestedCents, info.currency)],
      [T('批准金额', 'Approved'), info.approvedCents == null ? '—' : money(info.approvedCents, info.currency)], [T('日期', 'Date'), esc(info.date)]);
  }
  const details = `<dl class="meta">${meta.map(([name, value]) => `<div><dt>${esc(name)}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
  const comment = [[T('备注', 'Notes'), record.notes], [T('结果', 'Result'), info.result], [T('原因', 'Reason'), record.reason]]
    .filter(([, text]) => text).map(([name, text]) => `<div class="note"><span class="t-xs c3">${esc(name)}</span>${esc(text)}</div>`).join('');
  const items = info.items ? table([T('产品', 'Product'), T('合计', 'Total')],
    info.items.map((item) => [productCell(productNames[item.productId]), item.quantity]), '', [1]) : '';
  const boxes = info.boxes?.length ? boxTable(info.boxes, productNames, files) : '';
  const actions = record.actions.map((action) => `<button type="submit" class="btn ${actionTones[action] || ''}" value="${action}">${esc(T(...actionNames[action]))}</button>`).join('');
  const editCompleted = record.kind === 'outboundOrder' && record.state === 'completed' && can(actor, 'orders.editCompleted');
  const transition = actions ? form('transition', `<div class="btn-col">${actions}</div>`,
    `data-id="${record.id}" data-kind="${record.kind}" data-state="${record.state}" data-amount="${info.requestedCents ?? ''}"`)
    : editCompleted ? '' : `<div class="lockbox">${ic('lock', 15)}${finalStates.has(record.state) ? T('记录已结案。', 'This record is final.') : T('当前没有你可执行的操作。', 'No actions available to you right now.')}</div>`;
  const editDraft = record.kind === 'outboundOrder' && record.state === 'draft' && !admin(actor);
  const edit = editCompleted || editDraft ? fold(editCompleted ? T('编辑工单', 'Edit order') : T('编辑草稿', 'Edit draft'), recordForm(record.kind, actor, warehouses, products, record), 'sliders') : '';
  const values = new Map(fields.values.map((entry) => [entry.fieldId, entry.value]));
  const extras = fields.definitions.map((definition) => {
    const value = values.get(definition.id) || '';
    if (!admin(actor) && (record.state !== 'draft' || definition.visibility !== 'edit')) {
      return `<div class="kv-row"><span class="c3">${esc(fieldName(definition))}</span><span>${esc(value || '—')}</span></div>`;
    }
    return form('custom-value', `<div class="inline-save">${field(fieldName(definition), 'value', 'maxlength="500"', value)}<button type="submit" class="btn">${T('保存', 'Save')}</button></div>`,
      `data-id="${record.id}" data-field="${definition.id}"`);
  }).join('');
  const picker = `<label class="field"><span class="lbl">${T('选择文件', 'Choose file')}</span><input class="input" type="file" name="file" accept="image/*,application/pdf" required></label>`;
  const upload = finalStates.has(record.state) && !editCompleted ? '' : form('upload', `<div class="inline-save">${choose(T('分类', 'Category'), 'category', [['label', label('label')], ['evidence', label('evidence')]],
    record.kind === 'outboundOrder' ? 'label' : 'evidence')}${picker}<button type="submit" class="btn">${T('上传', 'Upload')}</button></div>
    <small class="c3 t-xs">${T('图片或 PDF，最大 10 MB。', 'Images and PDFs up to 10 MB.')}</small>`, `data-id="${record.id}" data-kind="${record.kind}"`);
  const history = record.history.map((event) => {
    const next = typeof event.payload.to === 'string' ? event.payload.to : '';
    return `<div class="tl"><span class="d bg-${tones[next] || 'neutral'}"></span><div><div class="t-sm bold">${esc(label(event.action))}${next ? ' → ' + esc(label(next)) : ''}</div>
      <div class="t-xs c3">${time(event.time)}</div></div></div>`;
  }).join('');
  const main = card(T('详情', 'Details'), stack(details + comment)) + (items ? sectionHead(T('产品合计', 'Item totals')) + items : '') +
    (boxes ? sectionHead(T(`装箱明细（${info.boxes.length} 箱）`, `Boxes (${info.boxes.length})`)) + boxes : '') + edit +
    (extras ? card(T('自定义列', 'Custom fields'), stack(extras)) : '') +
    card(T('附件', 'Attachments'), stack(fileTable(files.filter((file) => file.state !== 'deleted')) + upload));
  const side = card(T('状态', 'Status'), stack(`<div>${pill(record.state)}</div>` + transition)) +
    card(T('变更历史', 'Change history'), history ? `<div class="timeline">${history}</div>` : `<p class="c3 t-sm">${T('还没有变更记录。', 'No changes yet.')}</p>`);
  return page(record.title, `<div class="split"><div class="stack">${main}</div><aside class="stack">${side}</aside></div>`, {
    top: `<span class="pill nodot">${esc(label(record.kind))}</span><a class="btn sm ghost" href="#${key}">${ic('chevL', 14)}${T('返回列表', 'Back to list')}</a>`,
  });
}
