import { api } from '../client.js';
import { ic } from '../icons.js';
import { T } from '../preferences.js';
import { choose, esc, page, pageName, stack } from './shared.js';

const databaseTableNames = {
  audit: '审计日志', files: '文件', order_fields: '工单自定义列', order_field_values: '工单自定义值', products: '产品', receipts: '收货记录',
  records: '工单、任务和申请', sessions: '登录会话', settings: '设置', settlements: '结算明细', stock_lines: '库存明细', stock_processing: '库存处理',
  users: '账户', warehouses: '仓库',
};
let databaseGrid;
// SUP-08: each editable column saves through the API used by the business screen.
const databaseEdits = {
  products: {
    editors: { code: 'input', category: 'input', category_zh: 'input' },
    save: (row) => api('/products/' + row.id, { method: 'PATCH', data: { code: row.code, category: row.category, categoryZh: row.category_zh } }),
  },
  warehouses: {
    editors: { street1: 'input', street2: 'input', city: 'input', region: 'input', postal_code: 'input' },
    save: (row) => api('/warehouses/' + row.id, {
      method: 'PATCH', data: { street1: row.street1, street2: row.street2, city: row.city, region: row.region, postalCode: row.postal_code },
    }),
  },
  users: {
    editors: { alias: 'input', active: 'tickCross' },
    allows: (row, field) => field === 'alias' || row.role !== 'superAdmin',
    save: (row, field) => api('/people/' + row.id, { method: 'PATCH', data: field === 'alias' ? { alias: row.alias } : { active: row.active === 1 } }),
  },
  stock_lines: {
    editors: { notes: 'textarea', settled: 'tickCross', multiple_returns: 'tickCross' },
    save: (row, field) => api('/stock-lines/' + row.id, {
      method: 'PATCH', data: field === 'notes' ? { notes: row.notes } : { [field === 'settled' ? 'settled' : 'multipleReturns']: row[field] === 1 },
    }),
  },
  order_field_values: {
    editors: { value: 'input' },
    save: (row) => api(`/records/${row.record_id}/fields`, { method: 'PUT', data: { fieldId: row.field_id, value: row.value } }),
  },
};
const databaseEditorParams = {
  input: {}, textarea: { enterSubmit: true, shiftEnterNewLine: true }, tickCross: { trueValue: 1, falseValue: 0 },
};
function databaseColumn(table, name) {
  const edit = databaseEdits[table];
  const editor = edit?.editors[name];
  // A row's own id is hidden by default; every cell shows the stored value (SUP-07).
  const base = { title: name, field: name, ...(name === 'id' ? { visible: false } : {}) };
  if (!editor) return base;
  return {
    ...base, editor, cssClass: 'db-editable', editorParams: databaseEditorParams[editor],
    editable: (cell) => edit.allows?.(cell.getRow().getData(), name) ?? true,
  };
}
function databaseCell(cell) {
  const value = cell.getValue();
  const element = document.createElement('span');
  element.textContent = value === null ? 'NULL' : value === '' ? '""' : String(value);
  if (value === null || value === '') element.className = 'db-null';
  return element;
}
// The page area's scrollbars stay hidden until the pointer nears the right edge (vertical) or the bottom
// edge (horizontal); a scrollbar being dragged stays visible until the button is released.
const scrollbarReach = 14;
function revealScrollbars(scroller) {
  if (!scroller) return;
  let dragging = false;
  scroller.addEventListener('mousemove', (event) => {
    if (dragging) return;
    const box = scroller.getBoundingClientRect();
    scroller.classList.toggle('db-show-y', box.right - event.clientX <= scrollbarReach);
    scroller.classList.toggle('db-show-x', box.bottom - event.clientY <= scrollbarReach);
  });
  scroller.addEventListener('mousedown', () => {
    if (!scroller.matches('.db-show-x, .db-show-y')) return;
    dragging = true;
    window.addEventListener('mouseup', () => { dragging = false; }, { once: true });
  });
  scroller.addEventListener('mouseleave', () => {
    if (!dragging) scroller.classList.remove('db-show-x', 'db-show-y');
  });
}
function databaseValue(value) {
  if (value === null) return 'NULL';
  const text = String(value);
  if (!/^\s*[[{]/.test(text)) return text;
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}
export async function database(_actor, raw = '') {
  const query = new URLSearchParams(raw);
  const data = await api('/database?' + query);
  const choices = data.tables.map(name => [name, databaseTableNames[name] ? T(`${databaseTableNames[name]}（${name}）`, name) : name]);
  const select = choose(T('选择数据表', 'Select table'), 'databaseTable', choices, data.table);
  const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const link = (number, text) => `<a class="btn sm" href="#database/table=${encodeURIComponent(data.table)}&amp;page=${number}">${esc(text)}</a>`;
  const pager = `<div class="toolbar"><span class="c3 t-sm">${T(`共 ${data.total} 行 · 第 ${data.page} / ${pages} 页`, `${data.total} rows · Page ${data.page} of ${pages}`)}</span>
    ${data.page > 1 ? link(data.page - 1, T('上一页', 'Previous')) : ''}${data.page < pages ? link(data.page + 1, T('下一页', 'Next')) : ''}
    <details class="db-cols"><summary class="btn sm">${ic('layers', 14)}${T('显示列', 'Columns')}</summary><div class="db-cols-menu" data-db-cols></div></details></div>`;
  const detail = `<section class="card db-detail" data-db-detail hidden>
    <div class="card-h"><span class="mono c3" data-db-detail-label></span>
      <button class="icon-btn" type="button" data-db-detail-close aria-label="${T('关闭', 'Close')}">${ic('x', 16)}</button></div>
    <pre class="db-detail-value" data-db-detail-value></pre></section>`;
  const failure = '<div class="form-error" role="alert" data-db-error hidden></div>';
  const offset = (data.page - 1) * data.pageSize;
  const mount = async (root) => {
    const element = root.querySelector('[data-db-grid]');
    const { TabulatorFull } = await import('/vendor/tabulator/js/tabulator_esm.min.mjs');
    if (!element.isConnected) return;
    databaseGrid?.destroy();
    databaseGrid = new TabulatorFull(element, {
      data: data.rows,
      columns: data.columns.map((name) => databaseColumn(data.table, name)),
      columnDefaults: { formatter: databaseCell, headerSort: false, maxInitialWidth: 320, minWidth: 48 },
      editTriggerEvent: 'dblclick',
      rowHeader: {
        title: '#', headerSort: false, resizable: false, frozen: true, hozAlign: 'right', cssClass: 'db-rownum',
        formatter: (cell) => {
          const number = document.createElement('span');
          cell.getRow().watchPosition((position) => { number.textContent = String(offset + position); });
          return number;
        },
      },
      layout: 'fitDataFill',
      renderVertical: 'basic',
      nestedFieldSeparator: false,
      resizableRows: true,
      placeholder: T('此表暂无记录。', 'This table is empty.'),
      persistence: { columns: ['width', 'visible'] },
      persistenceID: 'database-' + data.table,
    });
    const panel = root.querySelector('[data-db-detail]');
    const error = root.querySelector('[data-db-error]');
    let active;
    databaseGrid.on('tableBuilt', () => {
      revealScrollbars(root.querySelector('.dbody'));
      root.querySelector('[data-db-cols]').replaceChildren(...databaseGrid.getColumns().filter((column) => column.getField() !== undefined).map((column) => {
        const option = document.createElement('label');
        const box = document.createElement('input');
        option.className = 'checkline';
        box.type = 'checkbox';
        box.checked = column.isVisible();
        box.addEventListener('change', () => (box.checked ? column.show() : column.hide()));
        option.append(box, column.getField());
        return option;
      }));
    });
    databaseGrid.on('rowResized', (row) => row.getElement().classList.add('db-row-tall'));
    databaseGrid.on('cellEdited', async (cell) => {
      const grid = databaseGrid;
      error.hidden = true;
      try {
        await databaseEdits[data.table].save(cell.getRow().getData(), cell.getField());
        const fresh = await api('/database?' + new URLSearchParams({ table: data.table, page: String(data.page) }));
        if (grid !== databaseGrid) return;
        const scroller = root.querySelector('.dbody');
        const { scrollLeft = 0, scrollTop = 0 } = scroller ?? {};
        await grid.replaceData(fresh.rows);
        scroller?.scrollTo(scrollLeft, scrollTop);
      } catch (problem) {
        if (grid !== databaseGrid) return;
        cell.restoreOldValue();
        error.textContent = `${cell.getField()}: ${problem.message}`;
        error.hidden = false;
      }
    });
    databaseGrid.on('cellClick', (event, cell) => {
      const field = cell.getField();
      if (field === undefined) return;
      active?.classList.remove('db-cell-active');
      active = cell.getElement();
      active.classList.add('db-cell-active');
      panel.querySelector('[data-db-detail-label]').textContent = `${field} · #${offset + cell.getRow().getPosition()}`;
      panel.querySelector('[data-db-detail-value]').textContent = databaseValue(cell.getValue());
      panel.hidden = false;
      // Scrolling between the two clicks of a double-click would move an editable cell away from the pointer.
      if (!active.classList.contains('tabulator-editable')) panel.scrollIntoView({ block: 'nearest' });
    });
    panel.querySelector('[data-db-detail-close]').addEventListener('click', () => {
      panel.hidden = true;
      active?.classList.remove('db-cell-active');
    });
  };
  return page(pageName('database'), stack(`<div class="db-controls">${select}${pager}</div>${failure}<div class="db-grid" data-db-grid></div>${detail}`), { mount });
}
