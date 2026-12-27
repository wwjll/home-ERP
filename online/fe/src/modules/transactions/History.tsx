import type { Product } from '../../data/types'
import { StatusCounts } from '../settlements/StatusCounts'
import type { RecordedCounts } from '../settlements/quantities'
import { T } from '../../i18n/preferences'
import { categoryName, time } from '../../shared/fields.js'
import { money, type Account } from './money'

export type Payment = {
  id: string; amountCents: number; companyAt: number | null; partnerAt: number | null
  proofName: string | null; notes: string; paymentDate: string
}
export type Entry = {
  sequence: number; paymentId: string | null; sheetId: string | null
  createdAt: number; kind: 'opening' | 'payment' | 'settlement' | 'reversal'
  deltaCents: number; balanceCents: number
  details: {
    notes: string; warehouse?: string; linkedProducts?: Product[]
    openingCents?: number; priorSettledCents?: number
    items?: (RecordedCounts & { code: string; quantity: number; unitCents: number | null })[]
  }
}
type Props = { account: Account; payments: Payment[]; entries: Entry[]; admin: boolean; acting: boolean }

export function OpeningAmounts({ entry, admin, currency }: { entry: Entry; admin: boolean; currency: string | null }) {
  // The ledger mirrors amounts for admins. The opening agreement always uses the partner's sign.
  const net = admin ? -entry.deltaCents : entry.deltaCents
  const amount = entry.details.openingCents ?? net
  const prior = entry.details.priorSettledCents ?? 0
  return <div className="opening-amounts">
    <div className="toolbar"><span className="grow">{T('期初金额（合作伙伴视角）', 'Opening amount (partner view)')}</span>
      <span>{currency} {money(amount)}</span></div>
    <div className="toolbar"><span className="grow">{T('已结算金额', 'Amount already settled')}</span>
      <span>{currency} {money(prior)}</span></div>
    <div className="toolbar opening-net"><span className="grow">{T('实际期初余额', 'Net opening balance')}</span>
      <b>{currency} {money(net)}</b></div>
  </div>
}

export function OpeningLinks({ products = [] }: { products?: Product[] }) {
  if (!products.length) return <p className="c3 t-sm">{T('无关联产品', 'No linked products')}</p>
  return <div className="toolbar">
    <span className="c3 t-sm">{T('关联产品', 'Linked products')} ({products.length})</span>
    {products.map(product => <span key={product.id} className="cash-code">
      {[product.code, categoryName(product)].filter(Boolean).join(' · ')}
    </span>)}
  </div>
}

function Proof({ payment }: { payment: Payment }) {
  if (!payment.proofName) return null
  return <div className="row cash-proof">
    <button className="btn sm" type="button" data-action="preview-proof" data-id={payment.id} title={payment.proofName}>
      {T('预览凭证', 'Preview proof')}
    </button>
    <a href={'/api/transactions/payments/' + payment.id + '/proof'} download>{T('下载', 'Download')} · {payment.proofName}</a>
  </div>
}

function Pending({ payment, account, admin, acting }: Omit<Props, 'payments' | 'entries'> & { payment: Payment }) {
  const amount = account.currency + ' ' + money(payment.amountCents)
  function approval(company: boolean) {
    const at = company ? payment.companyAt : payment.partnerAt
    const role = company ? T('管理员', 'Admin') : T('合作伙伴', 'Partner')
    if (at) return <span className="cash-confirmed">{role} · {T('已确认', 'Confirmed')} {time(at)}</span>
    const canConfirm = !acting && company === admin
    return <button className={canConfirm ? 'btn sm primary' : 'btn sm'} disabled={!canConfirm} type="button"
      data-action="confirm-payment" data-id={payment.id} data-side={company ? 'company' : 'partner'}
      data-date={payment.paymentDate} data-alias={account.alias} data-amount={amount}>
      {canConfirm ? company ? T('管理员确认付款', 'Confirm payment sent') : T('合作伙伴确认收款', 'Confirm receipt') :
        T(`待${role}确认`, `Awaiting ${role.toLowerCase()}`)}
    </button>
  }
  return <article className="cash-pending">
    <div className="toolbar"><b className="grow">{amount}</b><span className="c3">{payment.paymentDate}</span></div>
    {payment.notes && <p>{payment.notes}</p>}
    <Proof payment={payment} />
    <div className="toolbar">{approval(true)}{approval(false)}</div>
  </article>
}

