import { api, prepareFile } from './client.js';
import { ic } from './icons.js';
import { applyPreferences, locale, preferences, T } from './preferences.js';
import { kinds, actablePartners, actingPage, allowed, can, pageName, page, shell, login, confirmEmail, debugFloat, recordList, recordDetail, views, isoDate } from './views.js';
import { expandedLines } from './views/inventory.js';
import { cartonSvg, setBoxView } from './views/box-cards.js';

const root = document.querySelector('#app');
const post = (path, data) => api(path, { method: 'POST', data });
const patch = (path, data) => api(path, { method: 'PATCH', data });
const remove = (path) => api(path, { method: 'DELETE' });
const current = () => location.hash.slice(1).split('/');
const cents = (value) => Math.round(Number(value || 0) * 100);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const sessionEnded = () => T('登录已过期，请重新登录。', 'Your session ended. Sign in to continue.');
const linkGone = () => T('这个链接无效或已过期，请回到“我的账户”重新发送。', 'This link is invalid or has expired. Send a new one from My account.');
const takenEmail = () => T('这个邮箱已被其他账户使用。', 'Another account already uses this email.');
const addressValues = (scope) => Object.fromEntries([...(scope?.querySelectorAll('input[name], select[name]') ?? [])].map((input) => [input.name, input.value]));
const homeValues = (scope) => addressValues(scope.querySelector('[data-address=home]'));
const withoutBlanks = (fields, keys) => {
  for (const key of keys) if (!fields[key]) delete fields[key];
  return fields;
};
function addressError(error) {
  const message = error.message || '';
  const block = /^warehouses\.(\d+)\./.exec(message.split(':')[0]);
  const prefix = block ? T(`家庭仓 ${Number(block[1]) + 1}：`, `Home warehouse ${Number(block[1]) + 1}: `) : '';
  if (message.includes('like A1A 1A1')) return new Error(prefix + T('请输入正确的加拿大邮编，例如 V6M 1Z6。', 'Enter a Canadian postal code like V6M 1Z6.'));
  if (message.includes('like 12345')) return new Error(prefix + T('请输入正确的美国邮编，例如 98103 或 98103-1234。', 'Enter a US ZIP code like 98103 or 98103-1234.'));
  if (message.includes('province or state')) return new Error(prefix + T('请选择省或州。', 'Choose a province or state.'));
  return error;
}
let actor;
let flash;
let version = 0;
let busy = false;
let toastTimer;
let picker;
// AUTH-13 and AUTH-14: the sign-in page remembers its tab, the typed account and the resend wait across re-renders.
const signInState = { mode: 'password', identifier: '', notice: '', cooldownUntil: 0 };
let signInMethods;
// DEV-01: the floating debug control: server state (null when the panel is off), whether it is open, and the last result.
// It lives in its own host next to #app, so page re-renders keep it and it shows before and after sign-in.
const debugView = { state: undefined, open: false, notice: '' };
const debugHost = document.createElement('div');
debugHost.className = 'debug-host';
root.after(debugHost);
const drawDebug = () => { debugHost.innerHTML = debugFloat(debugView); };
let confirmedLink;
const codeWait = () => Math.max(0, Math.ceil((signInState.cooldownUntil - Date.now()) / 1000));

