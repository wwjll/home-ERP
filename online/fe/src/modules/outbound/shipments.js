import { ic } from '../../shared/icons.js';
import { T } from '../../i18n/preferences';
import { admin, button, card, empty, esc, field, fold, form, inline, notes, pill, sectionHead, send, stack, table } from '../../shared/fields.js';
import { artScale, boxCards, boxLabel, boxTotals, boxView, boxViewSwitch } from './box-cards.js';
import { orderLine, orderBox } from '../records/forms.js';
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
export function shipmentView(info, batchId) {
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

function planFields(record) {
  return field(T('标题', 'Title'), 'title', 'required maxlength="120"', record.title) + notes(record.notes);
}

export function planSections(record, actor, products, productNames, files, labelRec, view) {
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
    field(T('送仓日期（选填）', 'Ship date (optional)'), 'date', 'type="date"') +
    field(T('入库单号', 'Inbound number'), 'inboundNumber', 'maxlength="100"')) +
    `<p class="t-xs c3">${T('先在上面的表格里勾选要送的箱子。选入批次的箱子在完成或转回前不能修改或解除。', 'Select the boxes in the table above first. Boxes in a batch cannot be edited or released until they are completed or returned.')}</p>` +
    send(T('创建送仓批次', 'Create batch')), `data-id="${esc(record.id)}"`)) : '';
  const addBox = partner ? fold(T('添加一箱', 'Add box'), form('plan-box', `<div data-boxes>${orderBox(products, {}, false)}</div>${lineTemplate}` +
    send(T('添加并装箱', 'Add and box stock')), `data-id="${esc(record.id)}"`)) : '';
  const editPlan = partner ? fold(T('编辑', 'Edit'), form('plan', planFields(record) +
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

export function batchSection(record, actor, productNames, files, labelRec, view) {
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
      `disabled data-plan="${esc(record.id)}" data-name="${esc([record.title, batch.date, batch.inboundNumber].filter(Boolean).join(' · '))}" data-op="${op}" data-state="${state}" data-version="${record.updatedAt}"`, index ? '' : 'primary')).join('') : '';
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
  const title = [batch.date, batch.inboundNumber].filter(Boolean).join(' · ') || T('送仓批次', 'Shipment batch');
  const summary = `<span class="t-sm c3">${esc(counts)}</span>`;
  const head = `<div class="toolbar">${cards ? summary : ''}${boxViewSwitch()}</div>`;
  const main = boxes.length ? tableFor(boxes, cards ? '' : summary) : stack((cards ? '' : summary) + empty(T('该批次没有已送仓的箱子。', 'No boxes shipped in this batch.')));
  // History shares the plan title and notes. Date and inbound number belong to this batch.
  const sharedFields = batch.state === 'completed' ? planFields(record) : '';
  const edit = admin(actor) ? '' : fold(T('编辑', 'Edit'), form('batch-edit', sharedFields + inline(
    field(T('送仓日期（选填）', 'Ship date (optional)'), 'date', 'type="date"', batch.date ?? '') +
    field(T('入库单号', 'Inbound number'), 'inboundNumber', 'maxlength="100"', batch.inboundNumber ?? '')) +
    send(T('保存', 'Save')), `data-id="${esc(record.id)}" data-batch="${esc(batch.id)}"`), 'sliders');
  return edit + card(title, main, head) +
    (batch.processing ? previous('completed', T('已完成', 'Completed')) : '') +
    previous('returned', T('已转回计划', 'Returned to plan'));
}
