import { createRef, useEffect, useImperativeHandle, useState, type ReactNode, type Ref } from 'react'
import type { Actor, Person, Warehouse } from '../../data/types'
import { useSection, type View } from '../../components/Layout'
import { api, type ApiError } from '../../data/api-client'
import { confirmFinanceChange } from '../../actions/events.js'
import { admin, pageName, sectionRoute } from '../../app/navigation'
import { T } from '../../i18n/preferences'
import { date, time } from '../../shared/fields.js'
import { ic } from '../../shared/icons.js'
import { Markup } from '../../shared/Markup'
import { openingView } from '../transactions/Opening'
import { AccountSummary } from '../transactions/AccountSummary'
import { AccountActivity, transactions, type Transactions } from '../transactions/view'
import { allPartners, combinedComparison, type Ledger, type Partner } from './AllPartners'
import { PartnerSelect } from './PartnerSelect'
import { initialPrices } from './Pricing'
import { compare, type Summary } from './comparison'
import { NewSettlement, type Wizard } from './NewSettlement'
import { capacity, quantities, restoreSelection, type Selection } from './quantities'
import { Overview } from './Bars'
import { ProductTable } from './ProductTable'
import { Supplements } from './Supplements'
import { History } from './History'
import * as sections from './sections'
import { Preview, type Sheet } from './Sheet'
import './settlements.css'

type Restart = () => void
type FinanceAccess = { isAdmin: boolean; acting: boolean }
type Scope = { warehouse: Warehouse; filters: ReactNode }
type Props = Ledger & FinanceAccess & Scope & { restart: Ref<Restart> }

type RecordsProps = FinanceAccess & {
  partnerId?: string; initial?: Transactions | null; children?: ReactNode
}

function Records({ partnerId, initial, isAdmin, acting, children }: RecordsProps) {
  const [activity, setActivity] = useState(initial)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (initial !== undefined) return
    let current = true
    setFailed(false)
    transactions(partnerId).then(data => { if (current) setActivity(data) },
      () => { if (current) setFailed(true) })
    return () => { current = false }
  }, [partnerId, initial, attempt])
  return <section className="fin-records">
    <h2 id={sections.history.id} tabIndex={-1} className="t-h2">{sections.history.label()}</h2>
    {children}
    {activity !== undefined ? <AccountActivity data={activity} isAdmin={isAdmin} acting={acting} /> :
      failed ? <div className="toolbar" role="alert">
        {T('无法加载付款和流水。', 'Unable to load payments and transactions.')}
        <button className="btn sm" type="button" onClick={() => setAttempt(value => value + 1)}>{T('重试', 'Retry')}</button>
      </div> : <p className="fin-loading c3 t-sm" role="status">{T('加载中…', 'Loading…')}</p>}
  </section>
}

type Page = 'statistics' | 'settlements'
type Filters = { page: Page; partners?: Partner[]; partnerId?: string; homes: Warehouse[]; warehouse?: Warehouse }

function FinanceFilters({ page, partners, partnerId, homes, warehouse }: Filters) {
  const today = date(Date.now())
  const current = useSection()
  const destination = page === 'settlements' && (current === sections.newSheet.id || current === sections.history.id)
    ? <input type="hidden" name="section" value={current} /> : null
  return <div className="fin-scope">
    <div className="toolbar">
      {partners && <div data-page-filters={page}>
        <PartnerSelect partners={partners} partnerId={partnerId} />
        {destination}
      </div>}
      {!!homes.length && <div className="row" data-page-filters={page}>
        {destination}
        <Markup html={ic('warehouse')} />
        {warehouse && homes.length === 1 ? <b>{warehouse.name}</b> :
          <select name="warehouse" className="input" defaultValue={warehouse?.id ?? ''} aria-label={T('仓库', 'Warehouse')}>
            {!warehouse && <option value="">{T('全部仓库', 'All warehouses')}</option>}
            {homes.map(home => <option key={home.id} value={home.id}>{home.name}</option>)}
          </select>}
      </div>}
      {partners && !partnerId && <span>{T(`${partners.length} 位合作伙伴 · ${homes.length} 个仓库`,
        `${partners.length} partner${partners.length === 1 ? '' : 's'} · ${homes.length} warehouse${homes.length === 1 ? '' : 's'}`)}</span>}
    </div>
    <span>{T(`截至 ${today} · 件`, `As of ${today} · units`)}</span>
  </div>
}

function DisposalRule({ disposed }: { disposed: number }) {
  return <div className="fin-rule">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2 3.5 6v5.5q0 6 8.5 10.5 8.5-4.5 8.5-10.5V6Z"/><path d="m8 12 2.5 2.5L16 9"/>
    </svg>
    {T(`报废 ${disposed} 件已排除`, `${disposed} disposed units excluded`)}
    <span>{T('已结算商品报废后自动生成补充单', 'Disposing of settled units creates a supplementary sheet.')}</span>
  </div>
}