function afterRender() {
  picker = undefined;
  drawDebug();
  // Bar widths come from data-bar; the CSP blocks inline style attributes.
  root.querySelectorAll('[data-bar]').forEach((bar) => { bar.style.width = bar.dataset.bar + '%'; });
  clearTimeout(toastTimer);
  const toast = root.querySelector('.toast-host');
  if (toast) toastTimer = setTimeout(() => toast.remove(), 3600);
}
// Order list time range: "Custom…" opens a date range picker under the selects; applying it reloads with range=custom&from&to.
const dayOf = (text) => {
  const [year, month, day] = text.split('-').map(Number);
  return new Date(year, month - 1, day);
};
const monthOf = (day) => new Date(day.getFullYear(), day.getMonth(), 1);
function openRangePicker(select) {
  const filters = select.closest('[data-page-filters]');
  const from = filters.querySelector('input[name=from]')?.value ?? '';
  const to = filters.querySelector('input[name=to]')?.value ?? '';
  const previous = [...select.options].find((option) => option.defaultSelected)?.value ?? '';
  picker = { select, previous, from, to, editing: 'from', view: 'days', month: monthOf(from ? dayOf(from) : new Date()) };
  root.querySelector('.range-pop')?.remove();
  filters.insertAdjacentHTML('beforeend', `<div class="range-pop" role="dialog" aria-label="${T('自定义时间范围', 'Custom time range')}">
    <div class="rp-inputs"><input class="input" type="date" data-rp="from" aria-label="${T('开始日期', 'Start date')}">
    <input class="input" type="date" data-rp="to" aria-label="${T('结束日期', 'End date')}"></div><div class="rp-cal"></div>
    <div class="rp-foot"><button class="btn sm" type="button" data-action="rp-cancel">${T('取消', 'Cancel')}</button>
    <button class="btn sm primary" type="button" data-action="rp-apply">${T('应用', 'Apply')}</button></div></div>`);
  drawRangePicker();
  placeRangePicker();
}
// The picker sits right of the time range select, level with it; without room there it drops below the select.
function placeRangePicker() {
  const pop = root.querySelector('.range-pop');
  if (!pop || !picker) return;
  const box = pop.parentElement.getBoundingClientRect();
  const field = picker.select.getBoundingClientRect();
  const beside = field.right + 12 + pop.offsetWidth <= document.documentElement.clientWidth - 12;
  pop.style.left = beside ? field.right + 12 - box.left + 'px' : 'auto';
  pop.style.right = beside ? 'auto' : box.right - field.right + 'px';
  pop.style.top = (beside ? field.top : field.bottom + 6) - box.top + 'px';
}
function drawRangePicker() {
  const pop = root.querySelector('.range-pop');
  if (!pop || !picker) return;
  const { from, to, editing, month, view } = picker;
  for (const input of pop.querySelectorAll('[data-rp]')) {
    input.classList.toggle('on', input.dataset.rp === editing);
    if (document.activeElement !== input) input.value = picker[input.dataset.rp];
  }
  const end = to || from;
  const today = isoDate();
  const year = month.getFullYear();
  const yearName = (value) => T(`${value}年`, String(value));
  const monthName = (value) => new Intl.DateTimeFormat(locale(), { month: 'short' }).format(new Date(2000, value, 1));
  const pick = (target, text) => `<button class="rp-pick${view === target ? ' on' : ''}" type="button" data-action="rp-view" data-view="${target}">${text}</button>`;
  const steps = { days: [T('上个月', 'Previous month'), T('下个月', 'Next month')], months: [T('上一年', 'Previous year'), T('下一年', 'Next year')],
    years: [T('前 12 年', 'Previous 12 years'), T('后 12 年', 'Next 12 years')] }[view];
  const arrows = `<button class="icon-btn" type="button" data-action="rp-step" data-step="-1" aria-label="${steps[0]}">${ic('chevL', 16)}</button>
    <button class="icon-btn" type="button" data-action="rp-step" data-step="1" aria-label="${steps[1]}">${ic('chevR', 16)}</button>`;
  const title = view === 'years' ? `<b class="rp-span">${picker.yearsStart} – ${picker.yearsStart + 11}</b>`
    : T(pick('years', yearName(year)) + pick('months', monthName(month.getMonth())), pick('months', monthName(month.getMonth())) + pick('years', yearName(year)));
  const head = `<div class="rp-head"><span class="grow rp-title">${title}</span>
    <button class="btn sm rp-today" type="button" data-action="rp-today">${T('今天', 'Today')}</button>${arrows}</div>`;
  const cell = (classes, action, value, text) => `<button class="${classes.filter(Boolean).join(' ')}" type="button" data-action="${action}" data-value="${value}">${text}</button>`;
  if (view === 'years') {
    const years = Array.from({ length: 12 }, (_, index) => picker.yearsStart + index).map((value) => cell(['rp-cell', value === year && 'on',
      value === new Date().getFullYear() && 'today', from && value >= Number(from.slice(0, 4)) && value <= Number(end.slice(0, 4)) && 'in'], 'rp-year', value, yearName(value))).join('');
    pop.querySelector('.rp-cal').innerHTML = head + `<div class="rp-cells">${years}</div>`;
  } else if (view === 'months') {
    const key = (value) => `${year}-${String(value + 1).padStart(2, '0')}`;
    const months = Array.from({ length: 12 }, (_, value) => cell(['rp-cell', value === month.getMonth() && 'on', key(value) === today.slice(0, 7) && 'today',
      from && key(value) >= from.slice(0, 7) && key(value) <= end.slice(0, 7) && 'in'], 'rp-month', value, monthName(value))).join('');
    pop.querySelector('.rp-cal').innerHTML = head + `<div class="rp-cells">${months}</div>`;
  } else {
    const first = new Date(year, month.getMonth(), 1 - month.getDay());
    const days = Array.from({ length: 42 }, (_, index) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + index)).map((day) => {
      const key = isoDate(day.getTime());
      return cell(['rp-day', day.getMonth() !== month.getMonth() && 'out', key === today && 'today', from && key >= from && key <= end && 'in',
        key === from && 'start', from && key === end && 'end'], 'rp-day', key, day.getDate());
    }).join('');
    const weekdays = T('日,一,二,三,四,五,六', 'Su,Mo,Tu,We,Th,Fr,Sa').split(',').map((name) => `<span>${name}</span>`).join('');
    pop.querySelector('.rp-cal').innerHTML = head + `<div class="rp-week">${weekdays}</div><div class="rp-days">${days}</div>`;
  }
  pop.querySelector('[data-action=rp-apply]').disabled = !from;
}
// A start after the end moves the end, and an end before the start moves the start.
function setDay(side, value) {
  picker[side] = value;
  if (picker.from && picker.to && picker.to < picker.from) picker[side === 'from' ? 'to' : 'from'] = value;
}
// Choosing a year or month shows it and moves the date in the active box there, keeping the day where the month allows.
function moveTo(year, month) {
  picker.month = new Date(year, month, 1);
  const current = picker[picker.editing];
  if (!current) return;
  const day = Math.min(dayOf(current).getDate(), new Date(year, month + 1, 0).getDate());
  setDay(picker.editing, isoDate(new Date(year, month, day).getTime()));
}
function pickDay(key) {
  if (picker.editing === 'from' || !picker.from || key < picker.from) {
    picker.from = key;
    if (picker.to && picker.to < key) picker.to = '';
    picker.editing = 'to';
  } else {
    picker.to = key;
  }
  drawRangePicker();
}
function typeDay(input) {
  setDay(input.dataset.rp, input.value);
  if (input.value) picker.month = monthOf(dayOf(input.value));
  drawRangePicker();
}
function closeRangePicker(apply) {
  if (!picker) return;
  const { select, previous, from, to } = picker;
  picker = undefined;
  root.querySelector('.range-pop')?.remove();
  if (!apply || !from) {
    select.value = previous;
    return;
  }
  const filters = select.closest('[data-page-filters]');
  const values = [...filters.querySelectorAll('select')].filter((element) => element.value && element.name !== 'range').map((element) => [element.name, element.value]);
  const next = '#' + filters.dataset.pageFilters + '/' + new URLSearchParams([...values, ['range', 'custom'], ['from', from], ['to', to || from]]);
  if (location.hash === next) select.value = previous;
  else location.hash = next;
}
async function showLogin(message = '') {
  if (!signInMethods) signInMethods = await api('/auth/methods').catch(() => undefined);
  const { mode, identifier, notice } = signInState;
  root.innerHTML = login(message, { emailCode: Boolean(signInMethods?.emailCode), mode, identifier, notice, wait: codeWait() });
  afterRender();
}
// AUTH-11: the verification link page shows the address and binds it only when Confirm is pressed.
async function showConfirmEmail(revision) {
  const token = location.hash.slice('#confirm-email/'.length);
  const state = confirmedLink?.token === token ? { email: confirmedLink.email, done: true }
    : await post('/auth/email/check', { token }).catch((error) => ({ error: [400, 404].includes(error.status) ? linkGone() : error.message }));
  if (revision !== version) return;
  root.innerHTML = confirmEmail({ token, signedIn: Boolean(actor), ...state });
  afterRender();
}
function updateCodeButton() {
  const button = root.querySelector('[data-action=send-code]');
  if (!button || !signInState.cooldownUntil) return;
  const wait = codeWait();
  button.disabled = wait > 0;
  button.textContent = wait ? T(`重新发送（${wait} 秒）`, `Resend (${wait}s)`) : T('重新发送', 'Resend');
}
setInterval(updateCodeButton, 1000);
// A destructive action confirmed by typing `word`; resolves true only when Delete is pressed with the exact text.
function confirmTyped(title, text, word, action = T('删除', 'Delete')) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'modal';
    dialog.innerHTML = `<form class="form" method="dialog"><h2></h2><p class="t-sm c2"></p>
      <label class="field"><span class="lbl"></span><input class="input" autocomplete="off" spellcheck="false"></label>
      <div class="form-foot"><button class="btn" type="submit" value="cancel" formnovalidate>${T('取消', 'Cancel')}</button>
      <button class="btn danger" type="submit" value="ok" disabled>${esc(action)}</button></div></form>`;
    dialog.querySelector('h2').textContent = title;
    dialog.querySelector('p').textContent = text;
    dialog.querySelector('.lbl').textContent = T(`输入“${word}”确认${action}`, `Type "${word}" to confirm`);
    const input = dialog.querySelector('input');
    const confirmButton = dialog.querySelector('button[value=ok]');
    input.addEventListener('input', () => { confirmButton.disabled = input.value.trim() !== word; });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      if (!confirmButton.disabled) dialog.close('ok');
    });
    dialog.addEventListener('close', () => {
      resolve(dialog.returnValue === 'ok' && input.value.trim() === word);
      dialog.remove();
    });
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
  });
}
function toast(text, error = false) {
  root.querySelector('.toast-host')?.remove();
  const host = document.createElement('div');
  host.className = 'toast-host';
  host.innerHTML = `<div class="toast${error ? ' err' : ''}" role="status"></div>`;
  host.firstChild.textContent = text;
  root.append(host);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => host.remove(), 3600);
}
function toggleMenu(open) {
  const menu = root.querySelector('.me-menu');
  if (!menu) return;
  const show = open ?? menu.hidden;
  menu.hidden = !show;
  root.querySelector('[data-action=me-menu]').setAttribute('aria-expanded', String(show));
}

async function render() {
  const revision = ++version;
  if (location.hash.startsWith('#confirm-email/')) {
    await showConfirmEmail(revision);
    return;
  }
  if (!actor) {
    const message = flash?.error ? flash.text : '';
    flash = undefined;
    await showLogin(message);
    return;
  }
  if (location.hash === '#account') {
    location.replace('#settings/account');
    return;
  }
  if (location.hash === '#acting') {
    location.replace('#people/acting');
    return;
  }
  const [selected, id, batchId] = current();
  const key = selected || 'overview';
  try {
    if (!allowed(actor, key)) throw new Error(T('页面不可用', 'Page not available'));
    const query = id?.includes('=');
    const loading = kinds[key] ? (id && !query ? recordDetail(actor, key, id, batchId) : recordList(actor, key, query ? id : '')) : views[key](actor, id);
    // PTN-03: the floating control lists the partners an admin can act as.
    const partnerList = can(actor, 'actAs') && actingPage(key) ? api('/people').then(actablePartners) : undefined;
    const [view, partners] = await Promise.all([loading, partnerList]);
    if (revision !== version) return;
    root.innerHTML = shell(actor, key, view, flash, partners);
    flash = undefined;
    await view.mount?.(root);
  } catch (error) {
    if (revision !== version) return;
    if (error.status === 401) {
      actor = undefined;
      showLogin(sessionEnded());
      return;
    }
    root.innerHTML = shell(actor, key, page(T('无法打开此页面', 'Unable to open this page'),
      `<div class="card empty"><span>${esc(error.message)}</span><a class="btn sm" href="#overview">${T('返回总览', 'Go to overview')}</a></div>`));
  }
  afterRender();
}

async function signIn() {
  actor = await api('/auth/me');
  applyPreferences(actor);
  if (!actor.language) await patch('/auth/preferences', { language: preferences().language }).catch(() => {});
}

function readBoxes(element) {
  return [...element.querySelectorAll('[data-boxes] [data-box]')].map((box) => {
    const weight = box.querySelector('[name=weightKg]').value;
    const sides = [...box.querySelectorAll('[data-side]')].map((input) => input.value.trim());
    return {
      sizeCm: sides.some(Boolean) ? sides.join('×') : '', ...(weight ? { weightKg: Number(weight) } : {}),
      label: box.querySelector('[name=label]').value,
      items: [...box.querySelectorAll('.order-line')].map((row) => ({
        productId: row.querySelector('select').value, quantity: Number(row.querySelector('input').value),
      })),
    };
  });
}
const boxStockError = (error) => error.message === 'Not enough available stock for this box'
  ? new Error(T('可用库存不足，装不下这一箱。', 'Not enough available stock for this box.'))
  : error.message.endsWith('Enter the size as length, width and height in cm')
    ? new Error(T('尺寸要填齐长、宽、高（厘米）。', 'Enter the size as length, width and height in cm.')) : error;