export function TransactionHistory({ account, payments, entries, admin, acting }: Props) {
  const transfers = new Map(payments.map(payment => [payment.id, payment]))
  const pending = payments.filter(payment => !payment.companyAt || !payment.partnerAt)
  const titles = { opening: T('期初余额', 'Opening balance'), payment: T('付款', 'Payment'),
    settlement: T('结算', 'Settlement'), reversal: T('结算冲回', 'Settlement reversal') }
  return <>
    {pending.length > 0 && <section className="cash-block">
      <h2 className="t-h2">{T('待确认付款', 'Awaiting confirmation')} ({pending.length})</h2>
      {acting && <p className="c3 t-sm">{T('代操作期间无法确认付款，请双方分别登录自己的账户。', 'Both parties must sign in personally to confirm.')}</p>}
      <div className="card cash-list">{pending.map(payment =>
        <Pending key={payment.id} {...{ payment, account, admin, acting }} />)}</div>
    </section>}
    <section className="cash-block">
      <div className="toolbar"><h2 className="t-h2 grow">{T('流水明细', 'Posted transactions')}</h2>
        <span className="t-xs c3">{T('按入账时间', 'By posting time')} · {account.currency}</span></div>
      <div className="card cash-list">
        <div className="cash-row cash-head">
          <span>{T('类型 / 时间', 'Type / Date')}</span><span>{T('金额变动', 'Change')}</span><span>{T('变动后余额', 'Balance')}</span>
        </div>
        {entries.map(entry => {
          const payment = entry.paymentId && transfers.get(entry.paymentId)
          const { warehouse, notes, items } = entry.details
          return <details key={entry.sequence} className="cash-entry">
            <summary className="cash-row">
              <span><b>{titles[entry.kind]}</b>{payment && payment.proofName && <small> · {T('有凭证', 'Proof')}</small>}
                <small className="cash-date">{time(entry.createdAt)}</small></span>
              <b className={entry.deltaCents > 0 ? 'cash-credit' : ''}>{money(entry.deltaCents, true)}</b>
              <span>{money(entry.balanceCents, true)}</span>
            </summary>
            <div className="cash-details">
              {payment && <>
                <div>{T('付款日期', 'Payment date')} · {payment.paymentDate}</div>
                <div>{T('管理员确认', 'Admin confirmed')} · {time(payment.companyAt)}</div>
                <div>{T('合作伙伴确认', 'Partner confirmed')} · {time(payment.partnerAt)}</div>
                <Proof payment={payment} />
              </>}
              {warehouse && <b>{warehouse} · {T('结算单', 'Sheet')} {entry.sheetId?.slice(0, 8)}</b>}
              {items?.map(item => <div key={item.code}>{item.code} × {item.quantity}
                {item.unitCents !== null && ' @ ' + money(item.unitCents) + ' = ' + money(item.unitCents * item.quantity)}<StatusCounts {...item} /></div>)}
              {notes && <p>{notes}</p>}
              {entry.kind === 'opening' && <OpeningAmounts entry={entry} admin={admin} currency={account.currency} />}
              {entry.kind === 'opening' && <OpeningLinks products={entry.details.linkedProducts} />}
              {entry.kind === 'opening' && !notes && <span>{T('双方核对的期初金额', 'Agreed opening balance')}</span>}
            </div>
          </details>
        })}
      </div>
    </section>
  </>
}