function ByProduct({ filters, summary }: { filters: ReactNode; summary: Summary }) {
  return <div className="finance">
    {filters}
    {summary.rows.length ? <>
      <Overview summary={summary} />
      <ProductTable summary={summary} />
      <DisposalRule disposed={summary.totals.disposed} />
    </> : <p className="card empty" id={sections.products.id} tabIndex={-1}>{T('暂无可对照的产品。', 'No products to compare.')}</p>}
  </div>
}

function Reconciliation({ filters, warehouse, rows, sheets, supplements = [], isAdmin, account, restart, acting }: Props) {
  const [selection, setSelection] = useState<Selection>({})
  const [price, setPrice] = useState(() => initialPrices(account))
  const [preview, setPreview] = useState(false)
  const [notes, setNotes] = useState('')
  const [editing, setEditing] = useState<Sheet>()
  const [wizard, move] = useState<Wizard>({ step: 0 })
  const current = useSection()
  const route = sectionRoute(location.hash)
  const creating = current === sections.newSheet.id
  const records = current === sections.history.id
  useEffect(() => { if (!creating) setPreview(false) }, [creating])
  const draft = Object.fromEntries(Object.entries(selection).map(([id, counts]) => [id, String(quantities(counts).quantity)]))
  const eligible = new Set(rows.filter(row => capacity(row) > 0).map(row => row.productId))
  const excluded = editing?.items.filter(item => !eligible.has(item.productId) && selection[item.productId]) ?? []
  for (const item of excluded) delete draft[item.productId]
  const summary = compare(rows, draft)
  const { totals, selected } = summary
  function removeExcluded() {
    setSelection(Object.fromEntries(Object.entries(selection).filter(([id]) => eligible.has(id))))
  }
  function reset() {
    setPrice(initialPrices(account))
    setEditing(undefined)
    move({ step: 0 })
    setSelection({})
    setNotes('')
    setPreview(false)
  }
  function exitSelection() {
    reset()
    location.replace(editing ? route.href(sections.history.id) : route.base)
  }
  useImperativeHandle(restart, () => () => {
    if (editing && confirm(T('放弃未保存的修改并新建结算单？已保存的草稿不会改变。',
      'Discard unsaved edits and start a new settlement? The saved draft will stay unchanged.'))) reset()
  })
  function edit(sheet: Sheet) {
    // Resolve both unsaved forms before replacing the local sheet, even if navigation is cancelled.
    const finance = document.querySelector('.finance')
    if (finance && !confirmFinanceChange(finance)) return
    finance?.querySelector<HTMLFormElement>('[data-form=payment]')?.reset()
    setNotes(sheet.notes)
    setPrice(initialPrices(account, sheet))
    setEditing(sheet)
    move({ step: 2 })
    setSelection(restoreSelection(sheet, rows))
    location.hash = route.href(sections.newSheet.id)
  }
  const hasTrial = !!editing || !!selected.length || !!notes || !!price.total || !!Object.keys(price.prices).length
  return <div className="finance" data-trial={hasTrial || undefined}>
    {filters}
    {records ? <Records partnerId={account?.partnerId ?? warehouse.partnerId} isAdmin={isAdmin} acting={acting}>
      {account && <AccountSummary account={account} admin={isAdmin} />}
      <History warehouse={warehouse.name} currency={account?.currency} sheets={sheets} isAdmin={isAdmin}
        onEdit={edit} editing={!!editing} rows={rows} />
    </Records> : creating ? <>
      <NewSettlement summary={summary} warehouse={warehouse.name} wizard={wizard} move={move}
        selection={selection} change={setSelection} editing={!!editing} blocked={!!excluded.length}
        exit={exitSelection} review={() => setPreview(true)} reviewing={preview}>
          {editing && <div className="fin-editing">
            <div className="toolbar"><b className="grow">{T('草稿', 'Draft')} · {time(editing.createdAt)}</b>
              <button className="btn sm" type="button" onClick={exitSelection}>{T('取消修改', 'Cancel edit')}</button>
            </div>
            <p className="fin-note">{T('草稿不占用库存，管理员完成后才会标记已结算。', 'Drafts reserve no stock. Admin completion applies the settlement marks.')}</p>
            {editing.items.some(item => item.availableQuantity == null) && <p className="fin-note">
              {T('旧单仅记录了总量，已按原规则预填，请核对两列数量。', 'This earlier draft saved totals only. Review the suggested split before saving.')}
            </p>}
            {excluded.length > 0 && <div className="toolbar">
              <span className="fin-warning grow" role="alert">{excluded.map(row => row.code).join(', ')} · {T('已无可结算数量，请移除后再保存。', 'No unsettled stock remains. Remove these items before saving.')}</span>
              <button className="btn sm" type="button" onClick={removeExcluded}>{T('移除这些型号', 'Remove these products')}</button>
            </div>}
          </div>}
      </NewSettlement>
      {totals.trial > 0 && <Overview summary={summary} />}
      {preview && <Preview selection={selection} account={account} admin={isAdmin} price={price} change={setPrice}
        warehouse={warehouse} editing={editing} summary={summary} notes={notes}
        changeNotes={setNotes} close={() => setPreview(false)} />}
    </> : <>
      {account && <AccountSummary account={account} admin={isAdmin} link={sections.history} />}
      {rows.length ? <>
        <Overview summary={compare(rows, {})} />
        <a className="btn sm fin-create" href={route.href(sections.newSheet.id)}>
          <Markup html={ic('pencil', 15)} />{sections.newSheet.label()}
        </a>
        <DisposalRule disposed={totals.disposed} />
      </> : <p className="card empty">{T('该仓库暂无可对照的产品。', 'No products to compare in this warehouse.')}</p>}
      <Supplements entries={supplements} isAdmin={isAdmin} />
    </>}
  </div>
}