// INV-09: the arrow or a click on the product row opens and closes its stock lines without reloading the page.
function toggleLines(row) {
  const productId = row.dataset.expand;
  const open = !expandedLines.has(productId);
  if (open) expandedLines.add(productId);
  else expandedLines.delete(productId);
  row.classList.toggle('open', open);
  row.querySelector('[data-action=toggle-lines]')?.setAttribute('aria-expanded', String(open));
  const lines = root.querySelector(`tr[data-lines="${CSS.escape(productId)}"]`);
  if (lines) lines.hidden = !open;
}
const taskStockError = (error) => error.message === 'A stock line of an outbound order can only be linked whole'
  ? new Error(T('属于出库工单的库存明细只能整行关联。', 'A stock line of an outbound order can only be linked whole.')) : error;
function updateReceiptSummary(form) {
  const rows = [...(form?.querySelectorAll('[data-receipt-item]') ?? [])];
  const total = rows.reduce((sum, row) => sum + Math.max(0, Number(row.querySelector('[name=quantity]')?.value || 0)), 0);
  const summary = form?.querySelector('[data-receipt-total]');
  if (summary) summary.textContent = T(`${rows.length} 种 · 合计 ${total} 件`, `${rows.length} ${rows.length === 1 ? 'product' : 'products'} · ${total} ${total === 1 ? 'unit' : 'units'}`);
}
// TSK-07: the new-task form only offers stock lines of the chosen warehouse; rows from another warehouse are dropped.
function filterTaskStock(element) {
  const list = element.querySelector('[data-task-stock]');
  if (!list) return;
  const warehouseId = element.querySelector('[name=warehouseId]')?.value ?? '';
  for (const option of list.querySelectorAll('option[data-warehouse]')) {
    option.hidden = option.disabled = option.dataset.warehouse !== warehouseId;
  }
  for (const select of list.querySelectorAll('select[name=stockLineId]')) {
    if (select.selectedOptions[0]?.disabled) select.closest('.order-line').remove();
  }
}

async function record(element, data) {
  const fields = Object.fromEntries(data);
  fields.kind = element.dataset.kind;
  if (fields.kind === 'outboundOrder') {
    fields.boxes = readBoxes(element);
    for (const key of ['sizeCm', 'weightKg', 'label', 'productId', 'quantity']) delete fields[key];
  }
  if (fields.kind === 'task') {
    fields.rewardCents = cents(fields.reward);
    fields.stock = [...element.querySelectorAll('[data-task-stock] .order-line')]
      .map((line) => ({ stockLineId: line.querySelector('[name=stockLineId]').value, quantity: Number(line.querySelector('[name=quantity]').value) }))
      .filter((line) => line.stockLineId);
    delete fields.stockLineId;
    delete fields.quantity;
  }
  if (fields.kind === 'request') fields.amountCents = cents(fields.amount);
  withoutBlanks(fields, ['due', 'referenceUrl', 'importedAt']);
  const id = element.dataset.id;
  // OUT-04: a new outbound order is a shipping plan; completed orders without batches are edited through the records API.
  const { kind, ...plan } = fields;
  const result = await (id ? patch('/records/' + id, fields) : kind === 'outboundOrder' ? post('/shipping-plans', plan) : post('/records', fields))
    .catch((error) => { throw taskStockError(boxStockError(error)); });
  location.hash = '#' + current()[0] + '/' + (id || result.id);
  return T('记录已保存。', 'Record saved.');
}

async function transition(element, _data, submitter) {
  const action = submitter?.value;
  if (!action) throw new Error(T('请选择操作', 'Choose an action'));
  const { id, kind, amount } = element.dataset;
  const data = { action };
  if (action === 'reject' || action === 'cancel') {
    const reason = prompt(T('请填写原因', 'Reason for this change'));
    if (reason == null) return null;
    if (!reason.trim()) throw new Error(T('必须填写原因', 'A reason is required'));
    data.reason = reason;
  }
  if (kind === 'task' && action === 'submit') {
    const result = prompt(T('结果说明', 'Result notes'), '');
    if (result == null) return null;
    data.result = result;
  }
  if (kind === 'request' && action === 'approve') {
    const approved = prompt(T('批准金额', 'Amount to approve'), (Number(amount) / 100).toFixed(2));
    if (approved == null) return null;
    if (!approved.trim() || !Number.isFinite(Number(approved)) || Number(approved) < 0) throw new Error(T('请输入有效金额', 'Enter a valid amount'));
    data.amountCents = cents(approved);
  }
  await post('/records/' + id + '/actions', data);
  return T('记录已更新。', 'Record updated.');
}

// OUT-07: a completed order is saved whole; the box forms and the details form send it with one part changed.
async function patchOrder(id, change) {
  const path = '/records/' + encodeURIComponent(id);
  const record = await api(path);
  const { destination = '', boxes = [] } = record.details;
  const order = {
    title: record.title, notes: record.notes ?? '', destination,
    boxes: boxes.map(({ items, sizeCm, weightKg, label }) => ({
      items: items.map(({ productId, quantity }) => ({ productId, quantity })), sizeCm: sizeCm ?? '',
      ...(weightKg != null ? { weightKg } : {}), ...(label ? { label } : {}),
    })),
  };
  await patch(path, change(order)).catch((error) => {
    throw error.message === 'Not enough available stock for this order'
      ? new Error(T('可用库存不足，无法增加这些数量。', 'Not enough available stock for the extra units.')) : boxStockError(error);
  });
}

