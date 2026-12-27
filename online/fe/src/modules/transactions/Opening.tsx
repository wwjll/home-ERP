import { useContext, useState, type FormEvent } from 'react'
import type { RowSelectionState } from '@tanstack/react-table'
import { sectionRoute } from '../../app/navigation'
import type { View } from '../../components/Layout'
import { api } from '../../data/api-client'
import type { Person, Product } from '../../data/types'
import { T } from '../../i18n/preferences'
import { SubmissionContext } from '../../shared/Markup'
import { history, newSheet, opening } from '../settlements/sections'
import { PartnerSelect } from '../settlements/PartnerSelect'
import { OpeningAmounts, OpeningLinks, type Entry } from './History'
import { LinkedProducts } from './LinkedProducts'
import { money, openingAmounts, type Account } from './money'
import { transactions } from './view'
import './opening.css'

type Props = { partners: Person[]; account?: Account | null; entry?: Entry; products: Product[] }

function Opening({ partners, account, entry, products }: Props) {
  const submit = useContext(SubmissionContext)
  const [selection, setSelection] = useState<RowSelectionState>({})
  const [amount, setAmount] = useState('0.00')
  const [prior, setPrior] = useState('0.00')
  const { priorSettledCents, net } = openingAmounts(amount, prior)
  const invalidPrior = priorSettledCents === null || priorSettledCents < 0
  const [currency, setCurrency] = useState('CAD')
  const [notes, setNotes] = useState('')
  const dirty = amount !== '0.00' || prior !== '0.00' || currency !== 'CAD' || notes || Object.keys(selection).length
  const amountLabel = T('期初金额（合作伙伴视角）', 'Opening amount (partner view)')
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    void submit?.({ element, data: new FormData(element), submitter: (event.nativeEvent as SubmitEvent).submitter })
  }
  return <div className="finance opening-page" data-trial={dirty ? true : undefined}>
    <div className="toolbar opening-heading">
      <h2 id={opening.id} tabIndex={-1} className="t-h2 grow">{opening.label()}</h2>
      <a className="btn sm" href={sectionRoute(location.hash).base}>{T('返回结算', 'Back to settlements')}</a>
    </div>
    <div className="toolbar" data-page-filters="settlements">
      <span className="lbl">{T('合作伙伴', 'Partner')}</span>
      <PartnerSelect partners={partners} partnerId={account?.partnerId} placeholder={T('请选择合作伙伴', 'Select a partner')} />
      <input type="hidden" name="section" value={opening.id} />
    </div>
    {!account ? <div className="card empty">
      <p>{partners.length ? T('选择合作伙伴，查看或填写期初余额。', 'Select a partner to view or set the opening balance.')
        : T('暂无合作伙伴。', 'No partners yet.')}</p>
    </div> : account.currency ? <section className="card cash-block">
      {entry && <OpeningAmounts entry={entry} admin currency={account.currency} />}
      <OpeningLinks products={entry?.details.linkedProducts} />
      {entry?.details.notes && <p>{entry.details.notes}</p>}
      <p className="c3 t-sm">{T('币种和期初余额已固定。', 'The currency and opening balance have been set and are fixed.')}</p>
    </section> : <form className="opening-form" data-form="open-account" data-partner={account.partnerId}
      data-alias={account.alias} onSubmit={save}>
      <div className="form-error" role="alert" hidden />
      <div className="opening-columns">
        <section className="card cash-block">
          <label className="field"><span className="lbl">{T('固定币种', 'Currency')}</span>
            <select className="input" name="currency" value={currency} onChange={event => setCurrency(event.target.value)}>
              {['CAD', 'USD', 'CNY'].map(code => <option key={code}>{code}</option>)}
            </select>
          </label>
          <label className="field"><span className="lbl">{amountLabel}</span>
            <input className="input" name="opening" required value={amount} onChange={event => setAmount(event.target.value)} />
          </label>
          <label className="field"><span className="lbl">{T('已结算金额', 'Amount already settled')}</span>
            <input className="input" name="priorSettled" inputMode="decimal" required value={prior}
              aria-invalid={invalidPrior} onChange={event => setPrior(event.target.value)} />
          </label>
          <div className="toolbar opening-net">
            <span className="grow">{T('实际期初余额', 'Net opening balance')}</span>
            <output name="netOpening">{net === null ? '—' : currency + ' ' + money(net)}</output>
          </div>
          <p className="c3 t-sm">{invalidPrior
            ? T('已结算金额须为非负数，最多两位小数。', 'Use a nonnegative amount with up to two decimal places.')
            : T('期初金额减去已结算金额。正数为预付，负数为公司欠款。', 'The amount already settled is deducted once. A positive balance is an advance. A negative balance is due to the partner.')}</p>
          <label className="field"><span className="lbl">{T('备注（选填）', 'Notes (optional)')}</span>
            <textarea className="input" name="notes" maxLength={1000} value={notes} onChange={event => setNotes(event.target.value)} />
          </label>
        </section>
        <div className="card">
          <LinkedProducts products={products} selection={selection} change={setSelection} />
        </div>
      </div>
      <div className="form-foot"><button type="submit" className="btn primary">{T('保存期初', 'Save opening balance')}</button></div>
    </form>}
  </div>
}

// Opening belongs to the partner account. Never request a warehouse ledger or default to the first partner here.
export async function openingView(title: string, partners: Person[], partnerId?: string): Promise<View> {
  const activity = partnerId ? await transactions(partnerId) : undefined
  const account = activity?.account
  const entry = activity?.entries.find(item => item.kind === 'opening')
  const products = account && !account.currency ? await api<Product[]>('/products') : []
  const hasHome = partners.some(person => (!partnerId || person.id === partnerId) && person.warehouses.length)
  return { title, partnerId, menu: {
    sections: [...(hasHome ? [newSheet] : []), history],
  }, body: <Opening {...{ partners, account, entry, products }} /> }
}
