import { api } from '../client.js';
import { ic } from '../icons.js';
import { T } from '../preferences.js';
import { admin, avatar, empty, esc, finalStates, kindIcons, lookup, page, pageName, pill, sectionHead, stockBar, time, totals } from './shared.js';

export async function overview(actor) {
  const [stock, warehouses, orders, tasks, requests] = await Promise.all([
    api('/inventory'), api('/warehouses'), api('/records?kind=outboundOrder'), api('/records?kind=task'), api('/records?kind=request'),
  ]);
  const all = totals(stock);
  const open = (rows) => rows.filter((row) => !finalStates.has(row.state));
  const kpis = [
    ['inventory', 'box', T('在库', 'On hand'), all.onHand], ['inventory', 'check', T('可用', 'Available'), all.available],
    ['inventory', 'process', T('待处理', 'Pending'), all.pending], ['inventory', 'truck', T('已装箱', 'Boxed'), all.boxed],
    ['orders', 'truck', T('进行中的工单', 'Open orders'), open(orders).length], ['tasks', 'tasks', T('进行中的任务', 'Open tasks'), open(tasks).length],
    ['requests', 'receipt', T('待审核申请', 'Pending requests'), requests.filter((row) => row.state === 'submitted').length],
  ].map(([key, icon, name, value]) => `<a class="kpi" href="#${key}"><span class="k">${ic(icon, 14)}${esc(name)}</span><b>${value}</b></a>`).join('');
  const pageOf = { outboundOrder: 'orders', task: 'tasks', request: 'requests' };
  const warehouseNames = lookup(warehouses);
  const queue = [...orders, ...tasks, ...requests].filter((row) => row.actions.length).sort((left, right) => right.updatedAt - left.updatedAt).slice(0, 8);
  const queueHtml = queue.length ? `<div class="queue">${queue.map((row) => `<a class="qi" href="#${pageOf[row.kind]}/${row.id}">
    <span class="tile">${ic(kindIcons[row.kind], 15)}</span><span class="grow"><span class="bold ell">${esc(row.title)}</span>
    <span class="t-xs c3 ell">${esc(warehouseNames[row.warehouseId]?.name || '')} · ${time(row.updatedAt)}</span></span>${pill(row.state)}</a>`).join('')}</div>`
    : `<div class="empty flat"><span class="tile">${ic('check', 18)}</span>${T('没有需要你处理的记录。', 'Nothing needs your attention.')}</div>`;
  const cards = warehouses.map((entry) => {
    const sums = totals(stock.filter((row) => row.warehouseId === entry.id));
    const todo = [...open(orders), ...open(tasks)].filter((row) => row.warehouseId === entry.id).length;
    return `<a class="pcard" href="#inventory/warehouse=${esc(entry.id)}"><div class="row">${avatar(entry.name)}<div class="grow"><div class="bold ell">${esc(entry.name)}</div>
      <div class="t-xs c3 ell">${esc(entry.location)}</div></div>${todo ? `<span class="pill accent">${todo} ${T('待办', 'open')}</span>` : ''}</div>
      <div class="pc-num"><b>${sums.onHand}</b><span class="c3 t-sm">${T('在库', 'on hand')}</span></div>
      ${stockBar([['available', sums.available], ['pending', sums.pending], ['allocated', sums.boxed]])}
      <div class="legend"><span><i class="sw bg-available"></i>${T('可用', 'Available')} <b>${sums.available}</b></span>
      <span><i class="sw bg-pending"></i>${T('待处理', 'Pending')} <b>${sums.pending}</b></span>
      <span><i class="sw bg-allocated"></i>${T('已装箱', 'Boxed')} <b>${sums.boxed}</b></span></div></a>`;
  }).join('');
  const setup = admin(actor) && !warehouses.length ? `<div class="banner info">${ic('alert', 16)}<span class="grow">${T('先在“账户”里添加合作伙伴和仓库，再到“产品”添加产品。', 'Add a partner and warehouse under Accounts, then add products in Catalog.')}</span>
    <a class="btn sm" href="#people">${T('去添加', 'Add partner')}</a></div>` : '';
  return page(pageName('overview'), `${setup}<div class="kpis">${kpis}</div><div class="ov-grid"><div class="stack">
    ${sectionHead(admin(actor) ? T('各仓库存', 'Warehouses') : T('我的仓库', 'My warehouse'))}${cards ? `<div class="pgrid">${cards}</div>` : empty(T('还没有仓库。', 'No warehouses yet.'), 'warehouse')}</div>
    <div class="stack">${sectionHead(T('需要处理', 'Needs attention'))}<section class="card">${queueHtml}</section></div></div>`);
}