const forms = {
  record,
  transition,
  async 'task-stock'(element, data) {
    await post('/records/' + encodeURIComponent(element.dataset.id) + '/stock', { stockLineId: data.get('stockLineId'), quantity: Number(data.get('quantity')) })
      .catch((error) => { throw taskStockError(error); });
    return T('库存已关联。', 'Stock linked.');
  },
  async 'plan-box'(element) {
    const [box] = readBoxes(element);
    const { id, box: boxId } = element.dataset;
    const path = '/shipping-plans/' + encodeURIComponent(id) + '/boxes';
    await (boxId ? api(path + '/' + encodeURIComponent(boxId), { method: 'PUT', data: box }) : post(path, box))
      .catch((error) => { throw boxStockError(error); });
    return boxId ? T('箱子已更新。', 'Box updated.') : T('已添加一箱。', 'Box added.');
  },
  async plan(element, data) {
    await patch('/shipping-plans/' + encodeURIComponent(element.dataset.id), Object.fromEntries(data));
    return T('计划已更新。', 'Plan updated.');
  },
  async 'batch-edit'(element, data) {
    const { id, batch } = element.dataset;
    await patch('/shipping-plans/' + encodeURIComponent(id) + '/batches/' + encodeURIComponent(batch), Object.fromEntries(data));
    return T('批次已更新。', 'Batch updated.');
  },
  async 'order-box'(element) {
    const [box] = readBoxes(element);
    const index = element.dataset.index;
    await patchOrder(element.dataset.id, (order) => ({
      ...order, boxes: index === undefined ? [...order.boxes, box] : order.boxes.map((entry, at) => at === Number(index) ? box : entry),
    }));
    return index === undefined ? T('已添加一箱。', 'Box added.') : T('箱子已更新。', 'Box updated.');
  },
  async 'order-details'(element, data) {
    await patchOrder(element.dataset.id, (order) => ({ ...order, ...Object.fromEntries(data) }));
    return T('工单已更新。', 'Order updated.');
  },
  async batch(element, data) {
    const id = element.dataset.id;
    const { boxIds } = shipmentSelection(element.closest('[data-shipment-group]'));
    if (!boxIds.length) throw new Error(T('请先在计划箱表格里勾选要送仓的箱子。', 'Select boxes in the plan table first.'));
    await post('/shipping-plans/' + encodeURIComponent(id) + '/batches', withoutBlanks({ ...Object.fromEntries(data), boxIds }, ['date']));
    return T(`已创建送仓批次（${boxIds.length} 箱）。`, `Shipment batch created (${boxIds.length} ${boxIds.length === 1 ? 'box' : 'boxes'}).`);
  },
  async login(_form, data) {
    await post('/auth/login', Object.fromEntries(data));
    Object.assign(signInState, { mode: 'password', identifier: '', notice: '' });
    await signIn();
  },
  // AUTH-13 and AUTH-14: a code signs in; on the reset tab it also sets the new password.
  async 'login-code'(element, data) {
    const { identifier, code, password } = Object.fromEntries(data);
    const reset = element.dataset.mode === 'reset';
    signInState.identifier = identifier.trim();
    try {
      await post('/auth/code/sign-in', { identifier: identifier.trim(), code: code.trim(), ...(reset ? { password } : {}) });
    } catch (error) {
      if (error.status === 401) throw new Error(T('验证码不正确或已过期。', 'Incorrect or expired code.'));
      throw error;
    }
    Object.assign(signInState, { mode: 'password', identifier: '', notice: '', cooldownUntil: 0 });
    await signIn();
    if (reset) return T('密码已重置，其他设备已退出登录。', 'Password reset. Other devices were signed out.');
  },
  async 'confirm-email'(element) {
    const { token } = element.dataset;
    try {
      const { email } = await post('/auth/email/confirm', { token });
      confirmedLink = { token, email };
    } catch (error) {
      if (error.status === 409) throw new Error(takenEmail());
      if (error.status === 404) throw new Error(linkGone());
      throw error;
    }
    return '';
  },
  // AUTH-11 and AUTH-12: the link goes to the new address; the current password guards the change.
  async email(_form, data) {
    const email = data.get('email').trim();
    try {
      await post('/auth/email', { email, currentPassword: data.get('currentPassword') });
    } catch (error) {
      const known = {
        'Incorrect current password': T('当前密码不正确。', 'Incorrect current password.'),
        'Another account already uses this email': takenEmail(),
        'This is already your sign-in email': T('这已经是你的登录邮箱。', 'This is already your sign-in email.'),
        'Wait a minute before sending another link': T('请等一分钟再重新发送。', 'Wait a minute before sending another link.'),
        'The email could not be sent. Try again later.': T('邮件没有发出去，请稍后再试。', 'The email could not be sent. Try again later.'),
      };
      throw new Error(known[error.message] ?? error.message);
    }
    return T(`验证链接已发送到 ${email}，请在 24 小时内打开。`, `A verification link was sent to ${email}. Open it within 24 hours.`);
  },
  async product(_form, data) {
    try {
      await post('/products', withoutBlanks(Object.fromEntries(data), ['importedAt']));
    } catch (error) {
      if (error.status === 409) throw new Error(T('这个编码已存在。', 'This code already exists.'));
      if (error.message === 'Enter both category translations') throw new Error(T('请填写分类的中英文名称，或将两项都留空。', 'Enter the category in both languages or leave both fields blank.'));
      throw error;
    }
    return T('产品已添加。', 'Product added.');
  },
  async 'edit-product'(element, data) {
    try {
      await patch('/products/' + element.dataset.id, Object.fromEntries(data));
    } catch (error) {
      if (error.status === 409) throw new Error(T('这个编码已被其他产品使用。', 'Another product already uses this code.'));
      if (error.message === 'Enter both category translations') throw new Error(T('请填写分类的中英文名称，或将两项都留空。', 'Enter the category in both languages or leave both fields blank.'));
      throw error;
    }
    return T('产品已更新。', 'Product updated.');
  },
  async 'add-warehouse'(element, data) {
    await post('/warehouses', { partnerId: element.dataset.id, home: homeValues(element) }).catch((error) => { throw addressError(error); });
    return T('家庭仓已添加。', 'Home warehouse added.');
  },
  async 'edit-warehouse'(element, data) {
    await patch('/warehouses/' + element.dataset.id, homeValues(element)).catch((error) => { throw addressError(error); });
    return T('家庭仓已更新。', 'Home warehouse updated.');
  },
  async 'edit-account'(element, data) {
    try {
      await patch('/people/' + element.dataset.id, Object.fromEntries(data));
    } catch (error) {
      if (error.status === 409) throw new Error(T('已有其他账户使用这个显示名。', 'Another account already uses this alias.'));
      throw error;
    }
    return T('账户已更新。', 'Account updated.');
  },
  async receipt(element, data) {
    const fields = Object.fromEntries(data);
    const items = [...element.querySelectorAll('[data-receipt-item]')].map((row) => ({
      productId: row.querySelector('[name=productId]')?.value,
      quantity: Number(row.querySelector('[name=quantity]')?.value),
    }));
    if (!items.length || items.some((item) => !item.productId || !Number.isInteger(item.quantity) || item.quantity < 1)) {
      throw new Error(T('请为每个产品填写正整数数量。', 'Enter a positive whole quantity for every product.'));
    }
    if (new Set(items.map((item) => item.productId)).size !== items.length) {
      throw new Error(T('同一产品只能添加一次。', 'Add each product only once.'));
    }
    const payload = { warehouseId: fields.warehouseId, kind: fields.kind, notes: fields.notes, items };
    if (fields.importedAt) payload.importedAt = fields.importedAt;
    await post('/receipts', payload);
    return T('收货已记录。', 'Receipt recorded.');
  },
  async processing(_form, data) {
    const steps = data.getAll('steps');
    if (!steps.length) throw new Error(T('请选择已完成的步骤', 'Choose the completed steps'));
    const quantity = Number(data.get('quantity'));
    const disposed = Number(data.get('disposed') || 0);
    if (!quantity && !disposed) throw new Error(T('请填写转为可用或报废的数量', 'Enter a quantity to make available or dispose'));
    const imported = data.get('importedAt');
    await post('/processing', {
      stockLineId: data.get('stockLineId'), notes: data.get('notes'), steps, quantity, disposed, ...(imported ? { importedAt: imported } : {}),
    }).catch((error) => {
      if (error.message === 'Not enough pending stock on this line') throw new Error(T('转为可用和报废的数量加起来超过了这条待处理库存。', 'Available plus disposed is more than this pending line holds.'));
      throw error;
    });
    return T('处理结果已保存。', 'Processing saved.');
  },
  async 'edit-stock-line'(element, data) {
    const id = element.dataset.id;
    const disposeAsk = (count) => confirm(T(`报废 ${count} 件？报废后不再计入在库，只在「已报废」状态下显示，可在那里恢复为可用。`,
      `Dispose of ${count} ${count === 1 ? 'unit' : 'units'}? Disposed units leave stock. They show under the Disposed status, where you can restore them.`));
    if (data.get('mode') === 'units') {
      const value = (row, field) => row.querySelector(`[data-field=${field}]`);
      const units = [...element.querySelectorAll('[data-unit]')].map((row) => ({
        disposed: value(row, 'disposed').checked, notes: value(row, 'notes').value,
      }));
      const disposed = units.filter((unit) => unit.disposed).length;
      const newlyDisposed = element.querySelector('[data-units]').dataset.disposed ? 0 : disposed;
      if (newlyDisposed && !disposeAsk(newlyDisposed)) return null;
      await post('/stock-lines/' + id + '/units', { units });
      return T('库存明细已更新。', 'Stock line updated.');
    }
    const change = { notes: data.get('notes') ?? '' };
    if (element.querySelector('[name=settled]')) change.settled = data.has('settled');
    if (data.has('dispose')) {
      if (!disposeAsk(Number(element.querySelector('[data-units]')?.dataset.quantity))) return null;
      change.status = 'disposed';
    }
    if (data.has('restore')) change.status = 'available';
    await patch('/stock-lines/' + id, change);
    return T('库存明细已更新。', 'Stock line updated.');
  },
  async 'add-field'(_form, data) {
    const fields = Object.fromEntries(data);
    if (!fields.warehouseId) delete fields.warehouseId;
    try {
      await post('/order-fields', fields);
    } catch (error) {
      if (error.status === 409) throw new Error(T('已有同名列（中文或英文名重复），会和它显示在同一张表里。', 'A column with this Chinese or English name already shows in the same table.'));
      throw error;
    }
    return T('已添加列。', 'Column added.');
  },
  async people(element, data) {
    const input = { role: data.get('role'), alias: data.get('alias'), username: data.get('username'), password: data.get('password') };
    if (input.role === 'partner') input.warehouses = [...element.querySelectorAll('[data-homes] [data-home]')].map(homeValues);
    await post('/people', input).catch((error) => {
      if (error.status === 409) throw new Error(T('这个用户名已被使用。', 'That username is already taken.'));
      throw addressError(error);
    });
    return T('账户已创建。', 'Account created.');
  },
  async upload(element, data) {
    data.set('file', await prepareFile(data.get('file')));
    data.set('rec', element.dataset.id);
    data.set('entity', element.dataset.kind);
    await post('/files', data);
    return T('文件已上传。', 'File uploaded.');
  },
  async bulk(_form, data) {
    const ids = data.getAll('fileId');
    if (!ids.length) throw new Error(T('请先选择要删除的文件', 'Select files to delete'));
    if (!confirm(T(`删除所选的 ${ids.length} 个文件？`, `Delete ${ids.length} selected ${ids.length === 1 ? 'file' : 'files'}?`))) return null;
    const result = await post('/files/bulk-delete', { ids });
    const failed = result.failed.length;
    return T(`已删除 ${result.deleted.length} 个。` + (failed ? `${failed} 个无法删除。` : ''),
      result.deleted.length + ' deleted.' + (failed ? ' ' + failed + ' could not be deleted.' : ''));
  },
  async password(_form, data) {
    await post('/auth/password', Object.fromEntries(data));
    return T('密码已修改，其他设备已退出登录。', 'Password changed. Other sessions were signed out.');
  },
};

