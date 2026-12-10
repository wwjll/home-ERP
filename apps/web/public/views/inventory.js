import { api } from '../client.js';
import { T } from '../preferences.js';
import { admin, checkbox, choose, date, editButton, editDialog, esc, field, filterToolbar, filterValues, fold, form, importField, importedTag, inline, label, lookup, noMatch, notes, page, pageName, product, productCell, quantity, sectionHead, send, stack, table, tag, time, warehouse, yesNo } from './shared.js';

export async function inventory(actor, raw = '') {
  const values = ['shipped', 'all'].includes(raw) ? { scope: raw } : filterValues(raw);
  const [stock, warehouses, products, receipts, lines] = await Promise.all([api('/inventory'), api('/warehouses'), api('/products'),
    api('/receipts'), api('/stock-lines?view=all')]);
  const active = lines.filter((row) => row.status !== 'shipped');
  const warehouseNames = lookup(warehouses);
  const productNames = lookup(products);
  const many = admin(actor) || warehouses.length > 1;
  const types = ['purchase', 'return', 'transfer', 'other'].map((key) => [key, label(key)]);
  const typeHelp = [
    ['purchase', T('新买进的库存：从供应商或商店买来、寄到家庭仓的货。', 'New stock bought from a supplier or store and shipped to the home warehouse.')],
    ['return', T('客户退回的商品，寄到家庭仓。', 'Goods sent back by a customer to the home warehouse.')],
    ['transfer', T('从其他仓库（其他家庭仓或商业仓）调过来的货。', 'Goods moved in from another warehouse (home or commercial).')],
    ['other', T('不属于以上三种，例如样品、赠品或盘点多出的数量；请在备注里写明。', 'Anything else, such as samples, gifts or a count surplus; explain in the notes.')],
  ].map(([key, text]) => `<span class="tip-row"><b>${esc(label(key))}</b>${esc(text)}</span>`).join('') +
    `<span class="tip-foot">${T('所有类型收货后都先计入「待处理」，处理完成后才变成可用。', 'Every type starts as pending and becomes available after processing.')}</span>`;
  const receive = !admin(actor) && warehouses.length && products.length ? fold(T('收货', 'Receive stock'), form('receipt',
    inline(warehouse(warehouses, actor) + product(products) + quantity() + choose(T('类型', 'Type'), 'kind', types, undefined, true, typeHelp)) +
    `<div class="checks">${checkbox('multipleReturns', T('多次退货（这批货之前已被退回过）', 'Multiple returns (these goods were returned before)'))}</div>` +
    notes() + importField(actor) + send(T('记录收货', 'Record receipt'))), 'receive') : '';
  const steps = [['inspect', T('检查机器状况', 'Inspect condition')], ['accessories', T('更换配件', 'Replace accessories')],
    ['label', T('更换标签', 'Replace labels')], ['package', T('包装', 'Package')]];
  const checks = steps.map(([key, name]) => `<label class="checkline"><input type="checkbox" name="steps" value="${key}"> ${esc(name)}</label>`).join('');
  const pendingLines = active.filter((row) => row.status === 'pending');
  const lineOptions = pendingLines.map((row) => `<option value="${esc(row.id)}" data-qty="${row.quantity}">${esc([row.code, ...(many ? [row.warehouse] : []),
    T(`待处理 ${row.quantity}`, `${row.quantity} pending`), date(row.createdAt), ...(row.notes ? [row.notes.slice(0, 30)] : [])].join(' · '))}</option>`).join('');
  const lineSelect = `<label class="field grow"><span class="lbl">${T('库存明细', 'Stock line')}</span><select class="input" name="stockLineId" required>${warehouses.length > 1 ? `<option value="">${T('请选择仓库和库存明细', 'Select a warehouse and stock line')}</option>` : ''}${lineOptions}</select></label>`;
  const firstQuantity = pendingLines[0]?.quantity ?? 1;
  const processStock = !admin(actor) && pendingLines.length ? fold(T('处理待处理库存', 'Process pending stock'), form('processing',
    inline(lineSelect + field(T('转为可用', 'Make available'), 'quantity', `type="number" min="0" max="${firstQuantity}" required inputmode="numeric"`, firstQuantity) +
      field(T('报废（损坏）', 'Dispose (damaged)'), 'disposed', `type="number" min="0" max="${firstQuantity}" required inputmode="numeric"`, 0)) +
    `<div class="field"><span class="lbl">${T('已完成的步骤', 'Completed steps')}</span>
    <div class="checks">${checks}</div></div>` + notes() + importField(actor) + send(T('保存处理结果', 'Save processing'))), 'process') : '';
  const cols = [T('编码', 'Code'), T('在库', 'On hand'), T('待处理', 'Pending'), T('已装箱', 'Boxed'), T('可用', 'Available')];
  const quantities = table(many ? [T('仓库', 'Warehouse'), ...cols] : cols, stock.map((row) => {
    const cells = [productCell(row), row.onHand, row.pending ? `<span class="tone-pending">${row.pending}</span>` : '0',
      row.boxed ? `<span class="tone-allocated">${row.boxed}</span>` : '0', `<b>${row.available}</b>`];
    return { cells: many ? [esc(row.warehouse), ...cells] : cells, attrs: `data-sum data-code="${esc(row.code)}" data-warehouse="${esc(row.warehouseId)}"` };
  }), T('还没有库存记录。', 'No stock recorded.'), many ? [2, 3, 4, 5] : [1, 2, 3, 4]);
  const codes = [...new Set(lines.map((row) => row.code))].sort();
  const filterFields = [
    ['code', T('产品', 'Product'), codes.map((code) => [code, code])],
    ...(many ? [['warehouse', T('仓库', 'Warehouse'), warehouses.map((row) => [row.id, row.name])]] : []),
  ];
  const flagFields = [['available', T('可用', 'Available')], ['boxed', T('已装箱', 'Boxed')],
    ['settled', T('已结算', 'Settled')], ['returns', T('多次退货', 'Multiple returns')]];
  const filterBar = filterToolbar({ target: 'inventory', values, fields: filterFields, flags: flagFields,
    scopes: [['active', T('在库', 'In stock')], ['shipped', T('已发货', 'Shipped')], ['all', T('全部', 'All')]], placeholder: T('搜索编码或备注', 'Search code or notes') });
  const orderLink = (row) => row.recordId ? ` <a class="link t-xs" href="#orders/${esc(row.recordId)}">${esc(row.record || T('工单', 'Order'))}</a>` : '';
  const reason = (row) => ['pending', 'shipped', 'disposed'].includes(row.status) ? ` <span class="c3 t-xs">${esc(label(row.status))}</span>` : '';
  const lineFields = (row) => `<p class="c3 t-sm">${esc([row.code, ...(many ? [row.warehouse] : []), T(`数量 ${row.quantity}`, `Quantity ${row.quantity}`)].join(' · '))}</p>
    <div class="checks">${checkbox('multipleReturns', T('多次退货', 'Multiple returns'), row.multipleReturns)}${admin(actor) ? checkbox('settled', T('已结算', 'Settled'), row.settled) : ''}</div>` + notes(row.notes);
  const lineCols = [T('编码', 'Code'), T('数量', 'Quantity'), T('可用', 'Available'), T('已装箱', 'Boxed'), T('已结算', 'Settled'),
    T('多次退货', 'Multiple returns'), T('备注', 'Notes'), T('入库日期', 'Received'), ''];
  const lineTable = table(many ? [T('仓库', 'Warehouse'), ...lineCols] : lineCols, lines.map((row) => {
    const cells = [productCell(row), `<b>${row.quantity}</b>`, yesNo(row.status === 'available', 'available', reason(row) + (row.status === 'shipped' ? orderLink(row) : '')),
      yesNo(row.status === 'boxed', 'allocated', row.status === 'boxed' ? orderLink(row) : ''), yesNo(row.settled), yesNo(row.multipleReturns, 'pending'),
      row.notes ? `<span class="cell-notes">${esc(row.notes)}</span>` : '<span class="c3">—</span>', `<span class="c3 t-sm">${date(row.createdAt)}</span>`,
      editButton('line-' + row.id) + editDialog('line-' + row.id, 'edit-stock-line', row.id, T('编辑库存明细', 'Edit stock line'), lineFields(row))];
    const flags = { available: row.status === 'available', boxed: row.status === 'boxed', settled: row.settled, returns: row.multipleReturns };
    const attrs = `data-line data-code="${esc(row.code)}" data-warehouse="${esc(row.warehouseId)}" data-qty="${row.quantity}" ` +
      `data-scope="${['shipped', 'disposed'].includes(row.status) ? row.status : 'active'}" data-search="${esc((row.code + ' ' + row.notes).toLowerCase())}" ` +
      Object.entries(flags).map(([key, value]) => `data-${key}="${value ? 'yes' : 'no'}"`).join(' ');
    return { cells: many ? [esc(row.warehouse), ...cells] : cells, attrs };
  }), T('还没有库存明细。', 'No stock lines yet.'), many ? [2] : [1]);
  const historyCols = [T('时间', 'Date'), T('产品', 'Product'), T('类型', 'Type'), T('数量', 'Quantity')];
  const history = table(many ? [historyCols[0], T('仓库', 'Warehouse'), ...historyCols.slice(1)] : historyCols, receipts.map((row) => {
    const cells = [productCell(productNames[row.productId]), tag(label(row.kind)) + importedTag(row), row.quantity];
    return many ? [time(row.createdAt), esc(warehouseNames[row.warehouseId]?.name), ...cells] : [time(row.createdAt), ...cells];
  }), T('还没有收货记录。', 'No receipts yet.'), many ? [4] : [3]);
  const actingHint = admin(actor) ? `<div class="banner info"><span class="grow">${T('收货和处理库存前，请先选择要代操作的合作伙伴。', 'Choose a partner before receiving or processing stock.')}</span><a class="btn sm" href="#people/acting">${T('代为操作', 'Act as a partner')}</a></div>` : '';
  return page(pageName('inventory'), stack(actingHint + receive + processStock + filterBar + quantities + noMatch('sum') +
    sectionHead(T('库存明细', 'Stock lines'), '<span class="c3 t-sm" data-filter-count></span>') + lineTable + noMatch('line') +
    sectionHead(T('最近收货', 'Recent receipts')) + history),
    { sub: T('可用 = 在库 − 待处理 − 已装箱。装箱会冻结库存，装箱的货不再可用。', 'Available = on hand − pending − boxed. Boxing freezes stock, so boxed units are no longer available.') });
}
