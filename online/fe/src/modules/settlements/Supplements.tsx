import { supplements } from './sections'
import { T } from '../../i18n/preferences'
import { label, time } from '../../shared/fields.js'

type Movement = {
  id: string
  kind: 'offset' | 'restoreSettled' | 'restoreUnsettled' | 'cancel'
  quantity: number
  createdAt: number
}
export type Supplement = {
  id: string
  code: string
  warehouse?: string
  quantity: number
  remaining: number
  notes: string
  createdAt: number
  events: Movement[]
}

export function Supplements({ entries, isAdmin }: { entries: Supplement[]; isAdmin: boolean }) {
  if (!entries.length) return null
  const open = entries.filter(entry => entry.remaining > 0)
  return <details className="fin-history fin-supplements" open={!!open.length}>
    <summary id={supplements.id}>{supplements.label()} ({entries.length}) · {T(`${open.length} 单待补`, `${open.length} open`)}</summary>
    {entries.map(entry => {
      const offset = entry.events.reduce((n, event) => n + (event.kind === 'offset' ? event.quantity : 0), 0)
      const signed = entry.remaining ? (isAdmin ? '−' : '+') + entry.remaining : '0'
      return <article className="fin-record" key={entry.id}>
        <div className="toolbar">
          <b>{entry.code} × {entry.quantity}</b>
          {entry.warehouse && <span className="fin-note">{entry.warehouse}</span>}
          <span className="grow fin-note">{time(entry.createdAt)}</span>
          <span>{T('已冲抵', 'Offset')} {offset}</span>
          <b className="fin-balance">{T('待补', 'Balance')} {signed}</b>
        </div>
        <p>{entry.notes}</p>
        {entry.events.map(event => <p className="fin-note" key={event.id}>
          {time(event.createdAt)} · {label(event.kind)} × {event.quantity}
        </p>)}
      </article>
    })}
  </details>
}
