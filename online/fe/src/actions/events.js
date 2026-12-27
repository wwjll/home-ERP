import { drawBoxArt, updateShipmentSelection } from './boxEvents.js';
import { updateReceiptSummary, placeTip } from './fields.js';
import { T } from '../i18n/preferences';

export function confirmFinanceChange(page, { keepTrial = false, keepPayment = false } = {}) {
  const controls = page.querySelectorAll('.cash-page form :is(input, textarea, select)');
  const dirty = [...controls].some(input => input instanceof HTMLSelectElement
    ? !input.selectedOptions[0]?.defaultSelected : input.value !== input.defaultValue);
  if ((keepTrial || !page.dataset.trial) && (keepPayment || !dirty)) return true;
  return confirm(T('放弃尚未保存的输入并继续吗？', 'Discard unsaved changes and continue?'));
}

export function bindEvents(ctx, click, calendar, inlineActions, signal) {
  const { root, toggleMenu } = ctx;
  const { openRangePicker, closeRangePicker, typeDay } = calendar;
  const { saveCell, saveStorage, uploadBoxLabel } = inlineActions;
  const listen = (node, type, callback) => node.addEventListener(type, callback, { signal });
  listen(root, 'click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
        !ctx.approveNavigation(link.hash)) {
      event.preventDefault();
      ctx.toggleDrawer(false);
      return;
    }
    const action = event.target.closest('[data-action=settlement-action], [data-action=confirm-payment]');
    if (action && !confirmFinanceChange(action.closest('.finance'))) return;
    return click(event);
  });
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
      const hash = '#' + pageFilters.dataset.pageFilters + (values.length ? '/' + new URLSearchParams(values) : '');
      if (pageFilters.dataset.pageFilters === 'settlements' && !ctx.approveNavigation(hash)) {
        field.selectedIndex = Math.max(0, [...field.options].findIndex(option => option.defaultSelected));
        return;
      }
      location.hash = hash;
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
  listen(root, 'mouseover', placeTip);
  listen(root, 'focusin', placeTip);
  listen(root, 'click', (event) => { if (event.target.closest?.('.tip')) event.preventDefault(); });
  listen(document, 'keydown', (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    const input = event.target;
    const editingCell = input instanceof HTMLInputElement && input.classList.contains('cell-input');
    if (event.key === 'Enter' && editingCell) input.blur();
    if (event.key !== 'Escape' || event.repeat || document.querySelector('dialog[open]')) return;

    // Give the active control the first Escape before leaving the partner account.
    const settlementToggle = root.querySelector('[data-settlement-toggle][aria-expanded=true]');
    const payment = root.querySelector('[data-form=payment]')?.closest('details');
    if (editingCell) {
      input.value = input.defaultValue;
      input.blur();
    } else if (ctx.picker) {
      closeRangePicker(false);
    } else if (root.querySelector('.me-menu:not([hidden])')) {
      toggleMenu(false);
    } else if (root.querySelector('.desk.side-open')) {
      ctx.toggleDrawer(false);
    } else if (payment?.open && !payment.closest('details:not([open])')) {
      payment.open = false;
      payment.querySelector('summary')?.focus();
    } else if (settlementToggle) {
      settlementToggle.click();
    } else if (ctx.actor?.operator && !ctx.busy) {
      root.querySelector('[data-action="act-stop"]')?.click();
    }
  });
}
