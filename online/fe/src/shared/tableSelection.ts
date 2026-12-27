import { T } from '../i18n/preferences'
import { esc } from './fields.js'
import { ic } from './icons.js'

type SelectionKind = 'audit' | 'backup' | 'document'

function selectLabel(kind: SelectionKind) {
  if (kind === 'audit') return T('选择日志', 'Select log entries')
  if (kind === 'document') return T('选择单据', 'Select documents')
  return T('选择备份', 'Select backups')
}

export function selectionToolbar(kind: SelectionKind) {
  const label = selectLabel(kind)
  const download = kind === 'audit'
    ? `<button type="button" class="btn sm" data-action="download-audit" disabled>${ic('file', 14)}${T('下载所选', 'Download selected')}</button>`
    : ''
  return `<div class="bx-bar">
    <button type="button" class="icon-btn bx-pencil" data-${kind}-toggle aria-label="${label}" title="${label}" aria-expanded="false">${ic('pencil', 15)}</button>
    <label class="box-pick t-sm" data-${kind}-select hidden><input type="checkbox" data-${kind}-all>${T('全选', 'Select all')}</label>
    <span class="t-sm c3" data-${kind}-count aria-live="polite"></span>
    <span class="grow"></span>
    <div class="checks" data-${kind}-select hidden>
      ${download}
      <button type="button" class="btn sm danger" data-action="delete-${kind}" disabled>${ic('trash', 14)}${T('删除所选', 'Delete selected')}</button>
    </div>
  </div>`
}

export function rowPicker(kind: SelectionKind, value: string, label: string) {
  return `<label class="box-pick" data-${kind}-select hidden><input type="checkbox" data-${kind}-pick
    value="${esc(value)}" aria-label="${esc(label)}"></label>`
}

export function mountSelection(root: HTMLElement, kind: SelectionKind) {
  const panel = root.querySelector<HTMLElement>(`[data-${kind}]`)!
  const toggle = panel.querySelector<HTMLButtonElement>(`[data-${kind}-toggle]`)!
  const all = panel.querySelector<HTMLInputElement>(`[data-${kind}-all]`)!
  const picks = [...panel.querySelectorAll<HTMLInputElement>(`[data-${kind}-pick]`)]
  const count = panel.querySelector<HTMLElement>(`[data-${kind}-count]`)!
  const buttons = panel.querySelectorAll<HTMLButtonElement>(`[data-${kind}-select] button`)
  function update() {
    const n = picks.filter(pick => pick.checked).length
    all.checked = n === picks.length
    all.indeterminate = n > 0 && !all.checked
    count.textContent = T(`已选 ${n} ${kind === 'audit' ? '条' : '份'}`, `${n} selected`)
    buttons.forEach(button => { button.disabled = n === 0 })
  }
  function setMode(editing: boolean) {
    toggle.title = editing ? T('退出选择', 'Exit selection') : selectLabel(kind)
    toggle.setAttribute('aria-expanded', String(editing))
    toggle.setAttribute('aria-label', toggle.title)
    toggle.innerHTML = ic(editing ? 'x' : 'pencil', 15)
    panel.querySelectorAll<HTMLElement>(`[data-${kind}-select]`).forEach(el => { el.hidden = !editing })
    picks.forEach(pick => { pick.checked = false })
    update()
    if (!editing) count.textContent = ''
  }
  toggle.addEventListener('click', () => setMode(toggle.getAttribute('aria-expanded') !== 'true'))
  panel.addEventListener('change', event => {
    if (event.target === all) picks.forEach(pick => { pick.checked = all.checked })
    update()
  })
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setMode(false)
      toggle.focus()
    }
  })
}
