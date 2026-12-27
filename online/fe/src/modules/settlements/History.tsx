import { T } from '../../i18n/preferences'
import { time } from '../../shared/fields.js'
import { money } from '../transactions/money'
import { sheetActions, type Action } from './actions'
import type { ProductTotals } from './comparison'
import type { Sheet } from './Sheet'
import { exceedsCapacity } from './quantities'
import { StatusCounts } from './StatusCounts'

type Props = { warehouse: string; currency?: string | null; sheets: Sheet[]; rows: ProductTotals[]; isAdmin: boolean; editing: boolean; onEdit: (sheet: Sheet) => void }

export function History({ warehouse, currency, sheets, rows, isAdmin, editing, onEdit }: Props) {
  const capacity = new Map(rows.map(row => [row.productId, row]))
  const pending = sheets.filter(sheet => sheet.editRequestedAt !== null).length
  return <section className="fin-history">
    <div className="toolbar fin-record-heading">
      <h2 className="t-h2 grow">{T('结算单', 'Settlement sheets')} ({sheets.length})
        {pending > 0 && T(` · ${pending} 个编辑申请`, ` · ${pending} edit request${pending > 1 ? 's' : ''}`)}
      </h2>
      <span className="c3 t-xs">{T('仓库', 'Warehouse')} · {warehouse}</span>
    </div>
    {!sheets.length && <p className="fin-record">{T('暂无结算单。', 'No settlement sheets yet.')}</p>}
    {sheets.map(sheet => {
      const total = sheet.items.reduce((n, item) => n + item.quantity, 0)
      const amount = sheet.amountCents ? currency + ' ' + money(sheet.amountCents) : undefined
      const completed = sheet.completedAt !== null
      const requested = sheet.editRequestedAt !== null
      const reversed = sheet.reversedAt !== null
      const blocked = sheet.items.some(item => exceedsCapacity(item, capacity.get(item.productId)))
      const editable = !reversed && !completed
      function action(op: Action, label = sheetActions()[op][0]) {
        return <button className="btn sm" type="button" data-action="settlement-action" data-op={op}
          data-legacy={sheet.items.some(item => item.availableQuantity == null) || undefined}
          data-amount={op === 'complete' || (completed && (op === 'reverse' || op === 'reopen')) ? amount : undefined}
          data-revision={sheet.revision} data-id={sheet.id} data-total={total} data-date={time(sheet.createdAt)}
          disabled={editing || (op === 'complete' && blocked)}>{label}</button>
      }
      return <article className="fin-record" key={sheet.id}>
        <div className="toolbar fin-sheet-meta">
          <span className="grow">{time(sheet.createdAt)} · {T(`${total} 件`, `${total} units`)} · {amount ?? T('仅数量', 'Quantity only')}</span>
          {reversed ? <span className="fin-note">{T('已撤销', 'Reversed')} · {time(sheet.reversedAt)}</span> : <>
            {editable && <span className="fin-note">{T('草稿', 'Draft')}</span>}
            {completed && <span className="fin-note">{T('已完成', 'Completed')} · {time(sheet.completedAt)}</span>}
            {requested && <span className="bold">{T('已申请重新编辑', 'Edit requested')}</span>}
            <div className="toolbar fin-sheet-actions">
              {editable && <button className="btn sm" disabled={editing} type="button" onClick={() => onEdit(sheet)}>{T('编辑', 'Edit')}</button>}
              {isAdmin && !completed && action('complete')}
              {isAdmin && completed && action('reopen', requested ? T('同意编辑', 'Allow editing') : undefined)}
              {isAdmin && requested && action('decline')}
              {!isAdmin && completed && !requested && action('request-edit')}
              {(editable || isAdmin) && action('reverse')}
            </div>
          </>}
        </div>
        <p className="fin-record-items">{sheet.items.map(item => <span key={item.productId}>
          {item.code} × {item.quantity}{item.unitCents ? ' @ ' + money(item.unitCents) : ''}<StatusCounts {...item} />
        </span>)}</p>
        {blocked && !reversed && !completed && <p className="fin-warning">{T('未结算数量不足，请核对可用和已送仓数量后再完成。', 'Insufficient unsettled stock. Check available and shipped quantities before completion.')}</p>}
        {sheet.notes && <p className="fin-note">{sheet.notes}</p>}
      </article>
    })}
  </section>
}
