import { api } from '../../data/api-client';
import { ic } from '../../shared/icons.js';
import { T } from '../../i18n/preferences';
import { admin, categoryChoices, categoryKey, checkbox, choose, date, editButton, editDialog, esc, field, filterValues, fold, form, importField, inline, label, notes, page, pageName, pill, product, productCell, quantity, send, stack, table, warehouse, yesNo } from '../../shared/fields.js';

// INV-09: one row per product; the status selector keeps products with units in that status. Disposed is not in stock but stays listed (INV-10).
const statusChoices = () => [['active', T('在库（全部）', 'In stock (all)')], ...['pending', 'available', 'boxed', 'disposed'].map((status) => [status, label(status)])];
const statusMatches = (status, row) => (status === 'active' ? row.onHand : row[status]) > 0;
const count = (value) => value ? String(value) : '<span class="c3">0</span>';
// INV-09: the products whose stock lines are expanded; kept here so they stay open when the page re-renders after an edit.
export const expandedLines = new Set();

export async function inventory(actor, raw = '') {
  const values = filterValues(raw);
  const status = statusChoices().some(([key]) => key === values.status) ? values.status : 'active';
  const disposedView = status === 'disposed';
  // /inventory totals the lines per warehouse and product (INV-06); /stock-lines lists the in-stock lines behind them, or the disposed ones.
  const [warehouses, products, stock, lines] = await Promise.all([api('/warehouses'), api('/products'), api('/inventory'),
    api(disposedView ? '/stock-lines?view=disposed' : '/stock-lines')]);
  // INV-09: the address wins, then the only warehouse; several warehouses fall back to all of them.
  const visible = (id) => warehouses.some((row) => row.id === id);
  const several = warehouses.length > 1;
  const selected = several && values.warehouse === 'all' ? 'all'
    : [values.warehouse, warehouses.length === 1 ? warehouses[0].id : ''].find((id) => id && visible(id)) ?? (several ? 'all' : '');
  const everywhere = selected === 'all';
  const inScope = (row) => everywhere || row.warehouseId === selected;
  const warehouseName = (id) => warehouses.find((row) => row.id === id)?.name ?? '';
  // All warehouses: one row per product, adding up its rows from each warehouse.
  const warehouseStock = [...stock.filter(inScope).reduce((rows, row) => {
    const seen = rows.get(row.productId);
    rows.set(row.productId, seen ? { ...seen, ...Object.fromEntries(['onHand', 'pending', 'available', 'boxed', 'disposed'].map((key) => [key, seen[key] + row[key]])) } : row);
    return rows;
  }, new Map()).values()].sort((left, right) => left.code.localeCompare(right.code));
  const warehouseLines = lines.filter(inScope);
  // INV-09: the category selector offers the categories of the products in the selected warehouse.
  const productById = new Map(products.map((row) => [row.id, row]));
  const productOf = (row) => productById.get(row.productId);
  const categories = categoryChoices(warehouseStock.map(productOf).map((item) => item ?? {}));
  const category = values.category && categories.some(([key]) => key === values.category) ? values.category : '';
  const inCategory = warehouseStock.filter((row) => !category || categoryKey(productOf(row)) === category);
  const codes = [...new Set([...inCategory.map((row) => row.code), ...(values.code ? [values.code] : [])])].sort();
  const code = values.code ?? '';
  const shown = inCategory.filter((row) => (!code || row.code === code) && statusMatches(status, row));

  const types = ['purchase', 'return', 'transfer', 'other'].map((key) => [key, label(key)]);
  const typeHelp = [
    ['purchase', T('新买进的库存：从供应商或商店买来、寄到家庭仓的货。', 'New stock bought from a supplier or store and shipped to the home warehouse.')],
    ['return', T('客户退回的商品，寄到家庭仓。', 'Goods sent back by a customer to the home warehouse.')],
    ['transfer', T('从其他仓库（其他家庭仓或商业仓）调过来的货。', 'Goods moved in from another warehouse (home or commercial).')],
    ['other', T('不属于以上三种，例如样品、赠品或盘点多出的数量；请在备注里写明。', 'Anything else, such as samples, gifts or a count surplus; explain in the notes.')],
  ].map(([key, text]) => `<span class="tip-row"><b>${esc(label(key))}</b>${esc(text)}</span>`).join('') +
    `<span class="tip-foot">${T('所有类型收货后都先计入「待处理」，处理完成后才变成可用。', 'Every type starts as pending and becomes available after processing.')}</span>`;
  const receiptItem = () => `<div class="order-line receipt-item" data-receipt-item>${product(products) + quantity()}<button class="icon-btn" type="button" data-action="remove-receipt-item" title="${T('移除产品', 'Remove product')}" aria-label="${T('移除产品', 'Remove product')}">${ic('x', 15)}</button></div>`;
  const receiptSummary = `<div class="receipt-foot"><button class="btn sm" type="button" data-action="add-receipt-item">${T('添加产品', 'Add product')}</button><span class="c3 t-sm" data-receipt-total>${T('1 种 · 合计 1 件', '1 product · 1 unit')}</span></div>`;
  const receipt = form('receipt',
    inline(warehouse(warehouses, actor, everywhere ? '' : selected) + choose(T('类型', 'Type'), 'kind', types, undefined, true, typeHelp)) +
    `<div class="receipt-items" data-receipt-items>${receiptItem()}</div>${receiptSummary}<template data-receipt-template>${receiptItem()}</template>` +
    notes() + importField(actor) + send(T('记录收货', 'Record receipt')));
  const receive = !admin(actor) && warehouses.length && products.length ? fold(T('收货', 'Receive stock'), receipt, 'receive') : '';
  const steps = [['inspect', T('检查机器状况', 'Inspect condition')], ['accessories', T('更换配件', 'Replace accessories')],
    ['label', T('更换标签', 'Replace labels')], ['package', T('包装', 'Package')]];
  const checks = steps.map(([key, name]) => `<label class="checkline"><input type="checkbox" name="steps" value="${key}"> ${esc(name)}</label>`).join('');
  const pendingLines = warehouseLines.filter((row) => row.status === 'pending');
  const lineOptions = pendingLines.map((row) => `<option value="${esc(row.id)}" data-qty="${row.quantity}">${esc([...(everywhere ? [warehouseName(row.warehouseId)] : []), row.code,
    T(`待处理 ${row.quantity}`, `${row.quantity} pending`), date(row.createdAt), ...(row.notes ? [row.notes.slice(0, 30)] : [])].join(' · '))}</option>`).join('');
  const lineSelect = `<label class="field grow"><span class="lbl">${T('库存明细', 'Stock line')}</span><select class="input" name="stockLineId" required>${lineOptions}</select></label>`;
  const firstQuantity = pendingLines[0]?.quantity ?? 1;
  const processStock = !admin(actor) && pendingLines.length ? fold(T('处理待处理库存', 'Process pending stock'), form('processing',
    inline(lineSelect + field(T('转为可用', 'Make available'), 'quantity', `type="number" min="0" max="${firstQuantity}" required inputmode="numeric"`, firstQuantity) +
      field(T('报废（损坏）', 'Dispose (damaged)'), 'disposed', `type="number" min="0" max="${firstQuantity}" required inputmode="numeric"`, 0)) +
    `<div class="field"><span class="lbl">${T('已完成的步骤', 'Completed steps')}</span>
    <div class="checks">${checks}</div></div>` + notes() + importField(actor) + send(T('保存处理结果', 'Save processing'))), 'process') : '';

  // INV-09: four separate selectors; the address selects the warehouse.
  const warehouseChoices = [...(several ? [['all', T('全部仓库', 'All warehouses')]] : []), ...warehouses.map((row) => [row.id, row.name])];
  const filters = `<div class="page-filters" data-page-filters="inventory">
    ${choose(T('仓库', 'Warehouse'), 'warehouse', warehouseChoices, selected, false)}
    ${choose(T('分类', 'Category'), 'category', [['', T('全部分类', 'All categories')], ...categories], category, false)}
    ${choose(T('产品', 'Product'), 'code', [['', T('全部产品', 'All products')], ...codes.map((value) => [value, value])], code, false)}
    ${choose(T('状态', 'Status'), 'status', statusChoices(), status, false)}</div>`;

  const orderLink = (row) => row.recordId && row.status === 'boxed' ? ` <a class="inv-order-link" href="#orders/${esc(row.recordId)}">${esc(row.record || T('工单', 'Order'))}</a>` : '';
  const batchStatus = (row) => row.status === 'disposed'
    ? `<label class="checkline restore-check"><input type="checkbox" name="restore" value="1"> ${T(`整批恢复为可用（${row.quantity} 件）`, `Restore all to available (${row.quantity})`)}</label>`
    : `<label class="checkline dispose-check"><input type="checkbox" name="dispose" value="1"> ${T(`整批报废（${row.quantity} 件）`, `Dispose all (${row.quantity})`)}</label>`;
  const batchFields = (row, unitEditable) => {
    const checks = checkbox('settled', T('已结算', 'Settled'), row.settled) + (unitEditable ? batchStatus(row) : '');
    return (checks ? `<div class="checks">${checks}</div>` : '') + notes(row.notes);
  };
  const unitHint = (row) => row.status === 'disposed'
    ? T('取消勾选「报废」的件会恢复为可用；只恢复一部分时，恢复的件拆成新的库存明细。', 'Unticked units are restored to available; restoring only some splits them into a new stock line.')
    : T('和整批不同的件会拆成新的库存明细；报废的件不再计入在库。', 'Units that differ from the line split into new stock lines; disposed units leave stock.');
  // INV-10: pending, available and disposed lines edit as a batch or unit by unit; the unit rows are built when the tab opens (app.js).
  const lineFields = (row) => {
    const head = `<p class="c3 t-sm">${esc([row.code, label(row.status), T(`数量 ${row.quantity}`, `Quantity ${row.quantity}`)].join(' · '))}</p>`;
    if (!['pending', 'available', 'disposed'].includes(row.status)) return head + batchFields(row, false);
    return head + `<input type="hidden" name="mode" value="batch">
      <div class="seg line-mode"><button type="button" class="on" data-action="line-mode" data-mode="batch">${T('整批', 'Batch')}</button>
      <button type="button" data-action="line-mode" data-mode="units">${T('逐件', 'Unit by unit')}</button></div>
      <div class="stack" data-mode-panel="batch">${batchFields(row, true)}</div>
      <div data-mode-panel="units" hidden><div class="unit-list" data-units data-quantity="${row.quantity}"
        data-disposed="${row.status === 'disposed' ? 1 : ''}" data-notes="${esc(row.notes ?? '')}"></div>
      <p class="c3 t-xs">${unitHint(row)}</p></div>`;
  };
  // INV-09: a product row expands in place to its stock lines; editing a line opens one dialog.
  const productLines = (row) => warehouseLines.filter((line) => line.productId === row.productId);
  // INV-08: the partner edits stock lines and switches settled by clicking its value; admins act as the partner (2026-12-20).
  const editLines = !admin(actor);
  const settledCell = (line) => editLines ? `<button type="button" class="yn-btn" data-action="toggle-settled" data-id="${esc(line.id)}" data-value="${line.settled ? 1 : ''}"
    aria-pressed="${line.settled}" title="${line.settled ? T('点击标为未结算', 'Click to mark unsettled') : T('点击标为已结算', 'Click to mark settled')}">${yesNo(line.settled)}</button>` : yesNo(line.settled);
  const lineCols = (row) => {
    const countLabel = T(`${productLines(row).length} 条`, `${productLines(row).length} ${productLines(row).length === 1 ? 'line' : 'lines'}`);
    return [...(everywhere ? [`${T('仓库', 'Warehouse')} · ${countLabel}`] : [`${T('状态', 'Status')} · ${countLabel}`]), ...(everywhere ? [T('状态', 'Status')] : []), T('数量', 'Quantity'), T('已结算', 'Settled'), T('备注', 'Notes'), T('入库日期', 'Received'), ''];
  };
  const lineRows = (row) => productLines(row).map((line, index, lines) => {
    const previous = lines[index - 1];
    const warehouse = warehouseName(line.warehouseId);
    const repeatedWarehouse = previous && warehouseName(previous.warehouseId) === warehouse;
    const repeatedNotes = previous && previous.notes && previous.notes === line.notes;
    return [...(everywhere ? [`<span class="${repeatedWarehouse ? 'inv-repeat' : ''}">${esc(warehouse)}</span>`] : []), pill(line.status) + orderLink(line), `<b>${line.quantity}</b>`, settledCell(line),
      line.notes ? `<span class="cell-notes ${repeatedNotes ? 'inv-repeat' : ''}">${esc(line.notes)}</span>` : '<span class="c3">—</span>', `<span class="c3 t-sm">${date(line.createdAt)}</span>`, editLines ? editButton('line-' + line.id) : ''];
  });
  const linesTable = (row) => table(lineCols(row), lineRows(row), T('没有库存明细。', 'No stock lines.'), [everywhere ? 2 : 1]);
  const editDialogs = editLines ? shown.flatMap(productLines).map((line) => editDialog('line-' + line.id, 'edit-stock-line', line.id, T('编辑库存明细', 'Edit stock line'), lineFields(line))).join('') : '';
  const toggle = (row, open) => `<button class="icon-btn inv-chev" type="button" data-action="toggle-lines" aria-expanded="${open}"
    title="${T('库存明细', 'Stock lines')}" aria-label="${T(`${row.code} 的库存明细`, `Stock lines of ${row.code}`)}">${ic('chevD', 15)}</button>`;

  const cols = [T('编码', 'Code'), T('在库', 'On hand'), label('pending'), label('available'), label('boxed'), ...(disposedView ? [label('disposed')] : []), ''];
  const rows = shown.map((row) => {
    const open = expandedLines.has(row.productId);
    return { cells: [productCell(row), `<b>${row.onHand}</b>`, count(row.pending), count(row.available), count(row.boxed), ...(disposedView ? [`<b>${row.disposed}</b>`] : []), toggle(row, open)],
      attrs: `class="tap inv-row${open ? ' open' : ''}" data-expand="${esc(row.productId)}"`,
      after: `<tr class="inv-sub" data-lines="${esc(row.productId)}"${open ? '' : ' hidden'}><td colspan="${cols.length}">${linesTable(row)}</td></tr>` };
  });
  const sum = (key) => shown.reduce((total, row) => total + row[key], 0);
  const totals = [T(`合计 ${shown.length} 个产品`, `Total · ${shown.length} ${shown.length === 1 ? 'product' : 'products'}`),
    `<b>${sum('onHand')}</b>`, String(sum('pending')), String(sum('available')), String(sum('boxed')), ...(disposedView ? [`<b>${sum('disposed')}</b>`] : []), ''];
  const emptyText = selected ? T('没有符合条件的库存。', 'No stock matches.') : T('请先选择仓库。', 'Select a warehouse first.');
  const actHint = admin(actor) ? T('收货、处理和编辑库存需要代合作伙伴操作，点这里开始。', 'Receiving, processing and editing stock needs partner rights. Start here.') : '';
  return page(pageName('inventory'), stack(receive + processStock + filters + table(cols, rows, emptyText, disposedView ? [1, 2, 3, 4, 5] : [1, 2, 3, 4], totals) + editDialogs),
    { sub: T('可用 = 在库 − 待处理 − 已装箱。装箱会冻结库存，装箱的货不再可用。', 'Available = on hand − pending − boxed. Boxing freezes stock, so boxed units are no longer available.'), actHint });
}