function WithoutWarehouse({ initial, isAdmin, acting }: RecordsProps) {
  const current = useSection()
  const account = initial?.account
  if (current === sections.history.id) return <Records initial={initial} isAdmin={isAdmin} acting={acting}>
    {account && <AccountSummary account={account} admin={isAdmin} />}
  </Records>
  return <>
    {account && <AccountSummary account={account} admin={isAdmin} link={sections.history} />}
    <p className="card empty">{T('暂无仓库。', 'No warehouses yet.')}</p>
  </>
}

export async function settlements(actor: Actor, raw?: string) {
  const view = await financePage('settlements', actor, raw)
  if (admin(actor) && view.menu) view.menu.sections.push(sections.opening)
  return view
}
export const statistics = (actor: Actor, raw?: string) => financePage('statistics', actor, raw)

async function financePage(page: Page, actor: Actor, raw = ''): Promise<View> {
  const title = pageName(page)
  const isAdmin = admin(actor)
  const acting = !!actor.operator
  const params = new URLSearchParams(raw)
  // The admin directory also includes partners who do not have a warehouse yet.
  const partners = isAdmin ? (await api<Person[]>('/people')).filter(person => person.role === 'partner') : undefined
  const visible = partners ? partners.flatMap(person => person.warehouses) : await api<Warehouse[]>('/warehouses')
  const requested = visible.find(home => home.id === params.get('warehouse'))
  const partnerId = partners ? requested?.partnerId ?? partners.find(person => person.id === params.get('partner'))?.id : actor.id
  if (page === 'settlements' && partners && params.get('section') === sections.opening.id) {
    return openingView(title, partners, partnerId)
  }
  const homes = partnerId ? visible.filter(home => home.partnerId === partnerId) : visible
  const warehouse = requested ?? (partnerId ? homes[0] : undefined)
  const filters = <FinanceFilters {...{ page, partners, partnerId, homes, warehouse }} />
  const ledger = (home: Warehouse) => api<Ledger>('/settlements?warehouseId=' + encodeURIComponent(home.id))
  const statisticsView = (summary: Summary) => ({ title, partnerId, menu: { sections: [sections.products] },
    body: <ByProduct filters={filters} summary={summary} /> })
  try {
    if (partners && !partnerId) {
      const ledgers = await Promise.all(homes.map(async home => ({ ...await ledger(home), id: home.id, label: home.name })))
      if (page === 'statistics') return statisticsView(combinedComparison(ledgers.flatMap(home => home.rows)))
      return await allPartners(title, filters, partners, ledgers)
    }
    if (!warehouse) {
      if (page === 'statistics') return statisticsView(compare([], {}))
      const activity = await transactions(partnerId)
      return { title, partnerId, menu: { sections: [sections.history] },
        body: <div className="finance">
          {filters}
          <WithoutWarehouse initial={activity} isAdmin={isAdmin} acting={acting} />
        </div> }
    }
    const data = await ledger(warehouse)
    if (page === 'statistics') return statisticsView(compare(data.rows, {}))
    const restart = createRef<Restart>()
    const menu = {
      sections: [
        ...(data.rows.length || data.sheets.some(sheet => !sheet.completedAt && !sheet.reversedAt)
          ? [{ ...sections.newSheet, onRepeat: () => restart.current?.() }] : []),
        ...(data.supplements?.length ? [sections.supplements] : []),
        sections.history,
      ],
    }
    return { title, partnerId: warehouse.partnerId, menu,
      body: <Reconciliation {...data} restart={restart} warehouse={warehouse} filters={filters} isAdmin={isAdmin} acting={acting} /> }
  } catch (error) {
    if ((error as ApiError).status !== 404 || (error as ApiError).message !== 'Endpoint not found') throw error
    return { title, body: <p className="card empty">{T('当前后端尚未启用结算功能，请在更新后端后重试。',
      'The Settlements page requires an updated API. Please try again after the update.')}</p> }
  }
}
