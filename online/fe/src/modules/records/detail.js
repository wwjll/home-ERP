import { api } from '../../data/api-client';
import { ic } from '../../shared/icons.js';
import { T } from '../../i18n/preferences';
import { actionNames, actionTones, button, card, choose, date, esc, finalStates, form, importedTag, kinds, label, link, lookup, money, page, pill, productCell, quantity, sectionHead, stack, table, tag, time } from '../../shared/fields.js';
import { shipmentView, planSections, batchSection } from '../outbound/shipments.js';
import { stockSelect } from './forms.js';
const fileLink = (file) => `<a href="/api/files/${encodeURIComponent(file.id)}" download>${ic('file', 14)} ${esc(file.name)}</a>`;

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

/** @type {Record<string, [string, string]>} */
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
  // Item totals as a bar chart; The layout sets each bar's width from data-bar because the CSP blocks inline styles.
  const outbound = record.kind === 'outboundOrder';
  const view = outbound && record.state === 'planned' ? shipmentView(info, batchId) : undefined;
  const totals = view?.items ?? info.items ?? [];
  const largest = Math.max(1, ...totals.map((item) => item.quantity));
  const units = view?.units ?? totals.reduce((sum, item) => sum + item.quantity, 0);
  const items = totals.length ? `<div class="card bars">${totals.map((item) => `<div class="bar-row">${productCell(productNames[item.productId])}
    <div class="bar-track"><span class="bar-fill" data-bar="${(item.quantity / largest) * 100}"></span></div><b class="bar-val">${item.quantity}</b></div>`).join('')}</div>` : '';
  const itemsHead = sectionHead(T(`产品合计（${units} 件）`, `Item totals (${units} units)`));
  const boxes = view?.batch ? batchSection(record, actor, productNames, files, record.id, view)
    : view ? planSections(record, actor, products, productNames, files, record.id, view) : '';
  // OUT-06: outbound orders show their state in the page header; tasks and requests keep the status card with their actions.
  const actionButtons = record.actions.map((action) => `<button type="submit" class="btn ${actionTones[action] || ''}" value="${action}">${esc(T(...actionNames[action]))}</button>`).join('');
  const transition = record.actions.length ? form('transition', `<div class="btn-col">${actionButtons}</div>`, `data-id="${record.id}" data-kind="${record.kind}" data-amount="${info.requestedCents ?? ''}"`)
    : `<div class="state-notice">${ic('info', 15)}${finalStates.has(record.state) ? T('记录已结案。', 'This record is final.') : T('当前没有你可执行的操作。', 'No actions available to you right now.')}</div>`;
  // REQ-01: a reimbursement takes a single evidence image.
  const reimbursement = info.category === 'reimbursement';
  const picker = `<label class="field"><span class="lbl">${T('选择文件', 'Choose file')}</span><input class="input" type="file" name="file" accept="${reimbursement ? 'image/*' : 'image/*,application/pdf'}" required></label>`;
  const category = reimbursement ? '<input type="hidden" name="category" value="evidence">' : choose(T('分类', 'Category'), 'category', [['label', label('label')], ['evidence', label('evidence')]], 'evidence');
  const uploadHint = reimbursement ? T('一笔报销只能上传一张凭据图片，最大 10 MB。', 'A reimbursement takes one evidence image, up to 10 MB.') : T('图片或 PDF，最大 10 MB。', 'Images and PDFs up to 10 MB.');
  const evidenceStored = reimbursement && files.some((file) => file.state === 'stored');
  const upload = finalStates.has(record.state) || evidenceStored ? '' : form('upload', `<div class="inline-save">${category}${picker}<button type="submit" class="btn">${T('上传', 'Upload')}</button></div>
    <small class="c3 t-xs">${uploadHint}</small>`, `data-id="${record.id}" data-kind="${record.kind}"`);
  const back = `<a class="btn sm ghost" href="#${key}">${ic('chevL', 14)}${T('返回列表', 'Back to list')}</a>`;
  const kindTag = `<span class="pill nodot">${esc(label(record.kind))}</span>`;
  // PTN-03: the floating control acts as the partner who owns this record's warehouse.
  const partnerId = warehouseNames[record.warehouseId]?.partnerId;
  if (outbound) {
    // OUT-06: outbound orders have no details or status card, take files only as box labels, and their custom values are edited in the order list (CF-10).
    const body = (items ? itemsHead + items : '') + boxes;
    return page(record.title, stack(body), { top: kindTag + pill(view?.batch?.state ?? record.state) + back, partnerId });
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
