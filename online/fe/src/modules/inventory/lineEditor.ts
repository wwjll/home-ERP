import type { StockLine } from '../../data/types'
import { T } from '../../i18n/preferences'
import { checkbox, esc, label, notes } from '../../shared/fields.js'
import { lineButton, toggleLineAction, undoAction } from './lineActions'

export function lineFields(row: StockLine) {
  const count = T(`数量 ${row.quantity}`, `Quantity ${row.quantity}`)
  const settlement = row.settled ? T('已结算', 'Settled') : T('未结算', 'Unsettled')
  const head = `<p class="c3 t-sm">${esc([row.code, label(row.status), count, settlement].join(' · '))}</p>`
  const canSplit = ['pending', 'available', 'disposed'].includes(row.status)
  const disposed = row.status === 'disposed'
  const action = !canSplit ? '' : disposed
    ? checkbox('restore', T(`整批恢复为可用（${row.quantity} 件）`, `Restore all to available (${row.quantity})`))
    : lineButton(T(`整批报废（${row.quantity} 件）`, `Dispose all (${row.quantity})`))
  const batch = `<div class="stack" data-mode-panel="batch" data-code="${esc(row.code)}" data-quantity="${row.quantity}"
    data-settled="${row.settled}" data-offset="${row.offsetAvailable ?? 0}" data-remaining="${row.supplementRemaining ?? ''}">
    ${action ? `<div class="checks">${action}</div>` : ''}${notes(row.notes)}</div>`
  if (!canSplit) return head + batch

  const hint = disposed
    ? T('勾选要恢复的商品，保存前会显示结算明细。', 'Select units to restore. Review their settlement before saving.')
    : T('保存时，备注或状态不同的商品会拆成新的库存明细。已报废商品不计入在库。',
      'Units with different notes or status split into separate stock lines. Disposed units leave stock when you save.')
  return head + `<input type="hidden" name="mode" value="batch">
    <div class="seg line-mode"><button type="button" class="on" data-mode="batch">${T('整批', 'Batch')}</button>
      <button type="button" data-mode="units">${T('逐件', 'Unit by unit')}</button></div>
    ${batch}
    <div data-mode-panel="units" hidden><div class="unit-list" data-units data-disposed="${disposed ? 1 : ''}" data-notes="${esc(row.notes)}"></div>
      <p class="c3 t-xs">${hint}</p></div>`
}

function unitRows(quantity: number, { disposed, notes }: DOMStringMap) {
  const action = disposed
    ? `<label class="checkline"><input type="checkbox" data-restore> ${T('恢复', 'Restore')}</label>`
    : lineButton()
  // A single-line input strips newlines even when the user leaves the notes untouched.
  const value = esc(notes)
  const multiline = notes?.includes('\n')
  return Array.from({ length: quantity }, (_, i) => {
    const unit = i + 1
    const attrs = `class="input" data-field="notes" maxlength="4000" aria-label="${T(`第 ${unit} 件备注`, `Notes for unit ${unit}`)}"`
    const field = multiline ? `<textarea ${attrs} rows="2">${value}</textarea>` : `<input ${attrs} value="${value}">`
    return `<div class="unit-row" data-unit="${unit}" role="group" aria-label="${T(`第 ${unit} 件`, `Unit ${unit}`)}">
      <span class="unit-no">${unit}</span>${field}${action}</div>`
  }).join('')
}

export function mountLineEditors(root: HTMLElement) {
  for (const form of root.querySelectorAll<HTMLFormElement>('form[data-form=edit-stock-line]')) {
    const batch = form.querySelector<HTMLElement>('[data-mode-panel=batch]')!
    const list = form.querySelector<HTMLElement>('[data-units]')
    const { code, quantity } = batch.dataset
    const tabs = form.querySelectorAll<HTMLButtonElement>('.line-mode button')
    function switchMode(mode: string) {
      if (!list) return
      form.querySelector<HTMLInputElement>('[name=mode]')!.value = mode
      for (const tab of tabs) tab.classList.toggle('on', tab.dataset.mode === mode)
      for (const panel of form.querySelectorAll<HTMLElement>('[data-mode-panel]')) panel.hidden = panel.dataset.modePanel !== mode
      if (mode === 'units' && !list.children.length) list.innerHTML = unitRows(Number(quantity), list.dataset)
    }
    form.addEventListener('click', event => {
      const button = (event.target as Element).closest('button')
      if (!button) return
      if (button.dataset.mode) switchMode(button.dataset.mode)
      if (button.dataset.lineAction) toggleLineAction(button, code!, Number(quantity))
    })
    form.closest('dialog')!.addEventListener('close', () => {
      form.reset()
      list?.replaceChildren()
      for (const button of batch.querySelectorAll<HTMLButtonElement>('[data-line-action][data-reason]')) undoAction(button)
      switchMode('batch')
      form.querySelector<HTMLElement>('.form-error')!.hidden = true
    })
  }
}
