import { setBoxView } from '../modules/outbound/box-cards.js';
import { toggleBoxSelection, toggleBoxCard, clickBoxCard, drawBoxArt } from './boxEvents.js';
import { toggleLines, updateReceiptSummary, filterTaskStock, unitRows } from './fields.js';
import { previewLabel } from './dialogs.js';

export function clickHandler(ctx, buttons, calendar) {
  const { root, render, codeWait, updateCodeButton, toggleMenu, signedOut } = ctx;
  const { closeRangePicker, drawRangePicker, moveTo, pickDay, dayOf, monthOf } = calendar;
  async function click(event) {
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
    if (ctx.picker && !event.target.closest('.range-pop, select[name=range]')) closeRangePicker(false);
    const dateInput = event.target.closest('[data-rp]');
    if (dateInput && ctx.picker) {
      ctx.picker.editing = dateInput.dataset.rp;
      if (ctx.picker[ctx.picker.editing]) ctx.picker.month = monthOf(dayOf(ctx.picker[ctx.picker.editing]));
      drawRangePicker();
      return;
    }
    const button = event.target.closest('button[data-action]');
    if (!button || ctx.busy) return;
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
    if (action.startsWith('rp-') && ctx.picker) {
      const step = Number(button.dataset.step);
      const { month } = ctx.picker;
      if (action === 'rp-cancel' || action === 'rp-apply') {
        closeRangePicker(action === 'rp-apply');
        return;
      }
      if (action === 'rp-day') {
        pickDay(button.dataset.value);
        return;
      }
      if (action === 'rp-view') {
        ctx.picker.view = ctx.picker.view === button.dataset.view ? 'days' : button.dataset.view;
        ctx.picker.yearsStart = month.getFullYear() - 8;
      }
      if (action === 'rp-step' && ctx.picker.view === 'days') ctx.picker.month = new Date(month.getFullYear(), month.getMonth() + step, 1);
      if (action === 'rp-step' && ctx.picker.view === 'months') ctx.picker.month = new Date(month.getFullYear() + step, month.getMonth(), 1);
      if (action === 'rp-step' && ctx.picker.view === 'years') ctx.picker.yearsStart += step * 12;
      if (action === 'rp-today') {
        ctx.picker.month = monthOf(new Date());
        ctx.picker.view = 'days';
      }
      if (action === 'rp-year' || action === 'rp-month') {
        moveTo(action === 'rp-year' ? Number(button.dataset.value) : month.getFullYear(), action === 'rp-month' ? Number(button.dataset.value) : month.getMonth());
        ctx.picker.view = 'days';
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
    ctx.busy = true;
    button.disabled = true;
    try {
      const message = await handler(button);
      if (message) ctx.flash = { text: message };
      if (message !== null) await render();
      if (keepMenu) toggleMenu(true);
    } catch (error) {
      if (!signedOut(error)) {
        ctx.flash = { text: error.message, error: true };
        await render();
      }
    } finally {
      button.disabled = action === 'send-code' && codeWait() > 0;
      updateCodeButton();
      ctx.busy = false;
    }
  }
  return click;
}
