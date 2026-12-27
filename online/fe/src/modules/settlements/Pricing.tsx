import { T } from '../../i18n/preferences'
import { cents, decimal, money, type Account } from '../transactions/money'
import type { Summary } from './comparison'
import type { Sheet } from './Sheet'

export type PriceDraft = {
  mode: 'historical' | 'unit' | 'total'
  total: string
  prices: Record<string, string>
}

export function initialPrices(account?: Account, sheet?: Sheet): PriceDraft {
  return {
    mode: sheet?.pricingMode ?? (account?.currency ? 'total' : 'historical'),
    total: sheet?.pricingMode === 'total' && sheet.amountCents ? decimal(sheet.amountCents) : '',
    prices: Object.fromEntries((sheet?.items ?? []).map(item =>
      [item.productId, item.unitCents ? decimal(item.unitCents) : ''])),
  }
}

export function charges(draft: PriceDraft, selected: Summary['selected'], account?: Account) {
  const { mode, prices, total } = draft
  const currency = account?.currency
  let amount = 0
  const items = selected.map(({ productId, trial, available, shipped, settled }) => {
    const unitCents = mode === 'unit' ? cents(prices[productId] ?? '') : null
    if (mode === 'unit') amount += unitCents && unitCents > 0 ? unitCents * trial : NaN
    return { productId, quantity: trial, available, shipped, settled, ...(unitCents ? { unitCents } : {}) }
  })
  if (mode === 'total') amount = cents(total) ?? 0
  const valid = mode === 'historical' || (!!currency && amount > 0 && amount <= 999_999_999_999)
  const pricing = !account ? {} : { pricingMode: mode, ...(mode === 'historical' ? {} : { currency }),
    ...(mode === 'total' ? { amountCents: amount } : {}) }
  return { items, amount, valid, pricing }
}

type Props = {
  account: Account; admin: boolean; selected: Summary['selected']; price: PriceDraft
  amount: number; valid: boolean; change: (value: PriceDraft) => void
}
export function Pricing({ account, admin, selected, price, amount, valid, change }: Props) {
  const modes = {
    unit: T('按型号计价', 'Unit prices'), total: T('直接填总额', 'Total'), historical: T('历史补录', 'Historical'),
  }
  const balance = (admin ? -1 : 1) * account.balanceCents
  const used = Math.min(Math.max(balance, 0), amount)
  const projected = (balance - amount) * (admin ? -1 : 1)
  return <section className="fin-pricing">
    {account.currency && <div className="toolbar">
      <div className="seg">{(Object.keys(modes) as PriceDraft['mode'][]).map(mode =>
        <button type="button" key={mode} className={price.mode === mode ? 'on' : ''} aria-pressed={price.mode === mode}
          onClick={() => change({ ...price, mode })}>{modes[mode]}</button>)}</div>
      <span className="cash-code">{account.currency}</span>
    </div>}
    {!account.currency && <p className="fin-note">{T('请先由管理员在「结算 → 期初」中确定币种，当前只能补录历史数量。', 'An admin must set the currency in Settlements → Opening balance before amounts can be entered.')}</p>}
    {price.mode === 'historical' ? <p className="t-sm">{T('历史补录只标记商品数量，不产生资金流水。', 'Historical entries mark quantities only. No cash is posted.')}</p> : <>
      {price.mode === 'total' ? <label className="field">
        <span className="lbl">{T('本单结算金额', 'Settlement amount')}</span>
        <input className="input" name="total" placeholder="0.00" inputMode="decimal" value={price.total}
          onChange={event => change({ ...price, total: event.target.value })} />
      </label> : <div className="fin-table">
        <div className="fin-price-row fin-columns"><span>{T('型号 × 数量', 'Product × Qty')}</span>
          <span>{T('单价', 'Unit price')}</span><span>{T('小计', 'Subtotal')}</span></div>
        {selected.map(({ productId, code, trial }) => {
          const input = price.prices[productId] ?? ''
          const unit = cents(input)
          return <label className="fin-price-row" key={productId}>
            <span>{code} × {trial}</span>
            <input className="input" inputMode="decimal" aria-label={code + T(' 单价', ' unit price')} placeholder="0.00"
              value={input} onChange={event => change({ ...price, prices: { ...price.prices, [productId]: event.target.value } })} />
            <span>{unit && unit > 0 ? money(unit * trial) : '—'}</span>
          </label>
        })}
      </div>}
      {valid ? <dl className="fin-amounts" aria-live="polite">
        <dt>{T('结算金额', 'Settlement amount')}</dt><dd>{money(amount)}</dd>
        <dt>{T('可用预付款', 'Available advance')}</dt><dd>{money(Math.max(0, balance))}</dd>
        <dt>{T('本次抵扣', 'Advance applied')}</dt><dd>{money(used)}</dd>
        <dt>{T('本次需付', 'Due for this sheet')}</dt><dd>{money(amount - used)}</dd>
        <dt>{T('预计结算后余额', 'Projected balance')}</dt><dd>{money(projected, true)}</dd>
      </dl> : <p className="fin-note">{T('请输入正数，最多两位小数。', 'Enter positive amounts with up to two decimal places.')}</p>}
    </>}
  </section>
}
