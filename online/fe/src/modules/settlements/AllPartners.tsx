import type { ReactNode } from 'react'
import { sectionRoute } from '../../app/navigation'
import { useSection, type View } from '../../components/Layout'
import type { Person } from '../../data/types'
import { T } from '../../i18n/preferences'
import { Markup } from '../../shared/Markup'
import { ic } from '../../shared/icons.js'
import { money, type Account } from '../transactions/money'
import { transactions } from '../transactions/view'
import { Overview } from './Bars'
import { compare, type ProductTotals } from './comparison'
import type { Sheet } from './Sheet'
import { Supplements, type Supplement } from './Supplements'
import * as sections from './sections'
import './AllPartners.css'

export type Partner = Pick<Person, 'id' | 'alias' | 'warehouses'>
export type Ledger = { account?: Account; rows: ProductTotals[]; sheets: Sheet[]; supplements: Supplement[] }
type HomeLedger = Ledger & { id: string; label: string }

export function combinedComparison(rows: ProductTotals[]) {
  const products = new Map<string, ProductTotals>()
  const over = new Set<string>()
  let excess = 0, remaining = 0
  for (const row of rows) {
    // Calculate each warehouse's excess before combining products across warehouses.
    const difference = row.available + row.shipped - row.settled
    if (difference < 0) {
      over.add(row.productId)
      excess -= difference
    } else remaining += difference
    const entry = products.get(row.productId)
    if (!entry) products.set(row.productId, { ...row })
    else for (const key of ['available', 'shipped', 'settled', 'disposed', 'balance', 'availableRemaining', 'shippedRemaining'] as const) entry[key] += row[key]
  }
  const sorted = [...products.values()].sort((a, b) => a.code.localeCompare(b.code))
  return { ...compare(sorted, {}), excess, remaining, overCount: over.size }
}

function PartnerRow({ partner, account }: { partner: Partner; account?: Account }) {
  const currency = account?.currency
  return <a className="fin-account" href={'#settlements/partner=' + encodeURIComponent(partner.id)}>
    <div><b>{partner.alias}</b><small>{partner.warehouses.length
      ? T(`${partner.warehouses.length} 个仓库`, `${partner.warehouses.length} warehouse${partner.warehouses.length === 1 ? '' : 's'}`)
      : T('暂无仓库', 'No warehouses')}</small></div>
    <span><small>{T('金额余额', 'Cash balance')}</small><strong>{currency ? currency + ' ' + money(account.balanceCents, true)
      : account ? money(0) : '—'}</strong>
      {account && !currency && <small className="opening-default">{T('无关联产品', 'No linked products')}</small>}</span>
    <span><small>{T('商品待补', 'Product balance')}</small>{account ? T(`${account.units} 件`, `${account.units} units`) : '—'}</span>
    <span><small>{T('累计结算金额', 'Net settlements')}</small>{currency ? currency + ' ' + money(account.settledCents) : '—'}</span>
    <span><small>{T('累计付款', 'Total paid')}</small>{currency ? currency + ' ' + money(account.paidCents) : '—'}</span>
  </a>
}

export async function allPartners(title: string, scope: ReactNode, partners: Partner[], ledgers: HomeLedger[]): Promise<View> {
  const accounts = new Map<string, Account>()
  for (const { account } of ledgers) if (account) accounts.set(account.partnerId, account)
  const withoutHomes = partners.filter(partner => !partner.warehouses.length)
  await Promise.all(withoutHomes.map(async partner => {
    const account = (await transactions(partner.id))?.account
    if (account) accounts.set(partner.id, account)
  }))
  const summary = combinedComparison(ledgers.flatMap(home => home.rows))
  const supplements = ledgers.flatMap(home => (home.supplements ?? []).map(entry => ({ ...entry, warehouse: home.label })))
  const choices = ledgers.filter(home => home.rows.length)
  const menu = { sections: [
    ...(choices.length ? [sections.newSheet] : []),
    ...(supplements.length ? [sections.supplements] : []),
    sections.history,
  ] }
  return { title, menu, body: <div className="finance">
    {scope}
    <Directory {...{ partners, ledgers, choices, withoutHomes }}>
      {partners.length ? <section className="fin-history fin-accounts" aria-label={T('合作伙伴余额', 'Partner balances')}>
        <div className="fin-account fin-account-head">
          <span>{T('合作伙伴', 'Partner')}</span><span>{T('金额余额', 'Cash balance')}</span>
          <span>{T('商品待补', 'Product balance')}</span><span>{T('累计结算金额', 'Net settlements')}</span><span>{T('累计付款', 'Total paid')}</span>
        </div>
        {partners.map(partner => <PartnerRow key={partner.id} partner={partner} account={accounts.get(partner.id)} />)}
      </section> : <p className="card empty">{T('暂无合作伙伴。', 'No partners yet.')}</p>}
      {!!choices.length && <Overview summary={summary} />}
      <div className="toolbar fin-shortcuts">
        {!!choices.length && <a className="btn sm fin-create" href={sectionRoute(location.hash).href(sections.newSheet.id)}>
          <Markup html={ic('pencil', 15)} />{sections.newSheet.label()}
        </a>}
        <a className="btn sm" href={sectionRoute(location.hash).href(sections.history.id)}>{sections.history.label()}</a>
      </div>
      <Supplements entries={supplements} isAdmin />
    </Directory>
  </div> }
}

type DirectoryProps = {
  partners: Partner[]; ledgers: HomeLedger[]; choices: HomeLedger[]; withoutHomes: Partner[]; children: ReactNode
}

function Directory({ partners, ledgers, choices, withoutHomes, children }: DirectoryProps) {
  const section = useSection()
  const route = sectionRoute(location.hash)
  const link = (id: string, section: string) => '#settlements/' + new URLSearchParams({ warehouse: id, section })
  if (section === sections.newSheet.id) return <section className="fin-choose">
    <div className="toolbar">
      <h2 className="t-h2 grow" id={sections.newSheet.id} tabIndex={-1}>{T('选择结算仓库', 'Choose a settlement warehouse')}</h2>
      <button type="button" className="btn sm" data-settlement-toggle="" aria-expanded="true"
        onClick={() => location.replace(route.base)}>{T('取消', 'Cancel')}</button>
    </div>
    {choices.length ? <div className="fin-history">
      {choices.map(home => <a className="fin-choice" key={home.id} href={link(home.id, sections.newSheet.id)}>
        <span className="grow">{home.label}</span><Markup html={ic('chevR', 14)} />
      </a>)}
    </div> : <p className="card empty">{T('暂无可结算的仓库。', 'No warehouses with products to settle.')}</p>}
  </section>
  if (section === sections.history.id) return <section className="fin-records">
    <h2 className="t-h2" id={sections.history.id} tabIndex={-1}>{sections.history.label()}</h2>
    {partners.length ? <div className="fin-history">
      {ledgers.map(home => <a key={home.id} className="fin-choice" href={link(home.id, sections.history.id)}>
        <span className="grow">{home.label}</span>
        <span>{T(`结算单 (${home.sheets.length}) · 账户记录`, `Sheets (${home.sheets.length}) · Account activity`)}</span>
      </a>)}
      {withoutHomes.map(partner => <a key={partner.id} className="fin-choice"
        href={'#settlements/' + new URLSearchParams({ partner: partner.id, section: sections.history.id })}>
        <span className="grow">{partner.alias}</span><span>{T('账户记录', 'Account activity')}</span>
      </a>)}
    </div> : <p className="c3">{T('暂无记录。', 'No records yet.')}</p>}
  </section>
  return children
}
