import { drawBoxArt, updateShipmentSelection } from './boxEvents.js';
import { updateReceiptSummary, filterTaskStock, placeTip } from './fields.js';

export function bindEvents(ctx, click, calendar, inlineActions, signal) {
  const { root, toggleMenu } = ctx;
  const { openRangePicker, closeRangePicker, typeDay } = calendar;
  const { saveCell, saveStorage, uploadBoxLabel } = inlineActions;
  const listen = (node, type, callback) => node.addEventListener(type, callback, { signal });
  listen(root, 'click', click);
  listen(root, 'input', (event) => {
    const boxCard = event.target.closest?.('[data-bx].open');
    if (boxCard?.querySelector('.bx-more form')) drawBoxArt(boxCard);
    const receipt = event.target.closest?.('[data-form=receipt]');
    if (receipt) updateReceiptSummary(receipt);
  });
  listen(root, 'change', (event) => {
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
      if (ctx.picker) typeDay(field);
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
  listen(root, 'mouseover', placeTip);
  listen(root, 'focusin', placeTip);
  listen(root, 'click', (event) => { if (event.target.closest?.('.tip')) event.preventDefault(); });
  listen(document, 'keydown', (event) => {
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
}
