import { api } from '../client.js';
import { ic } from '../icons.js';
import { T } from '../preferences.js';
import { admin, date, esc, lookup, money, page, pageName, stack, table } from './shared.js';

export async function settlement(actor) {
  const [entries, warehouses] = await Promise.all([api('/settlements'), api('/warehouses')]);
  const warehouseNames = lookup(warehouses);
  const sums = new Map();
  for (const row of entries) sums.set(row.currency, (sums.get(row.currency) || 0) + row.amountCents);
  const strip = sums.size ? `<div class="kpis">${[...sums].map(([code, cents]) => `<div class="kpi"><span class="k">${ic('wallet', 14)}${T('合计', 'Total')} · ${code}</span><b>${money(cents, code)}</b></div>`).join('')}</div>` : '';
  const cols = [T('日期', 'Date'), T('记录', 'Record'), ...(admin(actor) || warehouses.length > 1 ? [T('仓库', 'Warehouse')] : []), T('金额', 'Amount')];
  return page(pageName('settlement'), stack(strip + table(cols, entries.map((row) => [date(row.createdAt), esc(row.title),
    ...(admin(actor) || warehouses.length > 1 ? [esc(warehouseNames[row.warehouseId]?.name)] : []), `<b>${money(row.amountCents, row.currency)}</b>`]),
  T('还没有结算行。', 'No settlement lines yet.'), [cols.length - 1])), { sub: T('任务和申请通过后生成的金额，只做记录，不涉及真实付款。', 'Amounts from approved tasks and requests. Record only; no real payment.') });
}