async function newPassword() {
  const dialog = document.createElement('dialog');
  dialog.className = 'modal';
  dialog.innerHTML = `<form class="form"><h2>${T('重置密码', 'Reset password')}</h2><label class="field"><span class="lbl">${T('新密码', 'New password')}</span>
    <input class="input" name="password" type="password" minlength="${actor?.passwordMin ?? 8}" required autocomplete="new-password"></label>
    <div class="form-foot"><button type="button" class="btn">${T('取消', 'Cancel')}</button><button type="submit" class="btn primary">${T('重置', 'Reset')}</button></div></form>`;
  document.body.append(dialog);
  const value = await new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(null), { once: true });
    dialog.querySelector('button[type=button]').addEventListener('click', () => dialog.close());
    dialog.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      resolve(new FormData(event.currentTarget).get('password'));
      dialog.close();
    });
    dialog.showModal();
  });
  dialog.remove();
  return value;
}

const buttons = {
  // INV-08: the partner (or an admin acting as the partner) switches a stock line's settled marker from the expanded stock lines.
  async 'toggle-settled'(element) {
    const settled = !element.dataset.value;
    await patch('/stock-lines/' + encodeURIComponent(element.dataset.id), { settled });
    return settled ? T('已标为已结算。', 'Marked settled.') : T('已标为未结算。', 'Marked unsettled.');
  },
  async 'unlink-stock'(element) {
    await remove('/records/' + encodeURIComponent(element.dataset.id) + '/stock/' + encodeURIComponent(element.dataset.line));
    return T('已移除关联。', 'Stock unlinked.');
  },
  async 'delete-field'(element) {
    const name = element.dataset.name;
    const count = Number(element.dataset.count || 0);
    // CF-09: deleting a column is a second confirmation; Delete stays disabled until the column name is typed.
    if (!(await confirmTyped(T(`删除“${name}”列`, `Delete the "${name}" column`),
      T(`这一列在所有工单里已填的 ${count} 个值会一起删除，无法恢复。`,
        `Its ${count} filled ${count === 1 ? 'value' : 'values'} on every order are deleted too and cannot be restored.`), name))) return null;
    const { deleted } = await remove('/order-fields/' + element.dataset.id);
    return T(`已删除“${name}”列，清除了 ${deleted} 个值。`, `Deleted "${name}" and ${deleted} ${deleted === 1 ? 'value' : 'values'}.`);
  },
  async pref(element) {
    const change = { [element.dataset.key]: element.dataset.value };
    applyPreferences(change);
    if (actor) {
      Object.assign(actor, change);
      await patch('/auth/preferences', change);
    }
    return '';
  },
  async logout() {
    await post('/auth/logout');
    actor = undefined;
  },
  async 'login-mode'(button) {
    const typed = root.querySelector('.login-card [name=identifier], .login-card [name=username]')?.value.trim();
    Object.assign(signInState, { mode: button.dataset.mode, notice: '', ...(typed ? { identifier: typed } : {}) });
    await showLogin();
    root.querySelector('.login-card input:not([value]), .login-card input[value=""]')?.focus();
    return null;
  },
  // AUTH-13: the reply is the same whether or not the account exists, so the notice says "if".
  async 'send-code'(button) {
    const element = button.closest('form');
    const input = element.querySelector('[name=identifier]');
    const identifier = input.value.trim();
    if (!identifier) {
      input.reportValidity();
      return null;
    }
    await post('/auth/code', { identifier, purpose: element.dataset.mode === 'reset' ? 'reset' : 'signIn' });
    const notice = T('如果这个账户绑定了邮箱，验证码已发送，10 分钟内有效。', 'If this account has an email, a code was sent. It expires in 10 minutes.');
    Object.assign(signInState, { identifier, notice, cooldownUntil: Date.now() + 60_000 });
    let status = element.querySelector('p[role=status]');
    if (!status) {
      status = Object.assign(document.createElement('p'), { className: 't-xs c3' });
      status.setAttribute('role', 'status');
      element.querySelector('button[type=submit]').before(status);
    }
    status.textContent = notice;
    element.querySelector('[name=code]').focus();
    return null;
  },
  async 'cancel-email'() {
    await remove('/auth/email/pending');
    return T('已取消验证链接。', 'Verification link cancelled.');
  },
  // AUTH-15: an admin can remove someone's email, for example after they lose the mailbox, but cannot add one for them.
  async 'remove-email'(element) {
    if (!confirm(T(`解绑 ${element.dataset.email}？解绑后这个账户只能用密码登录。`, `Remove ${element.dataset.email}? The account can then only sign in with its password.`))) return null;
    await remove('/people/' + element.dataset.id + '/email');
    return T('邮箱已解绑。', 'Email removed.');
  },
  async 'act-as'(element) {
    await post('/auth/act-as', { userId: element.dataset.id });
    await signIn();
    // PTN-03: the floating control keeps the current page unless the partner cannot open it.
    if (element.dataset.stay === undefined || !allowed(actor, current()[0] || 'overview')) history.pushState(null, '', '#overview');
    // The acting notice renders as a pop-up card next to the floating button (views/shell.js).
    flash = { acting: true, text: T(`已切换到 ${element.dataset.name}，现在的操作都会记为你代其操作。`, `You are now acting as ${element.dataset.name}. Changes are recorded as made on their behalf.`) };
    await render();
    return null;
  },
  async 'act-stop'() {
    const name = actor.alias;
    await remove('/auth/act-as');
    await signIn();
    return T(`已结束代 ${name} 操作。`, `You stopped acting as ${name}.`);
  },
  async 'delete-file'(element) {
    const message = element.classList.contains('box-delete')
      ? T('删除这张箱唛？删除后无法恢复。', 'Delete this label? This cannot be undone.')
      : T('删除这个附件？', 'Delete this attachment?');
    if (!confirm(message)) return null;
    await remove('/files/' + element.dataset.id);
    return T('文件已删除。', 'File deleted.');
  },
  async 'release-box'(element) {
    if (!confirm(T('解除这一箱？箱内库存会释放为可用，这一箱会从计划中移除。', 'Release this box? Its stock becomes available and the box leaves the plan.'))) return null;
    await post(`/shipping-plans/${encodeURIComponent(element.dataset.plan)}/boxes/${encodeURIComponent(element.dataset.id)}/release`, { confirmed: true });
    return T('已解除装箱，库存已释放为可用。', 'Box released; its stock is available again.');
  },
  async 'remove-order-box'(element) {
    if (!confirm(T('从这个已完成的工单移除这一箱？箱内数量会恢复为可用库存。', 'Remove this box from the completed order? Its units become available stock again.'))) return null;
    const index = Number(element.dataset.index);
    await patchOrder(element.dataset.id, (order) => ({ ...order, boxes: order.boxes.filter((_box, at) => at !== index) }));
    return T('已移除这一箱。', 'Box removed.');
  },
  async 'shipment-selection'(element) {
    const { plan, id, name, op, state, version } = element.dataset;
    const { boxIds, units } = shipmentSelection(element.closest('[data-shipment-group]'));
    if (!boxIds.length) return null;
    const count = boxIds.length;
    const selected = T(`${count} 箱（共 ${units} 件）`, `${count} ${count === 1 ? 'box' : 'boxes'} (${units} units)`);
    const prompt = op === 'complete'
      ? T(`确认完成「${name}」选中的 ${selected}？将从在库数量中扣除这批货物。`, `Complete ${selected} in “${name}” and deduct them from on-hand stock?`)
      : op === 'restore'
        ? T(`将选中的 ${selected} 恢复到「${name}」继续送仓？库存数量不变。`, `Restore ${selected} to “${name}” for processing? Stock levels will stay the same.`)
        : state === 'completed'
          ? T(`确认「${name}」选中的 ${selected} 仍在仓库？转回计划后库存恢复为已装箱。`, `Are the selected ${selected} in “${name}” still in the warehouse? Return them to the plan as boxed stock?`)
          : T(`将「${name}」选中的 ${selected} 转回计划？`, `Return ${selected} from “${name}” to the plan?`);
    if (!confirm(prompt)) return null;
    try {
      await post(`/shipping-plans/${encodeURIComponent(plan)}/batches/${encodeURIComponent(id)}/actions`,
        { action: op, from: state, confirmed: true, updatedAt: Number(version), boxIds });
    } catch (error) {
      if (error.status === 409) throw new Error(T('批次或库存已变动，请重新核对并勾选。', 'The batch or stock changed. Review and select the boxes again.'));
      throw error;
    }
    if (op === 'restore') return T(`已恢复送仓 ${selected}。`, `Restored ${selected} to processing.`);
    if (op === 'complete') return T(`已完成出库 ${selected}。`, `Shipped ${selected}.`);
    return T(`已转回计划 ${selected}。`, `Returned ${selected} to the plan.`);
  },
  async 'take-backup'() {
    await post('/backups');
    return T('已完成备份。', 'Backup taken.');
  },
  async revoke(element) {
    await remove('/auth/sessions/' + element.dataset.id);
    return T('已移除该登录设备。', 'Session revoked.');
  },
  async reset(element) {
    const password = await newPassword();
    if (!password) return null;
    await patch('/people/' + element.dataset.id, { password });
    return T('密码已重置，该账户的其他设备已退出登录。', 'Password reset. Other sessions were signed out.');
  },
  async activate(element) {
    const active = element.dataset.active !== 'true';
    if (!confirm(active ? T('启用这个账户？', 'Activate this account?') : T('停用这个账户并让它退出登录？', 'Deactivate this account and sign it out?'))) return null;
    await patch('/people/' + element.dataset.id, { active });
    return active ? T('账户已启用。', 'Account activated.') : T('账户已停用。', 'Account deactivated.');
  },
};

