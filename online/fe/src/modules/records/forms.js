import { T } from '../../i18n/preferences';
import { button, esc, field, form, importField, inline, notes, product, quantity, send, warehouse } from '../../shared/fields.js';
export function orderLine(products, item = {}) {
  return `<div class="order-line">${product(products, item.productId)}${quantity(item.quantity)}${button('remove-line', T('移除', 'Remove'), '', '', 'ghost')}</div>`;
}
// OUT-06: length, width and height have their own number fields; the form joins them as L×W×H.
function sizeField(sizeCm = '') {
  const sides = sizeCm ? sizeCm.split(/\s*[×xX*]\s*/) : [];
  const dimensions = [[T('长（cm）', 'Length (cm)'), 'L'], [T('宽（cm）', 'Width (cm)'), 'W'], [T('高（cm）', 'Height (cm)'), 'H']];
  const inputs = dimensions.map(([name, short], index) => `<div class="size-dimension"><span class="size-dimension-label">${name}<span>${short}</span></span><input class="input" type="number" data-side min="0.1" max="500" step="any"
    inputmode="decimal" placeholder="cm" aria-label="${T(`${name}（厘米）`, `${name} in cm`)}" value="${esc(sides[index] ?? '')}"></div>`).join('');
  return `<div class="field"><span class="lbl">${T('尺寸（厘米，选填）', 'Size in cm (optional)')}</span><div class="size-input">${inputs}</div></div>`;
}
// A single box edited on its own (plan dialogs) has no numbered header and cannot be removed.
export function orderBox(products, box = {}, removable = true) {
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
export function recordForm(actor, warehouses, products) {
  const common = field(T('标题', 'Title'), 'title', 'required maxlength="120"', '') + notes('');
  // CF-10: a new plan has no inbound number; each shipment batch sets its own (2026-12-21).
  const order = inline(warehouse(warehouses, actor) +
    field(T('目的地（商业仓地址，选填）', 'Destination (commercial warehouse, optional)'), 'destination', 'maxlength="200"'));
  const boxes = orderBox(products);
  return form('record', common + order + importField(actor) +
    `<div class="field"><span class="lbl">${T('箱子（产品合计按各箱相加）', 'Boxes (item totals add up the boxes)')}</span><div class="boxes" data-boxes>${boxes}</div></div>
    <div>${button('add-box', T('添加一箱', 'Add box'), '', '', 'ghost')}</div><template data-box-template>${orderBox(products)}</template>
    <template data-line-template>${orderLine(products)}</template>` +
    send(T('保存计划（立即装箱）', 'Save plan (boxes stock now)')));
}
