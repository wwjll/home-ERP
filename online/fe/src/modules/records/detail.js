import { api } from '../../data/api-client';
import { ic } from '../../shared/icons.js';
import { T } from '../../i18n/preferences';
import { esc, label, lookup, page, pill, productCell, sectionHead, stack } from '../../shared/fields.js';
import { shipmentView, planSections, batchSection } from '../outbound/shipments.js';

export async function recordDetail(actor, id, batchId) {
  const safe = encodeURIComponent(id);
  const [record, files, warehouses, products] = await Promise.all([api('/records/' + safe), api('/files?rec=' + safe), api('/warehouses'), api('/products')]);
  if (record.kind !== 'outboundOrder') throw new Error(T('找不到记录', 'Record not found'));
  const info = record.details;
  const warehouseNames = lookup(warehouses);
  const productNames = lookup(products);
  const view = record.state === 'planned' ? shipmentView(info, batchId) : undefined;
  const totals = view?.items ?? info.items ?? [];
  const largest = Math.max(1, ...totals.map((item) => item.quantity));
  const units = view?.units ?? totals.reduce((sum, item) => sum + item.quantity, 0);
  const items = totals.length ? `<div class="card bars">${totals.map((item) => `<div class="bar-row">${productCell(productNames[item.productId])}
    <div class="bar-track"><span class="bar-fill" data-bar="${(item.quantity / largest) * 100}"></span></div><b class="bar-val">${item.quantity}</b></div>`).join('')}</div>` : '';
  const itemsHead = sectionHead(T(`产品合计（${units} 件）`, `Item totals (${units} units)`));
  const boxes = view?.batch ? batchSection(record, actor, productNames, files, record.id, view)
    : view ? planSections(record, actor, products, productNames, files, record.id, view) : '';
  const back = `<a class="btn sm ghost" href="#orders">${ic('chevL', 14)}${T('返回列表', 'Back to list')}</a>`;
  const kindTag = `<span class="pill nodot">${esc(label(record.kind))}</span>`;
  // PTN-03: the floating control acts as the partner who owns this record's warehouse.
  const partnerId = warehouseNames[record.warehouseId]?.partnerId;
  return page(record.title, stack((items ? itemsHead + items : '') + boxes), {
    top: kindTag + pill(view?.batch?.state ?? record.state) + back, partnerId,
  });
}