function signedOut(error) {
  if (error.status !== 401) return false;
  actor = undefined;
  showLogin(sessionEnded());
  return true;
}

async function saveCell(input) {
  const value = input.value.trim();
  if (value === input.defaultValue || input.classList.contains('saving')) return;
  input.classList.remove('saved', 'failed');
  input.classList.add('saving');
  try {
    // CF-10: inbound number cells (data-inbound holds the batch id) save to the fixed field.
    if (input.dataset.inbound !== undefined) {
      await api('/records/' + input.dataset.rec + '/inbound-number', { method: 'PUT', data: { batchId: input.dataset.inbound, value } });
    } else {
      await api('/records/' + input.dataset.rec + '/fields', { method: 'PUT', data: { fieldId: input.dataset.field, value } });
    }
    input.value = value;
    input.defaultValue = value;
    input.classList.add('saved');
  } catch (error) {
    if (signedOut(error)) return;
    input.classList.add('failed');
    toast(error.message, true);
  } finally {
    input.classList.remove('saving');
  }
}

// FILE-07, BKP-02: storage settings save on change; when the server reports files or backups that would go, ask first.
async function saveStorage(select) {
  const box = select.closest('[data-storage-settings]');
  const values = Object.fromEntries([...box.querySelectorAll('select')].map((entry) => [entry.name, Number(entry.value)]));
  const restore = () => box.querySelectorAll('select').forEach((entry) => { entry.value = entry.dataset.saved; });
  box.querySelectorAll('select').forEach((entry) => { entry.disabled = true; });
  try {
    let result = await patch('/storage-settings', values);
    if (!result.saved) {
      const { files, backups } = result.confirm;
      const size = (bytes) => (bytes / 1048576).toFixed(2) + ' MB';
      const parts = [files.count && T(`清理 ${files.count} 个单据（${size(files.bytes)}）`, `clear ${files.count} documents (${size(files.bytes)})`),
        backups.count && T(`删除 ${backups.count} 个备份（${size(backups.bytes)}）`, `delete ${backups.count} backups (${size(backups.bytes)})`)].filter(Boolean);
      if (!confirm(T('新的设置会立即', 'The new settings will ') + parts.join(T('，并', ' and ')) + T('。继续吗？', '. Continue?'))) {
        restore();
        return;
      }
      result = await patch('/storage-settings', { ...values, confirm: true });
    }
    const done = [result.cleared && T(`已清理 ${result.cleared} 个单据。`, `Cleared ${result.cleared} documents.`),
      result.deleted && T(`已删除 ${result.deleted} 个备份。`, `Deleted ${result.deleted} backups.`)].filter(Boolean).join(' ');
    flash = { text: T('设置已保存。', 'Settings saved.') + (done ? ' ' + done : '') };
  } catch (error) {
    if (signedOut(error)) return;
    restore();
    flash = { text: error.message, error: true };
  }
  await render();
}

root.addEventListener('submit', async (event) => {
  const element = event.target;
  const handler = forms[element.dataset.form];
  if (!handler) return;
  event.preventDefault();
  if (busy) return;
  busy = true;
  const errorBox = element.querySelector('.form-error');
  const submitter = event.submitter;
  if (submitter) submitter.disabled = true;
  errorBox.hidden = true;
  try {
    const message = await handler(element, new FormData(element), submitter);
    if (message) flash = { text: message };
    if (message !== null) await render();
  } catch (error) {
    if (['login', 'login-code', 'confirm-email'].includes(element.dataset.form) || !signedOut(error)) {
      errorBox.textContent = error.message;
      errorBox.hidden = false;
    }
  } finally {
    busy = false;
    if (submitter) submitter.disabled = false;
  }
});

root.addEventListener('click', async (event) => {
  const row = event.target.closest('tr[data-href]');
  if (row && !event.target.closest('a, button, input, select, label')) {
    location.hash = row.dataset.href;
    return;
  }
  const productRow = event.target.closest('tr[data-expand]');
  if (productRow && !event.target.closest('a, input, select, label, button:not([data-action=toggle-lines])')) {
    toggleLines(productRow);
    return;
  }
  const boxCard = event.target.closest('[data-bx]');
  if (boxCard && !event.target.closest('button, a, input, select, textarea, label, .bx-more')) {
    clickBoxCard(boxCard);
    return;
  }
  if (event.target.closest('.side a')) root.querySelector('.desk')?.classList.remove('side-open');
  if (!event.target.closest('.me-menu, [data-action=me-menu]') || event.target.closest('.me-menu a')) toggleMenu(false);
  if (!event.target.closest('.act-float')) root.querySelector('details.act-float')?.removeAttribute('open');
  if (!event.target.closest('.act-pop') || event.target.closest('[data-action=act-pop-close]')) root.querySelector('.act-pop')?.remove();
  if (event.target.closest('[data-action=act-hint-close]')) {
    sessionStorage.setItem('act-hint-off', '1');
    root.querySelector('.act-hint')?.remove();
    return;
  }
  if (picker && !event.target.closest('.range-pop, select[name=range]')) closeRangePicker(false);
  const dateInput = event.target.closest('[data-rp]');
  if (dateInput && picker) {
    picker.editing = dateInput.dataset.rp;
    if (picker[picker.editing]) picker.month = monthOf(dayOf(picker[picker.editing]));
    drawRangePicker();
    return;
  }
  const button = event.target.closest('button[data-action]');
  if (!button || busy) return;
  const action = button.dataset.action;
  if (action === 'toggle-box-selection') {
    toggleBoxSelection(button);
    return;
  }
  if (action === 'bx-toggle' || action === 'bx-cancel') {
    const boxCard = button.closest('[data-bx]');
    toggleBoxCard(boxCard, action === 'bx-toggle' && !boxCard.classList.contains('open'));
    return;
  }
  if (action === 'box-view') {
    setBoxView(button.dataset.view);
    await render();
    return;
  }
  if (action === 'preview-label') {
    previewLabel(button);
    return;
  }
  if (action === 'me-menu') {
    toggleMenu();
    return;
  }
  if (action.startsWith('rp-') && picker) {
    const step = Number(button.dataset.step);
    const { month } = picker;
    if (action === 'rp-cancel' || action === 'rp-apply') {
      closeRangePicker(action === 'rp-apply');
      return;
    }
    if (action === 'rp-day') {
      pickDay(button.dataset.value);
      return;
    }
    if (action === 'rp-view') {
      picker.view = picker.view === button.dataset.view ? 'days' : button.dataset.view;
      picker.yearsStart = month.getFullYear() - 8;
    }
    if (action === 'rp-step' && picker.view === 'days') picker.month = new Date(month.getFullYear(), month.getMonth() + step, 1);
    if (action === 'rp-step' && picker.view === 'months') picker.month = new Date(month.getFullYear() + step, month.getMonth(), 1);
    if (action === 'rp-step' && picker.view === 'years') picker.yearsStart += step * 12;
    if (action === 'rp-today') {
      picker.month = monthOf(new Date());
      picker.view = 'days';
    }
    if (action === 'rp-year' || action === 'rp-month') {
      moveTo(action === 'rp-year' ? Number(button.dataset.value) : month.getFullYear(), action === 'rp-month' ? Number(button.dataset.value) : month.getMonth());
      picker.view = 'days';
    }
    drawRangePicker();
    return;
  }
  if (action === 'add-column') {
    root.querySelector('dialog[data-dialog=add-column]')?.showModal();
    return;
  }
  if (action === 'open-dialog') {
    root.querySelector(`dialog[data-dialog="${CSS.escape(button.dataset.dialog)}"]`)?.showModal();
    return;
  }
  if (action === 'line-mode') {
    const element = button.closest('form');
    const mode = button.dataset.mode;
    element.querySelector('[name=mode]').value = mode;
    for (const tab of button.parentElement.children) tab.classList.toggle('on', tab === button);
    for (const panel of element.querySelectorAll('[data-mode-panel]')) panel.hidden = panel.dataset.modePanel !== mode;
    const list = element.querySelector('[data-units]');
    if (mode === 'units' && !list.children.length) list.innerHTML = unitRows(list.dataset);
    return;
  }
  if (action === 'close-dialog') {
    button.closest('dialog')?.close();
    return;
  }
  if (action === 'menu') {
    root.querySelector('.desk')?.classList.toggle('side-open');
    return;
  }
  if (action === 'add-line') {
    const element = button.closest('form');
    button.closest('[data-box]').querySelector('[data-lines]').append(element.querySelector('template[data-line-template]').content.cloneNode(true));
    drawBoxArt(button.closest('[data-bx]'));
    return;
  }
  if (action === 'add-receipt-item') {
    const form = button.closest('form');
    form.querySelector('[data-receipt-items]').append(form.querySelector('template[data-receipt-template]').content.cloneNode(true));
    updateReceiptSummary(form);
    form.querySelector('[data-receipt-item]:last-child [name=productId]')?.focus();
    return;
  }
  if (action === 'remove-receipt-item') {
    const form = button.closest('form');
    const rows = form.querySelectorAll('[data-receipt-item]');
    if (rows.length > 1) button.closest('[data-receipt-item]').remove();
    updateReceiptSummary(form);
    return;
  }
  if (action === 'add-box') {
    const element = button.closest('form');
    element.querySelector('[data-boxes]').append(element.querySelector('template[data-box-template]').content.cloneNode(true));
    element.querySelector('[data-boxes] [data-box]:last-child [data-side]')?.focus();
    return;
  }
  if (action === 'remove-box') {
    const box = button.closest('[data-box]');
    if (box.parentElement.children.length > 1) box.remove();
    return;
  }
  if (action === 'add-home') {
    const element = button.closest('form');
    element.querySelector('[data-homes]').append(element.querySelector('template[data-home-template]').content.cloneNode(true));
    element.querySelector('[data-homes] [data-home]:last-child [name=street1]')?.focus();
    return;
  }
  if (action === 'remove-home') {
    button.closest('[data-home]').remove();
    return;
  }
  if (action === 'remove-line') {
    const boxCard = button.closest('[data-bx]');
    const line = button.closest('.order-line');
    if (line.parentElement.children.length > 1) line.remove();
    drawBoxArt(boxCard);
    return;
  }
  if (action === 'add-task-stock') {
    const element = button.closest('form');
    element.querySelector('[data-task-stock]').append(element.querySelector('template[data-stock-template]').content.cloneNode(true));
    filterTaskStock(element);
    return;
  }
  if (action === 'remove-stock-row') {
    button.closest('.order-line').remove();
    return;
  }
  const handler = buttons[action];
  if (!handler) return;
  const keepMenu = Boolean(button.closest('.me-menu')) && action === 'pref';
  busy = true;
  button.disabled = true;
  try {
    const message = await handler(button);
    if (message) flash = { text: message };
    if (message !== null) await render();
    if (keepMenu) toggleMenu(true);
  } catch (error) {
    if (!signedOut(error)) {
      flash = { text: error.message, error: true };
      await render();
    }
  } finally {
    button.disabled = action === 'send-code' && codeWait() > 0;
    updateCodeButton();
    busy = false;
  }
});

