import { locale, T } from '../i18n/preferences';
import { isoDate } from '../shared/fields.js';
import { ic } from '../shared/icons.js';

export function createCalendar(ctx) {
  const { root } = ctx;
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
    ctx.picker = { select, previous, from, to, editing: 'from', view: 'days', month: monthOf(from ? dayOf(from) : new Date()) };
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
    if (!pop || !ctx.picker) return;
    const box = pop.parentElement.getBoundingClientRect();
    const field = ctx.picker.select.getBoundingClientRect();
    const beside = field.right + 12 + pop.offsetWidth <= document.documentElement.clientWidth - 12;
    pop.style.left = beside ? field.right + 12 - box.left + 'px' : 'auto';
    pop.style.right = beside ? 'auto' : box.right - field.right + 'px';
    pop.style.top = (beside ? field.top : field.bottom + 6) - box.top + 'px';
  }
  function drawRangePicker() {
    const pop = root.querySelector('.range-pop');
    if (!pop || !ctx.picker) return;
    const { from, to, editing, month, view } = ctx.picker;
    for (const input of pop.querySelectorAll('[data-rp]')) {
      input.classList.toggle('on', input.dataset.rp === editing);
      if (document.activeElement !== input) input.value = ctx.picker[input.dataset.rp];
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
    const title = view === 'years' ? `<b class="rp-span">${ctx.picker.yearsStart} – ${ctx.picker.yearsStart + 11}</b>`
      : T(pick('years', yearName(year)) + pick('months', monthName(month.getMonth())), pick('months', monthName(month.getMonth())) + pick('years', yearName(year)));
    const head = `<div class="rp-head"><span class="grow rp-title">${title}</span>
      <button class="btn sm rp-today" type="button" data-action="rp-today">${T('今天', 'Today')}</button>${arrows}</div>`;
    const cell = (classes, action, value, text) => `<button class="${classes.filter(Boolean).join(' ')}" type="button" data-action="${action}" data-value="${value}">${text}</button>`;
    if (view === 'years') {
      const years = Array.from({ length: 12 }, (_, index) => ctx.picker.yearsStart + index).map((value) => cell(['rp-cell', value === year && 'on',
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
    ctx.picker[side] = value;
    if (ctx.picker.from && ctx.picker.to && ctx.picker.to < ctx.picker.from) ctx.picker[side === 'from' ? 'to' : 'from'] = value;
  }
  // Choosing a year or month shows it and moves the date in the active box there, keeping the day where the month allows.
  function moveTo(year, month) {
    ctx.picker.month = new Date(year, month, 1);
    const current = ctx.picker[ctx.picker.editing];
    if (!current) return;
    const day = Math.min(dayOf(current).getDate(), new Date(year, month + 1, 0).getDate());
    setDay(ctx.picker.editing, isoDate(new Date(year, month, day).getTime()));
  }
  function pickDay(key) {
    if (ctx.picker.editing === 'from' || !ctx.picker.from || key < ctx.picker.from) {
      ctx.picker.from = key;
      if (ctx.picker.to && ctx.picker.to < key) ctx.picker.to = '';
      ctx.picker.editing = 'to';
    } else {
      ctx.picker.to = key;
    }
    drawRangePicker();
  }
  function typeDay(input) {
    setDay(input.dataset.rp, input.value);
    if (input.value) ctx.picker.month = monthOf(dayOf(input.value));
    drawRangePicker();
  }
  function closeRangePicker(apply) {
    if (!ctx.picker) return;
    const { select, previous, from, to } = ctx.picker;
    ctx.picker = undefined;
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
  return { openRangePicker, closeRangePicker, placeRangePicker, drawRangePicker, moveTo, pickDay, typeDay, dayOf, monthOf };
}
