import { useEffect, useRef } from 'react'
import { T } from '../../i18n/preferences'
import { esc, form } from '../../shared/fields.js'
import { Markup } from '../../shared/Markup'
import type { Warehouse } from '../../data/types'
import type { Summary } from './comparison'
import type { Account } from '../transactions/money'
import { Pricing, charges, type PriceDraft } from './Pricing'
import { Difference } from './Bars'
import { quantities, type RecordedCounts, type Selection } from './quantities'

export type Sheet = {
  id: string
  notes: string
  createdAt: number
  reversedAt: number | null
  revision: number
  completedAt: number | null
  editRequestedAt: number | null
  pricingMode: PriceDraft['mode']
  amountCents: number | null
  items: (RecordedCounts & { productId: string; code: string; quantity: number; unitCents: number | null })[]
}

type PreviewProps = {
  warehouse: Warehouse
  summary: Summary
  selection: Selection
  editing?: Sheet
  account?: Account
  admin: boolean
  price: PriceDraft
  change: (value: PriceDraft) => void
  notes: string
  changeNotes: (notes: string) => void
  close: () => void
}

export function Preview({ warehouse, summary, selection, close, editing, notes, changeNotes, account, admin, price, change }: PreviewProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  const { selected, totals } = summary
  const { items: priced, amount, valid, pricing } = charges(price, selected, account)
  const items = priced.map((item, index) => {
    const { availableRemaining, shippedRemaining } = selected[index]
    return { ...item, ...quantities(selection[item.productId]), availableRemaining, shippedRemaining }
  })
  const fields = `<input type="hidden" name="items" value="${esc(JSON.stringify(items))}">
    <label class="field"><span class="lbl">${T('备注（选填）', 'Notes (optional)')}</span>
      <textarea class="input" name="notes" maxlength="1000">${esc(notes)}</textarea></label>
    <div class="form-foot">
      <button class="btn" type="button" data-action="close-dialog">${T('返回修改', 'Back')}</button>
      <button class="btn primary" type="submit" ${valid ? '' : 'disabled'}>${editing ? T('保存修改', 'Save changes') : T('保存草稿', 'Save draft')}</button>
    </div>`
  return <dialog ref={dialog} className="modal wide" aria-labelledby="sheet-title" onClose={close}
    onInput={event => {
      if (event.target instanceof HTMLTextAreaElement) changeNotes(event.target.value)
    }}>
    <h2 id="sheet-title">{T('核对结算单', 'Review settlement')} · {warehouse.name}</h2>
    <div className="fin-table">
      <div className="fin-preview fin-columns">
        <span>{T('型号', 'Product')}</span><span>{T('可用', 'Available')}</span>
        <span>{T('已送仓', 'Shipped')}</span><span>{T('本次', 'Total')}</span>
        <span>{T('累计 / 参考', 'Total / Ref.')}</span><span>{T('差额', 'Gap')}</span>
      </div>
      {selected.map((row, index) => <div key={row.productId} className="fin-preview">
        <span>{row.code}</span><span>{items[index].availableQuantity}</span>
        <span>{items[index].shippedQuantity}</span><b>{row.trial}</b>
        <span><span className="fin-mobile">{T('累计 / 参考', 'Total / Ref.')} </span>{row.settled + row.trial} / {row.reference}</span>
        <Difference {...row} />
      </div>)}
    </div>
    {account && <Pricing {...{ account, admin, selected, price, amount, valid, change }} />}
    <p className="t-sm">{T(`共 ${selected.length} 款，${totals.trial} 件。保存为草稿，管理员完成后才会标记库存。`,
      `${selected.length} product${selected.length === 1 ? '' : 's'} · ${totals.trial} unit${totals.trial === 1 ? '' : 's'}. Marks apply only after admin completion.`)}</p>
    <Markup html={form('settlement', fields, `data-pricing="${esc(JSON.stringify(pricing))}" data-id="${esc(warehouse.id)}" data-sheet="${esc(editing?.id)}" data-revision="${esc(editing?.revision)}"`)} />
  </dialog>
}