async function previewLabel(button) {
  const url = '/api/files/' + encodeURIComponent(button.dataset.id);
  const dialog = document.createElement('dialog');
  dialog.className = 'modal label-preview';
  dialog.setAttribute('aria-labelledby', 'label-preview-title');
  dialog.innerHTML = `<header><h2 id="label-preview-title">${T('箱唛预览', 'Label preview')}</h2>
    <a class="btn sm" href="${url}" download>${T('下载', 'Download')}</a>
    <button type="button" class="icon-btn" data-action="close-dialog" aria-label="${T('关闭', 'Close')}" autofocus>${ic('x', 18)}</button></header>
    <div class="preview-body"><span class="c3" role="status">${T('正在加载…', 'Loading…')}</span></div>`;
  const body = dialog.querySelector('.preview-body');
  const controller = new AbortController();
  let source;
  const close = () => dialog.close();
  window.addEventListener('hashchange', close);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
  dialog.addEventListener('close', () => {
    window.removeEventListener('hashchange', close);
    controller.abort();
    if (source) URL.revokeObjectURL(source);
    dialog.remove();
  });
  root.append(dialog);
  dialog.showModal();
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error();
    const blob = await response.blob();
    if (!dialog.open) return;
    const pdf = blob.type === 'application/pdf';
    if (!pdf && !blob.type.startsWith('image/')) throw new Error();
    const media = document.createElement(pdf ? 'iframe' : 'img');
    media.title = button.title;
    source = URL.createObjectURL(blob);
    media.src = source;
    if (!pdf) {
      media.alt = button.title;
      await media.decode();
    }
    body.replaceChildren(media);
  } catch {
    body.textContent = T('无法预览箱唛，请尝试下载。', 'Preview unavailable. Try downloading the label.');
  }
}

// OUT-06: choosing a file in a box's label cell uploads it as that box's label.
async function uploadBoxLabel(input) {
  if (busy || !input.files[0]) return;
  busy = true;
  try {
    const data = new FormData();
    data.set('file', await prepareFile(input.files[0]));
    data.set('rec', input.dataset.rec);
    data.set('entity', 'outboundOrder');
    data.set('category', 'label');
    data.set('box', input.dataset.boxLabel);
    await post('/files', data);
    flash = { text: T('箱唛已上传。', 'Box label uploaded.') };
  } catch (error) {
    if (signedOut(error)) return;
    flash = { text: error.message, error: true };
  } finally {
    busy = false;
  }
  await render();
}

function toggleBoxSelection(button) {
  const group = button.closest('[data-shipment-group]');
  const editing = button.getAttribute('aria-expanded') !== 'true';
  if (editing) group.querySelectorAll('[data-bx].open').forEach((boxCard) => toggleBoxCard(boxCard, false));
  const label = editing ? T('退出选箱', 'Exit selection') : T('选择箱子', 'Select boxes');
  button.setAttribute('aria-expanded', String(editing));
  button.setAttribute('aria-label', label);
  button.title = label;
  button.innerHTML = ic(editing ? 'x' : 'pencil', 15);
  group.querySelectorAll('[data-shipment-all], [data-shipment-pick]').forEach(field => {
    field.hidden = field.disabled = !editing;
    field.checked = field.indeterminate = false;
  });
  group.querySelectorAll('[data-selection-only]').forEach(element => { element.hidden = !editing; });
  updateShipmentSelection(group.querySelector('[data-shipment-all]'));
}

