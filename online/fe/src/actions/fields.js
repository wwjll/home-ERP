import { T } from '../i18n/preferences';
import { esc } from '../shared/fields.js';
import { expandedLines } from '../modules/inventory/view.js';

// INV-09: the arrow or a click on the product row opens and closes its stock lines without reloading the page.
export function toggleLines(row) {
  const productId = row.dataset.expand;
  const open = !expandedLines.has(productId);
  if (open) expandedLines.add(productId);
  else expandedLines.delete(productId);
  row.classList.toggle('open', open);
  row.querySelector('[data-action=toggle-lines]')?.setAttribute('aria-expanded', String(open));
  const lines = row.closest('table').querySelector(`tr[data-lines="${CSS.escape(productId)}"]`);
  if (lines) lines.hidden = !open;
}
export function updateReceiptSummary(form) {
  const rows = [...(form?.querySelectorAll('[data-receipt-item]') ?? [])];
  const total = rows.reduce((sum, row) => sum + Math.max(0, Number(row.querySelector('[name=quantity]')?.value || 0)), 0);
  const summary = form?.querySelector('[data-receipt-total]');
  if (summary) summary.textContent = T(`${rows.length} 种 · 合计 ${total} 件`, `${rows.length} ${rows.length === 1 ? 'product' : 'products'} · ${total} ${total === 1 ? 'unit' : 'units'}`);
}
// TSK-07: the new-task form only offers stock lines of the chosen warehouse; rows from another warehouse are dropped.
export function filterTaskStock(element) {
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

export function placeTip(event) {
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
// INV-10: one row per unit of a stock line, prefilled from the line; built when the unit-by-unit tab first opens.
export function unitRows({ quantity, disposed, notes }) {
  return Array.from({ length: Number(quantity) }, (_, index) => `<div class="unit-row" data-unit><span class="unit-no">${index + 1}</span>
    <label class="checkline unit-dispose"><input type="checkbox" data-field="disposed"${disposed ? ' checked' : ''}> ${T('报废', 'Dispose')}</label>
    <input class="input" data-field="notes" maxlength="4000" value="${esc(notes)}" aria-label="${T(`第 ${index + 1} 件备注`, `Notes for unit ${index + 1}`)}"></div>`).join('');
}
