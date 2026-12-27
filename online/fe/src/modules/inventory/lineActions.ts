import { T } from '../../i18n/preferences'
import { esc } from '../../shared/fields.js'

const maxNotes = 4000
const tooLong = () => T('合并后的备注不能超过 4000 个字符。', 'The combined notes cannot exceed 4,000 characters.')

export function lineButton(caption = T('报废', 'Dispose')) {
  return `<button type="button" class="btn danger" data-line-action="dispose" data-caption="${esc(caption)}" aria-haspopup="dialog">${esc(caption)}</button>`
}

export function supplementText(quantity: number, matched: number) {
  return T(`保存后将生成补充单（${quantity} 件）。同仓同型号可用库存立即冲抵 ${matched} 件，剩余待补 ${quantity - matched} 件。后续收货转为可用时自动冲抵。`,
    `Saving creates a supplementary sheet for ${quantity} units. Available stock of the same product in this warehouse covers ${matched} now. The remaining ${quantity - matched} will be covered as receipts become available.`)
}

// Keep the reason separate until Save so Undo preserves the editable notes.
function combine(scope: HTMLElement, notes: string, extra = '') {
  const reasons = Array.from(scope.querySelectorAll<HTMLButtonElement>('[data-line-action][data-reason]'), b => b.dataset.reason)
  return [notes.trim(), ...reasons, extra].filter(Boolean).join(' · ')
}

export function readLineChanges(scope: HTMLElement, original: string) {
  const notes = combine(scope, original)
  if (notes.length > maxNotes) throw new Error(tooLong())
  return { notes, disposed: !!scope.querySelector('[data-line-action="dispose"][data-reason]') }
}

export function undoAction(button: HTMLButtonElement) {
  const scope = button.closest<HTMLElement>('[data-unit], [data-mode-panel]')!
  scope.querySelector(`[data-note-for="${button.dataset.lineAction}"]`)?.remove()
  delete button.dataset.reason
  button.textContent = button.dataset.caption!
  button.setAttribute('aria-haspopup', 'dialog')
}

export function toggleLineAction(button: HTMLButtonElement, code: string, quantity: number) {
  if (button.dataset.reason) return undoAction(button)
  const scope = button.closest<HTMLElement>('[data-unit], [data-mode-panel]')!
  const panel = button.closest<HTMLElement>('[data-mode-panel]')!
  const batch = button.form!.querySelector<HTMLElement>('[data-mode-panel=batch]')!.dataset
  const unit = scope.dataset.unit
  const count = unit ? panel.querySelectorAll('[data-line-action][data-reason]').length + 1 : quantity
  const question = unit ? T(`确认报废 ${code} 的第 ${unit} 件？`, `Dispose of unit ${unit} of ${code}?`)
    : T(`确认整批报废 ${code}（${quantity} 件）？`, `Dispose of ${quantity} units of ${code}?`)
  const help = batch.settled === 'true' ? supplementText(count, Math.min(count, Number(batch.offset)))
    : T('保存后，报废的商品将从在库数量中扣除。可在「已报废」中恢复为可用。',
      'Once saved, disposed units leave stock. You can restore them under Disposed.')
  const note = T('报废备注', 'Disposal note')
  const notes = scope.querySelector<HTMLInputElement | HTMLTextAreaElement>('[data-field=notes], [name=notes]')!
  const dialog = document.createElement('dialog')
  dialog.className = 'modal line-confirm'
  dialog.setAttribute('aria-labelledby', 'line-action-title')
  dialog.setAttribute('aria-describedby', 'line-action-help')
  dialog.innerHTML = `<form class="form" method="dialog">
    <h2 id="line-action-title">${esc(question)}</h2>
    <p class="t-sm c2" id="line-action-help">${help}</p>
    <label class="field"><span class="lbl">${note}${T('（必填）', ' (required)')}</span>
      <input class="input" name="reason" required autofocus autocomplete="off" maxlength="${maxNotes}"></label>
    <div class="form-error" role="alert" hidden>${tooLong()}</div>
    <div class="form-foot"><button type="button" class="btn">${T('取消', 'Cancel')}</button>
      <button type="submit" class="btn danger" value="confirm" disabled>${T('确认报废', 'Confirm disposal')}</button></div>
  </form>`

  const input = dialog.querySelector('input')!
  const confirm = dialog.querySelector<HTMLButtonElement>('button[type=submit]')!
  const error = dialog.querySelector<HTMLElement>('.form-error')!
  input.addEventListener('input', () => {
    const reason = input.value.trim()
    const overflow = combine(scope, notes.value, reason).length > maxNotes
    error.hidden = !overflow
    confirm.disabled = !reason || overflow
  })
  dialog.querySelector('button[type=button]')!.addEventListener('click', () => dialog.close())
  dialog.addEventListener('close', () => {
    dialog.remove()
    if (dialog.returnValue !== 'confirm' || confirm.disabled || !button.closest('dialog[open]')) return
    button.dataset.reason = input.value.trim()
    const summary = document.createElement('p')
    summary.dataset.noteFor = 'dispose'
    summary.className = 'line-action-note t-xs'
    summary.setAttribute('role', 'status')
    summary.textContent = `${note} · ${button.dataset.reason}`
    scope.append(summary)
    button.textContent = T('撤销报废', 'Undo disposal')
    button.removeAttribute('aria-haspopup')
  })
  // A sibling of the edit form keeps Enter and Escape local to the confirmation.
  button.closest('dialog')!.append(dialog)
  dialog.showModal()
}
