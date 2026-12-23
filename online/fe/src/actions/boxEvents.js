import { T } from '../i18n/preferences';
import { ic } from '../shared/icons.js';
import { cartonSvg } from '../modules/outbound/box-cards.js';

export function toggleBoxSelection(button) {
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
export const boxDrafts = new WeakMap();
export function toggleBoxCard(boxCard, open) {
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

export function clickBoxCard(boxCard) {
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
export function drawBoxArt(boxCard) {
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
export function shipmentSelection(group) {
  const checked = [...group.querySelectorAll('[data-shipment-pick]:checked')];
  return { boxIds: checked.map(field => field.value), units: checked.reduce((sum, field) => sum + Number(field.dataset.units), 0) };
}

export function updateShipmentSelection(field) {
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
