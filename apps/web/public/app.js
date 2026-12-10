import { api, prepareFile } from './client.js';
import { ic } from './icons.js';
import { applyPreferences, preferences, T } from './preferences.js';
import { kinds, allowed, pageName, page, shell, login, recordList, recordDetail, views, isoDate, editing } from './views.js';

const root = document.querySelector('#app');
const post = (path, data) => api(path, { method: 'POST', data });
const patch = (path, data) => api(path, { method: 'PATCH', data });
const remove = (path) => api(path, { method: 'DELETE' });
const current = () => location.hash.slice(1).split('/');
const cents = (value) => Math.round(Number(value || 0) * 100);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const sessionEnded = () => T('登录已过期，请重新登录。', 'Your session ended. Sign in to continue.');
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

function afterRender() {
  for (const element of root.querySelectorAll('[data-w]')) element.style.width = element.dataset.w + '%';
  applyFilter();
  clearTimeout(toastTimer);
  const toast = root.querySelector('.toast-host');
  if (toast) toastTimer = setTimeout(() => toast.remove(), 3600);
}
function applyFilter() {
  const element = root.querySelector('form[data-form=list-filter]');
  if (!element) return;
  const filterKeys = element.dataset.keys.split(',').filter(Boolean);
  const fallback = element.dataset.scope;
  const values = Object.fromEntries(new FormData(element));
  const query = new URLSearchParams(Object.entries(values).filter(([key, value]) => value && !(key === 'scope' && value === fallback)));
  history.replaceState(null, '', '#' + element.dataset.page + (query.size ? '/' + query : ''));
  const search = (values.q || '').trim().toLowerCase();
  const matches = (row, keys) => keys.every((key) => !values[key] || (key === 'scope' && values.scope === 'all') ||
    (row.dataset[key] ?? '').split('|').includes(values[key]));
  for (const kind of ['sum', 'line']) {
    const rows = [...root.querySelectorAll(`tr[data-${kind}]`)];
    if (!rows.length) continue;
    let shown = 0;
    let units = 0;
    for (const row of rows) {
      const visible = kind === 'sum' ? matches(row, ['code', 'warehouse'])
        : matches(row, [...filterKeys, 'scope']) && (!search || row.dataset.search.includes(search));
      row.hidden = !visible;
      if (visible) {
        shown += 1;
        units += Number(row.dataset.qty || 0);
      }
    }
    rows[0].closest('.tbl-wrap').hidden = !shown;
    root.querySelector(`[data-filter-empty=${kind}]`).hidden = Boolean(shown);
    const counter = kind === 'line' && root.querySelector('[data-filter-count]');
    if (counter && rows[0].dataset.qty !== undefined) {
      counter.textContent = T(`${shown} / ${rows.length} 条 · 共 ${units} 件`,
        `${shown} of ${rows.length} ${rows.length === 1 ? 'line' : 'lines'} · ${units} ${units === 1 ? 'unit' : 'units'}`);
    } else if (counter) {
      counter.textContent = T(`${shown} / ${rows.length} 条`, `${shown} of ${rows.length}`);
    }
  }
  for (const option of element.querySelectorAll('.filter-menu [data-action=filter-set], .seg [data-action=filter-set]')) {
    option.classList.toggle('on', values[option.dataset.key] === option.dataset.value);
  }
  for (const flag of element.querySelectorAll('[data-filter-flag]')) flag.checked = values[flag.dataset.filterFlag] === 'yes';
  const set = filterKeys.filter((key) => values[key]);
  const count = element.querySelector('[data-filter-n]');
  count.hidden = !set.length;
  count.textContent = set.length;
  const chips = element.querySelector('[data-filter-chips]');
  chips.hidden = !set.length;
  chips.innerHTML = set.map((key) => {
    const remove = `<button class="chip-x" type="button" data-action="filter-set" data-key="${key}" data-value="" aria-label="${T('移除', 'Remove')}">${ic('x', 12)}</button></span>`;
    const flag = element.querySelector(`[data-flag-label="${key}"]`);
    if (flag) {
      const name = esc(flag.textContent.trim());
      return `<span class="chip"><button type="button" data-action="filter-edit" data-key="root"><b>${name}</b>${values[key] === 'yes' ? '' : T('：否', ': No')}</button>` + remove;
    }
    const panel = element.querySelector(`[data-panel="${key}"]`);
    const option = panel?.querySelector(`[data-value="${CSS.escape(values[key])}"]`);
    return `<span class="chip"><button type="button" data-action="filter-edit" data-key="${key}">${esc(panel?.dataset.label ?? key)}${T('：', ': ')}<b>${esc(option?.textContent.trim() || values[key])}</b></button>` +
      remove;
  }).join('') + `<button class="fb-clear" type="button" data-action="clear-filter">${T('清除筛选', 'Clear filters')}</button>`;
}
function filterMenu(open, panel = 'root') {
  const menu = root.querySelector('.filter-menu');
  if (!menu) return;
  menu.hidden = !open;
  root.querySelector('[data-action=filter-menu]').setAttribute('aria-expanded', String(open));
  if (!open) return;
  for (const element of menu.querySelectorAll('[data-panel]')) element.hidden = element.dataset.panel !== panel;
  menu.querySelector(`[data-panel="${panel}"] .mm-item:not(.fm-back)`)?.focus();
}
function showLogin(message = '') {
  root.innerHTML = login(message);
  afterRender();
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
  if (!actor) {
    showLogin(flash?.error ? flash.text : '');
    flash = undefined;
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
  const [selected, id] = current();
  const key = selected || 'overview';
  if (key !== 'orders') editing.columns = false;
  try {
    if (!allowed(actor, key)) throw new Error(T('页面不可用', 'Page not available'));
    const query = id?.includes('=');
    const view = kinds[key] ? await (id && !query ? recordDetail(actor, key, id) : recordList(actor, key, query ? id : '')) : await views[key](actor, id);
    if (revision !== version) return;
    root.innerHTML = shell(actor, key, view, flash);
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

async function record(element, data) {
  const fields = Object.fromEntries(data);
  fields.kind = element.dataset.kind;
  if (fields.kind === 'outboundOrder') {
    fields.boxes = [...element.querySelectorAll('[data-boxes] [data-box]')].map((box) => {
      const weight = box.querySelector('[name=weightKg]').value;
      return {
        sizeCm: box.querySelector('[name=sizeCm]').value, ...(weight ? { weightKg: Number(weight) } : {}),
        label: box.querySelector('[name=label]').value,
        items: [...box.querySelectorAll('.order-line')].map((row) => ({
          productId: row.querySelector('select').value, quantity: Number(row.querySelector('input').value),
        })),
      };
    });
    for (const key of ['sizeCm', 'weightKg', 'label', 'productId', 'quantity']) delete fields[key];
  }
  if (fields.kind === 'task') fields.rewardCents = cents(fields.reward);
  if (fields.kind === 'request') fields.amountCents = cents(fields.amount);
  withoutBlanks(fields, ['due', 'referenceUrl', 'importedAt']);
  const id = element.dataset.id;
  const result = await (id ? patch('/records/' + id, fields) : post('/records', fields));
  location.hash = '#' + current()[0] + '/' + (id || result.id);
  return T('记录已保存。', 'Record saved.');
}

async function transition(element, _data, submitter) {
  const action = submitter?.value;
  if (!action) throw new Error(T('请选择操作', 'Choose an action'));
  const { id, kind, state, amount } = element.dataset;
  const data = { action };
  if (action === 'reject' || (action === 'cancel' && state !== 'draft')) {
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

const forms = {
  record,
  transition,
  'list-filter'() {
    return null;
  },
  async login(_form, data) {
    await post('/auth/login', Object.fromEntries(data));
    await signIn();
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
  async receipt(_form, data) {
    const fields = withoutBlanks(Object.fromEntries(data), ['importedAt']);
    await post('/receipts', { ...fields, quantity: Number(fields.quantity), multipleReturns: data.has('multipleReturns') });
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
    const change = { notes: data.get('notes') ?? '', multipleReturns: data.has('multipleReturns') };
    if (element.querySelector('[name=settled]')) change.settled = data.has('settled');
    await patch('/stock-lines/' + element.dataset.id, change);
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
  async 'custom-value'(form, data) {
    await api('/records/' + form.dataset.id + '/fields', { method: 'PUT', data: { fieldId: form.dataset.field, value: data.get('value') } });
    return T('已保存。', 'Field saved.');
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
  async 'file-defaults'(_form, data) {
    await patch('/file-settings', { label: Number(data.get('label')), evidence: Number(data.get('evidence')) });
    return T('保留期已保存。', 'Retention saved.');
  },
  'file-filter'(_form, data) {
    const query = new URLSearchParams([...data].filter(([, value]) => value));
    location.hash = '#files' + (query.size ? '/' + query : '');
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
  async 'delete-field'(element) {
    const name = element.dataset.name;
    if (!confirm(T(`删除“${name}”列？所有工单里这一列已填的值都会一起删除，无法恢复。`,
      `Delete the "${name}" column? Its values on every order are deleted too and cannot be restored.`))) return null;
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
  async 'act-as'(element) {
    await post('/auth/act-as', { userId: element.dataset.id });
    await signIn();
    history.pushState(null, '', '#overview');
    return T(`已切换到 ${element.dataset.name}，现在的操作都会记为你代其操作。`, `You are now acting as ${element.dataset.name}. Changes are recorded as made on their behalf.`);
  },
  async 'act-stop'() {
    const name = actor.alias;
    await remove('/auth/act-as');
    await signIn();
    history.pushState(null, '', '#people/acting');
    return T(`已结束代 ${name} 操作。`, `You stopped acting as ${name}.`);
  },
  async 'delete-file'(element) {
    if (!confirm(T('删除这个附件？', 'Delete this attachment?'))) return null;
    await remove('/files/' + element.dataset.id);
    return T('文件已删除。', 'File deleted.');
  },
  async permanent(element) {
    await patch('/files/' + element.dataset.id, { expiresAt: null });
    return T('文件已设为永久保留。', 'File made permanent.');
  },
  async expiry(element) {
    const date = prompt(T('新的过期日期（YYYY-MM-DD）', 'New expiry date (YYYY-MM-DD)'), element.dataset.date || isoDate());
    if (date == null) return null;
    const expiresAt = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date + 'T23:59:59') : NaN;
    if (!Number.isFinite(expiresAt) || isoDate(expiresAt) !== date) throw new Error(T('请输入有效日期', 'Enter a valid expiry date'));
    await patch('/files/' + element.dataset.id, { expiresAt });
    return T('有效期已更新。', 'Expiry updated.');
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
    await api('/records/' + input.dataset.rec + '/fields', { method: 'PUT', data: { fieldId: input.dataset.field, value } });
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
    if (element.dataset.form === 'login' || !signedOut(error)) {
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
  if (event.target.closest('.side a')) root.querySelector('.desk')?.classList.remove('side-open');
  if (!event.target.closest('.me-menu, [data-action=me-menu]') || event.target.closest('.me-menu a')) toggleMenu(false);
  if (!event.target.closest('.filter-menu, [data-action=filter-menu], [data-action=filter-edit]')) filterMenu(false);
  const button = event.target.closest('button[data-action]');
  if (!button || busy) return;
  const action = button.dataset.action;
  if (action === 'me-menu') {
    toggleMenu();
    return;
  }
  if (action === 'columns-lock') {
    editing.columns = !editing.columns;
    await render();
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
    return;
  }
  if (action === 'add-box') {
    const element = button.closest('form');
    element.querySelector('[data-boxes]').append(element.querySelector('template[data-box-template]').content.cloneNode(true));
    element.querySelector('[data-boxes] [data-box]:last-child [name=sizeCm]')?.focus();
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
    const line = button.closest('.order-line');
    if (line.parentElement.children.length > 1) line.remove();
    return;
  }
  if (action === 'clear-filter') {
    const filter = button.closest('form');
    for (const input of filter.querySelectorAll('input')) input.value = input.name === 'scope' ? filter.dataset.scope : '';
    applyFilter();
    return;
  }
  if (action === 'filter-menu') {
    filterMenu(root.querySelector('.filter-menu').hidden);
    return;
  }
  if (action === 'filter-open' || action === 'filter-edit') {
    filterMenu(true, button.dataset.key);
    return;
  }
  if (action === 'filter-set') {
    button.closest('form').querySelector(`input[type=hidden][name="${button.dataset.key}"]`).value = button.dataset.value;
    filterMenu(false);
    applyFilter();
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
    button.disabled = false;
    busy = false;
  }
});

root.addEventListener('input', (event) => {
  const field = event.target;
  if (field.form?.dataset.form !== 'list-filter') return;
  if (field.dataset.filterFlag) field.form.querySelector(`input[type=hidden][name="${field.dataset.filterFlag}"]`).value = field.checked ? 'yes' : '';
  applyFilter();
});

root.addEventListener('change', (event) => {
  const field = event.target;
  if (field.name === 'databaseTable') {
    location.hash = '#database/table=' + encodeURIComponent(field.value);
    return;
  }
  if (field.classList.contains('cell-input')) {
    saveCell(field);
    return;
  }
  if (field.name === 'stockLineId') {
    const input = field.form.querySelector('[name=quantity]');
    input.max = field.selectedOptions[0]?.dataset.qty ?? '';
    input.value = input.max;
    const disposed = field.form.querySelector('[name=disposed]');
    if (disposed) {
      disposed.max = input.max;
      disposed.value = 0;
    }
    return;
  }
  if (field.name !== 'role') return;
  const warehouseFields = field.closest('form').querySelector('[data-warehouse-inputs]');
  warehouseFields.hidden = field.value !== 'partner';
  for (const input of warehouseFields.querySelectorAll('input, select, button')) input.disabled = warehouseFields.hidden;
});

window.addEventListener('hashchange', render);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    toggleMenu(false);
    filterMenu(false);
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
await render();
