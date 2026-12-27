import { sectionRoute, type PageSection } from '../../app/navigation'
import { T } from '../../i18n/preferences'
import { money, type Account } from './money'
import './transactions.css'

export function AccountSummary({ account, admin, link }: { account: Account; admin: boolean; link?: PageSection }) {
  const { balanceCents, currency, paidCents, settledCents, units, models } = account
  const partnerBalance = admin ? -balanceCents : balanceCents
  const status = partnerBalance > 0 ? T('预付款剩余', 'Advance remaining') : partnerBalance < 0
    ? T('待付给合作伙伴', 'Due to partner') : T('已结清', 'Settled in full')
  return <section className="cash-summary card" aria-label={T('余额摘要', 'Balance summary')}>
    <div className="toolbar">
      <b>{account.alias}</b>
      {currency && <span className="cash-code">{currency}</span>}
      <span className="c3 grow t-xs">{T('全部仓库', 'All warehouses')}</span>
      {link && <a className="btn sm" href={sectionRoute(location.hash).href(link.id)}>{link.label()} ›</a>}
    </div>
    <div className="cash-figures">
      <div>
        <span>{T('金额余额', 'Cash balance')}</span>
        <strong>{money(balanceCents, true)}</strong>
        <span>{currency ? status : T('默认期初 · 无关联产品', 'Default opening · No linked products')}</span>
      </div>
      <div>
        <span>{T('商品待补', 'Product balance')}</span>
        <strong>{units > 0 && '+'}{units} <small>{T('件', 'units')}</small></strong>
        <span>{T(`涉及 ${models} 款`, `${models} product${models === 1 ? '' : 's'}`)}</span>
      </div>
      <div>
        <span>{T('累计结算金额', 'Net settlements')}</span>
        <strong>{currency ? money(settledCents) : '—'}</strong>
        <span>{T('累计付款', 'Total paid')} {currency ? money(paidCents) : '—'}</span>
      </div>
    </div>
  </section>
}