// OUT-06: a box card opens in place. An edit card keeps a copy of its fields so cancel restores them.
const boxDrafts = new WeakMap();
function toggleBoxCard(boxCard, open) {
  const more = boxCard.querySelector('.bx-more');
  const fields = boxCard.querySelector('.bx-more form [data-boxes]');
  if (open) {
    if (fields) boxDrafts.set(boxCard, fields.innerHTML);
  } else if (fields && boxDrafts.has(boxCard)) {
    fields.innerHTML = boxDrafts.get(boxCard);
    boxDrafts.delete(boxCard);
    drawBoxArt(boxCard);
  }
  boxCard.classList.toggle('open', open);
  more.hidden = !open;
  boxCard.querySelectorAll('[data-action=bx-toggle]').forEach((toggle) => toggle.setAttribute('aria-expanded', String(open)));
  if (open) {
    more.querySelector('input:not([type=hidden]), select')?.focus({ preventScroll: true });
    boxCard.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function clickBoxCard(boxCard) {
  const pick = boxCard.querySelector('[data-shipment-pick]:not(:disabled)');
  if (pick) {
    pick.checked = !pick.checked;
    updateShipmentSelection(pick);
    return;
  }
  if (boxCard.closest('[data-shipment-group]')?.querySelector('[data-action=toggle-box-selection][aria-expanded=true]')) return;
  const open = boxCard.classList.contains('open');
  if (open && boxCard.querySelector('.bx-more form')) return;
  toggleBoxCard(boxCard, !open);
}

// Redraws a card's carton from its saved size and contents, or from the open edit form while it is being changed.
function drawBoxArt(boxCard) {
  const art = boxCard?.querySelector('[data-art]');
  if (!art) return;
  const editing = boxCard.classList.contains('open') ? boxCard.querySelector('.bx-more form [data-box]') : null;
  let sizeCm = art.dataset.size;
  let lines = art.dataset.lines ? art.dataset.lines.split('|') : [];
  if (editing) {
    const sides = [...editing.querySelectorAll('[data-side]')].map((input) => input.value.trim());
    sizeCm = sides.every(Boolean) ? sides.join('×') : '';
    lines = [...editing.querySelectorAll('.order-line')].flatMap((line) => {
      const select = line.querySelector('select[name=productId]');
      const quantity = line.querySelector('[name=quantity]')?.value;
      if (!select?.value || !quantity) return [];
      return [`${select.selectedOptions[0].textContent.split(' · ')[0]} ×${quantity}`];
    });
  }
  art.innerHTML = cartonSvg({ sizeCm, lines, done: 'done' in art.dataset, scale: Number(art.dataset.scale) || undefined });
}

root.addEventListener('input', (event) => {
  const boxCard = event.target.closest?.('[data-bx].open');
  if (boxCard?.querySelector('.bx-more form')) drawBoxArt(boxCard);
  const receipt = event.target.closest?.('[data-form=receipt]');
  if (receipt) updateReceiptSummary(receipt);
});

function shipmentSelection(group) {
  const checked = [...group.querySelectorAll('[data-shipment-pick]:checked')];
  return { boxIds: checked.map(field => field.value), units: checked.reduce((sum, field) => sum + Number(field.dataset.units), 0) };
}

function updateShipmentSelection(field) {
  const group = field.closest('[data-shipment-group]');
  const all = group.querySelector('[data-shipment-all]');
  const choices = group.querySelectorAll('[data-shipment-pick]');
  if (field === all) choices.forEach(choice => { choice.checked = all.checked; });
  const { boxIds, units } = shipmentSelection(group);
  const count = boxIds.length;
  all.checked = count === choices.length;
  all.indeterminate = count > 0 && !all.checked;
  group.querySelectorAll('[data-action="shipment-selection"], [data-form="batch"] button[type="submit"]').forEach(control => { control.disabled = !count; });
  group.querySelector('[data-shipment-count]').textContent = count
    ? T(`已选 ${count} 箱 · ${units} 件`, `${count} selected · ${units} units`) : '';
}

root.addEventListener('change', (event) => {
  const field = event.target;
  if (field.matches('[data-shipment-all], [data-shipment-pick]')) {
    updateShipmentSelection(field);
    return;
  }
  if (field.dataset.boxLabel !== undefined) {
    uploadBoxLabel(field);
    return;
  }
  // OUT-06: once any side of a box size is filled, all three are required.
  if (field.dataset.side !== undefined) {
    const sides = [...field.closest('.size-input').querySelectorAll('[data-side]')];
    const filled = sides.some((input) => input.value !== '');
    for (const input of sides) input.required = filled;
    return;
  }
  if (field.name === 'databaseTable') {
    location.hash = '#database/table=' + encodeURIComponent(field.value);
    return;
  }
  if (field.closest('[data-storage-settings]')) {
    saveStorage(field);
    return;
  }
  // INV-09 and the order list: each selector reloads the page with all values in the address.
  const pageFilters = field.closest('[data-page-filters]');
  if (field.dataset.rp !== undefined) {
    if (picker) typeDay(field);
    return;
  }
  if (pageFilters && field.name === 'range' && field.value === 'pick') {
    openRangePicker(field);
    return;
  }
  if (pageFilters) {
    // Changing a parent select clears the select that depends on it: a new warehouse starts with all products, a new user with all warehouses.
    const dependent = { warehouse: 'code', category: 'code', user: 'warehouse' }[field.name];
    // The custom range keeps its from/to only while the time range stays on it.
    const custom = pageFilters.querySelector('select[name=range]')?.value === 'custom';
    const values = [...pageFilters.querySelectorAll('select, input[type=hidden]')]
      .filter((element) => element.value && element.name !== dependent && (custom || !['from', 'to'].includes(element.name)))
      .map((element) => [element.name, element.value]);
    location.hash = '#' + pageFilters.dataset.pageFilters + (values.length ? '/' + new URLSearchParams(values) : '');
    return;
  }
  if (field.classList.contains('cell-input')) {
    saveCell(field);
    return;
  }
  if (field.name === 'stockLineId') {
    const input = (field.closest('.order-line') ?? field.form).querySelector('[name=quantity]');
    input.max = field.selectedOptions[0]?.dataset.qty ?? '';
    input.value = input.max;
    input.readOnly = field.selectedOptions[0]?.dataset.whole !== undefined;
    const disposed = field.form.querySelector('[name=disposed]');
    if (disposed) {
      disposed.max = input.max;
      disposed.value = 0;
    }
    return;
  }
  if (field.name === 'warehouseId' && field.form?.querySelector('[data-task-stock]')) {
    filterTaskStock(field.form);
    return;
  }
  if (field.name !== 'role') return;
  const warehouseFields = field.closest('form').querySelector('[data-warehouse-inputs]');
  warehouseFields.hidden = field.value !== 'partner';
  for (const input of warehouseFields.querySelectorAll('input, select, button')) input.disabled = warehouseFields.hidden;
});

function placeTip(event) {
  const tip = event.target.closest?.('.tip');
  const body = tip?.querySelector('.tip-body');
  if (!body || tip.contains(event.relatedTarget)) return;
  body.removeAttribute('style');
  requestAnimationFrame(() => {
    const { width, height } = body.getBoundingClientRect();
    if (!width) return;
    const icon = tip.getBoundingClientRect();
    const field = (tip.closest('.field') ?? tip).getBoundingClientRect();
    const floor = (document.querySelector('.dtop')?.getBoundingClientRect().bottom ?? 0) + 8;
    const right = window.innerWidth - 8;
    let left = Math.min(icon.left - 8, right - width);
    let top = icon.top - height - 6;
    if (top < floor) {
      top = Math.max(floor, Math.min(icon.top - 4, window.innerHeight - 8 - height));
      if (field.right + 8 + width <= right) left = field.right + 8;
      else if (field.left - 8 - width >= 8) left = field.left - 8 - width;
      else top = field.bottom + 6;
    }
    body.style.cssText = `position: fixed; left: ${Math.max(8, left)}px; top: ${top}px; bottom: auto;`;
  });
}
root.addEventListener('mouseover', placeTip);
root.addEventListener('focusin', placeTip);
root.addEventListener('click', (event) => { if (event.target.closest?.('.tip')) event.preventDefault(); });

// INV-10: one row per unit of a stock line, prefilled from the line; built when the unit-by-unit tab first opens.
function unitRows({ quantity, disposed, notes }) {
  return Array.from({ length: Number(quantity) }, (_, index) => `<div class="unit-row" data-unit><span class="unit-no">${index + 1}</span>
    <label class="checkline unit-dispose"><input type="checkbox" data-field="disposed"${disposed ? ' checked' : ''}> ${T('报废', 'Dispose')}</label>
    <input class="input" data-field="notes" maxlength="4000" value="${esc(notes)}" aria-label="${T(`第 ${index + 1} 件备注`, `Notes for unit ${index + 1}`)}"></div>`).join('');
}

window.addEventListener('hashchange', render);
// DEV-01: each data set has its own sign-ins, so after a switch or reset the session is checked again; a signed-out user gets the sign-in page.
async function afterDataChange() {
  if (actor) await signIn().catch(() => { actor = undefined; });
  await render();
}
const debugActions = {
  // DEV-01: reopens the server on the other data set.
  async 'debug-use'(button) {
    if (button.classList.contains('on')) return;
    debugView.state = await post('/debug/use', { source: button.dataset.source });
    debugView.notice = T(`已切换到 ${debugView.state.directory}。`, `Now using ${debugView.state.directory}.`);
    await afterDataChange();
  },
  // DEV-02: the same as `npm run seed -- --reset` for the data set in use, after typing its directory name.
  async 'debug-reset'(button) {
    const directory = button.dataset.directory;
    if (!(await confirmTyped(T('重置数据', 'Reset data'),
      T(`会删除 ${directory} 的数据库，并从种子数据重新导入。测试中做的所有修改都会丢失。`,
        `The ${directory} database is deleted and loaded again from the seed data. Every change made while testing is lost.`),
      directory, T('重置', 'Reset')))) return;
    button.textContent = T('正在重置…', 'Resetting…');
    const result = await post('/debug/reset');
    debugView.state = result;
    debugView.notice = result.output;
    await afterDataChange();
  },
  // DEV-03: rewrites the seed folder's table files from the database in use; the page stays as it is.
  async 'debug-save'(button) {
    button.textContent = T('正在保存…', 'Saving…');
    const result = await post('/debug/save');
    debugView.state = result;
    debugView.notice = result.output;
  },
};
debugHost.addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (button?.dataset.action === 'debug-close') {
    button.closest('details').open = false;
    debugView.open = false;
    return;
  }
  const action = debugActions[button?.dataset.action];
  if (!action || busy) return;
  busy = true;
  for (const control of debugHost.querySelectorAll('button')) control.disabled = true;
  try {
    await action(button);
  } catch (error) {
    debugView.notice = error.message;
  } finally {
    busy = false;
    drawDebug();
  }
});
// The panel stays open across re-renders once opened; toggle does not bubble, so listen while capturing.
debugHost.addEventListener('toggle', (event) => {
  if (event.target.matches?.('.debug-float')) debugView.open = event.target.open;
}, true);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    toggleMenu(false);
    closeRangePicker(false);
  }
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || !input.classList.contains('cell-input')) return;
  if (event.key === 'Enter') input.blur();
  if (event.key === 'Escape') {
    input.value = input.defaultValue;
    input.blur();
  }
});
try {
  await signIn();
} catch (error) {
  actor = undefined;
  if (error.status !== 401) flash = { text: error.message, error: true };
}
// DEV-01: the debug API exists only with DEBUG_PANEL=1; without it the request fails once and the control stays hidden.
debugView.state = await api('/debug').catch(() => null);
await render();
