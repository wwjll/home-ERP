import type { RecordRow, ShipmentBatch } from '../../data/types'
import { T } from '../../i18n/preferences'
import { esc } from '../../shared/fields.js'
import { ic } from '../../shared/icons.js'

type HistoryEntry = { row: RecordRow; batch?: ShipmentBatch }
type BatchRow = { href: string; cells: string[] }

// OUT-10: group only the batches left by the list filters. ISO days sort
// directly, without converting to local time or substituting another date.
export function historyRows(entries: HistoryEntry[], renderRow: (entry: HistoryEntry) => BatchRow) {
  const days = new Map<string, HistoryEntry[]>()
  for (const entry of entries) {
    const day = entry.batch?.date ?? ''
    if (!days.has(day)) days.set(day, [])
    days.get(day)!.push(entry)
  }
  return [...days.keys()].sort().reverse().flatMap((day, index) => {
    const shipments = days.get(day)!
    const boxes = shipments.reduce((sum, { batch }) => sum + (batch?.completed ?? 0), 0)
    const count = shipments.length
    const totals = T(`${count} 个批次 · ${boxes} 箱`,
      `${count} ${count === 1 ? 'shipment' : 'shipments'} · ${boxes} ${boxes === 1 ? 'box' : 'boxes'}`)
    const ids = shipments.map((_, i) => `history-${index}-${i}`)
    const date = esc(day || '—')
    const label = day ? T(`送仓日期 ${day}`, `Ship date ${day}`) : T('未填写送仓日期', 'No ship date')
    const groupHeader = `<button type="button" class="ship-day" data-action="toggle-ship-day"
      aria-expanded="true" aria-controls="${ids.join(' ')}" aria-label="${esc(label)} · ${totals}">
      ${ic('chevD', 16)}<span>${date}</span><span class="ship-totals">${totals}</span></button>`
    return [{ groupHeader }, ...shipments.map((entry, i) => ({ ...renderRow(entry), attrs: `id="${ids[i]}"` }))]
  })
}

export function toggleShipDay(button: HTMLButtonElement) {
  const expand = button.getAttribute('aria-expanded') !== 'true'
  button.setAttribute('aria-expanded', String(expand))
  for (const id of button.getAttribute('aria-controls')!.split(' ')) {
    const row = document.getElementById(id)
    if (row) row.hidden = !expand
  }
}
