import type { ReactNode } from 'react'
import { T } from '../../i18n/preferences'
import { categoryChoices, categoryKey, categoryName } from '../../shared/fields.js'
import { ic } from '../../shared/icons.js'
import { Markup } from '../../shared/Markup'
import { CategoryArt } from './CategoryArt'
import type { Comparison, Summary } from './comparison'
import { capacity, invalidCount, type Selection } from './quantities'
import { newSheet } from './sections'
import './NewSettlement.css'

export type Wizard = { step: number; category?: string }
type Props = {
  wizard: Wizard
  move: (next: Wizard) => void
  summary: Summary
  selection: Selection
  change: (selection: Selection) => void
  warehouse: string
  children?: ReactNode
  editing: boolean
  blocked: boolean
  reviewing: boolean
  exit: () => void
  review: () => void
}
type Group = { key: string; name: string; rows: Comparison[] }
const label = (row: Comparison) => categoryName(row) || T('未分类', 'Uncategorized')
const units = (rows: Comparison[]) => rows.reduce((sum, row) => sum + capacity(row), 0)
const count = (n: number) => T(n + ' 款', n + (n === 1 ? ' product' : ' products'))

function Progress({ step }: { step: number }) {
  const steps = [T('产品类型', 'Category'), T('勾选产品', 'Products'), T('填写结算单', 'Quantities'), T('核对', 'Review')]
  return <ol className="fin-steps">
    {steps.map((name, i) => <li key={i} data-past={i < step || undefined} aria-current={i === step ? 'step' : undefined}>
      <span>{i < step ? <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
        <path d="m3 8 3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg> : i + 1}</span>{name}
    </li>)}
  </ol>
}

function Categories({ groups, choose }: { groups: Group[]; choose: (key: string) => void }) {
  return <div className="fin-kinds">
    {groups.map(({ key, name, rows }) => {
      const eligible = rows.filter(row => capacity(row) > 0)
      return <button type="button" className="fin-kind" key={key} disabled={!eligible.length} onClick={() => choose(key)}>
        <CategoryArt category={key} />
        <strong>{name}</strong>
        <span>{T(`${eligible.length} 款可选 · ${units(rows)} 件可结算`, `${count(eligible.length)} · ${units(rows)} units left`)}</span>
        <Markup html={ic('chevR', 16)} />
      </button>
    })}
  </div>
}

type PickerProps = Pick<Props, 'selection' | 'change'> & {
  groups: Group[]; current: Group; choose: (key: string) => void; selected: Comparison[]
}

function Picker({ groups, current, choose, selected, selection, change }: PickerProps) {
  const eligible = current.rows.filter(row => capacity(row) > 0)
  const all = !!eligible.length && eligible.every(row => row.selected)
  function toggle(rows: Comparison[], checked: boolean) {
    const next = { ...selection }
    for (const row of rows) {
      if (checked) next[row.productId] ??= { available: '', shipped: '' }
      else delete next[row.productId]
    }
    change(next)
  }
  return <div className="fin-picker">
    <div>
      <div className="fin-types" role="group" aria-label={T('产品类型', 'Category')}>
        {groups.map(({ key, name, rows }) => {
          const n = rows.filter(row => row.selected).length
          return <button key={key} type="button" aria-pressed={current.key === key}
            onClick={() => choose(key)}>{name}{n > 0 && ' · ' + n}</button>
        })}
      </div>
      <div className="fin-table">
        <div className="fin-option fin-columns">
          <label className="fin-pick">
            <input type="checkbox" checked={all} disabled={!eligible.length} aria-label={T('全选当前类型', 'Select all in category')}
              ref={el => { if (el) el.indeterminate = !all && eligible.some(row => row.selected) }}
              onChange={event => toggle(eligible, event.target.checked)} />
            {T('产品', 'Product')}
          </label>
          <span>{T('可用', 'Available')}</span><span>{T('已送仓', 'Shipped')}</span><span>{T('可结算', 'Remaining')}</span>
        </div>
        {current.rows.map(row => <label key={row.productId} className="fin-option" data-selected={row.selected || undefined}>
          <span className="fin-pick"><input type="checkbox" checked={row.selected} disabled={!capacity(row)}
            aria-label={T('选择 ', 'Select ') + row.code} onChange={event => toggle([row], event.target.checked)} />{row.code}</span>
          <span>{row.availableRemaining}</span><span>{row.shippedRemaining}</span>
          <b>{capacity(row) || T('已结清', 'Settled')}</b>
        </label>)}
      </div>
      <p className="fin-note">{T('仅显示未结算数量，待处理、已装箱和报废不计入。', 'Unsettled units only. Pending, boxed and disposed units are excluded.')}</p>
    </div>
    <aside className="fin-table fin-basket">
      <div><h3 className="t-h2">{T('已选产品', 'Selected products')}</h3><span>{count(selected.length)}</span></div>
      {!selected.length && <p className="fin-note">{T('还没有勾选产品', 'No products selected')}</p>}
      {selected.map(row => <div key={row.productId}>
        <div>{row.code}<small>{label(row)} · {T(`可结算 ${capacity(row)} 件`, `${capacity(row)} units left`)}</small></div>
        <button type="button" className="icon-btn" aria-label={T('移除 ', 'Remove ') + row.code}
          onClick={() => toggle([row], false)}><Markup html={ic('x', 15)} /></button>
      </div>)}
      <div><span>{T('可结算总量', 'Total remaining')}</span><b>{T(`${units(selected)} 件`, `${units(selected)} units`)}</b></div>
    </aside>
  </div>
}

function Quantities({ summary, selection, change }: Pick<Props, 'summary' | 'selection' | 'change'>) {
  const { selected, totals } = summary
  const statuses = { available: T('可用', 'Available'), shipped: T('已送仓', 'Shipped') }
  function fill() {
    const next = { ...selection }
    for (const row of selected) next[row.productId] = {
      available: String(row.availableRemaining), shipped: String(row.shippedRemaining),
    }
    change(next)
  }
  function field(row: Comparison, status: keyof typeof statuses) {
    const { productId, code } = row
    const value = selection[productId][status]
    const limit = status === 'available' ? row.availableRemaining : row.shippedRemaining
    const invalid = invalidCount(value, limit)
    return <label className="fin-quantity">
      <input className="input fin-entry" inputMode="numeric" autoComplete="off" placeholder="0" value={value}
        aria-label={code + ' ' + statuses[status]} aria-description={T('上限 ', 'Limit ') + limit}
        aria-invalid={invalid} disabled={!limit && !invalid}
        onChange={event => change({ ...selection, [productId]: { ...selection[productId], [status]: event.target.value.trim() } })} />
      <span className={invalid ? 'fin-warning' : ''}>/ {limit}</span>
    </label>
  }
  return <>
    <div className="toolbar">
      <span className="fin-note grow">{T('每款至少填写 1 件，留空按 0 计。斜线后为该状态的未结算数量。', 'Enter at least one unit per product. Blanks count as zero. Each limit shows unsettled units.')}</span>
      <button type="button" className="btn sm" disabled={!selected.length} onClick={fill}>{T('全部填满', 'Fill all')}</button>
    </div>
    <div className="fin-table">
      <div className="fin-amount-line fin-columns">
        <span>{T('产品', 'Product')}</span><span>{statuses.available}</span><span>{statuses.shipped}</span><span>{T('本次', 'Total')}</span>
      </div>
      {selected.map(row => {
        const values = selection[row.productId]
        const over = invalidCount(values.available, row.availableRemaining) || invalidCount(values.shipped, row.shippedRemaining)
        const message = over ? T('请分别填写不超过上限的非负整数。', 'Enter whole units within each limit.')
          : row.invalid && (values.available || values.shipped) ? T('每款合计须为 1 至 100000 件。', 'Enter 1 to 100,000 units per product.') : ''
        return <div key={row.productId} className="fin-amount-line">
          <div>{row.code}<small>{label(row)}</small></div>
          {field(row, 'available')}{field(row, 'shipped')}
          <b className={message ? 'fin-warning' : ''}>{row.trial || '—'}</b>
          {message && <span className="fin-warning t-xs" role="alert">{message}</span>}
        </div>
      })}
      <div className="fin-amount-line fin-subtotal">
        <span>{T('合计', 'Total')}</span>
        <span>{selected.reduce((sum, row) => sum + (row.invalid ? 0 : Number(selection[row.productId].available)), 0)}</span>
        <span>{selected.reduce((sum, row) => sum + (row.invalid ? 0 : Number(selection[row.productId].shipped)), 0)}</span>
        <b>{totals.trial}</b>
      </div>
    </div>
  </>
}

export function NewSettlement({ wizard, move, summary, selection, change, warehouse, editing, blocked, reviewing, exit, review, children }: Props) {
  const { step } = wizard
  const { selected, totals } = summary
  const category = wizard.category ?? categoryKey(selected[0])
  const rows = summary.rows.filter(row => row.reference > 0)
  const choices: [string, string][] = categoryChoices(rows)
  const groups = choices.map(([key, name]) => ({ key, name, rows: rows.filter(row => categoryKey(row) === key) }))
  const current = groups.find(group => group.key === category) ?? groups[0]
  const ready = rows.every(row => Number.isInteger(row.availableRemaining) && Number.isInteger(row.shippedRemaining))
  const canReview = !blocked && !!selected.length && !summary.invalid && !summary.exceeded.length && selected.every(row => {
    const values = selection[row.productId]
    return !invalidCount(values.available, row.availableRemaining) && !invalidCount(values.shipped, row.shippedRemaining)
  })
  function go(next: number, key = category) {
    move({ step: next, category: key })
    requestAnimationFrame(() => {
      const heading = document.getElementById(newSheet.id)
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'start' })
    })
  }
  const close = T('退出选择', 'Exit selection')
  const title = step === 0 ? T('选择产品类型', 'Choose a category') : step === 1 ? T('勾选产品', 'Select products') :
    editing ? T('编辑结算单', 'Edit settlement') : T('结算单', 'Settlement sheet')
  return <section className="fin-new">
    <div className="toolbar">
      <h2 className="t-h2" id={newSheet.id} tabIndex={-1}>{title}</h2>
      {step === 2 && !editing && <span className="fin-unsaved">{T('未保存', 'Unsaved')}</span>}
      <span className="fin-where"><Markup html={ic('warehouse', 15)} />{warehouse}</span>
      <button type="button" className="icon-btn" data-settlement-toggle="" aria-expanded="true"
        title={close} aria-label={close} onClick={exit}><Markup html={ic('x', 16)} /></button>
    </div>
    <Progress step={reviewing ? 3 : step} />
    {ready && children}
    {!ready ? <p role="alert">{T('请先更新结算服务，再按库存状态开单。', 'Update the settlements API before entering quantities by status.')}</p>
      : !rows.some(row => capacity(row) > 0) ? <p className="fin-note">{T('该仓库暂无可结算的产品。', 'No unsettled products in this warehouse.')}</p>
      : step === 0 ? <Categories groups={groups} choose={key => go(1, key)} /> : <>
        {step === 1 ? <Picker {...{ groups, current, selected, selection, change }} choose={key => move({ step, category: key })} />
          : <Quantities {...{ summary, selection, change }} />}
        <div className="fin-footer">
          <button type="button" className="btn" onClick={() => go(step - 1)}>
            {step === 1 ? T('产品类型', 'Categories') : T('调整选品', 'Edit selection')}
          </button>
          <span aria-live="polite">{T('已选 ', 'Selected ')}{count(selected.length)}
            {step === 2 && T(` · 本单 ${totals.trial} 件`, ` · ${totals.trial} units`)}</span>
          {step === 1 ? <button type="button" className="btn primary" disabled={!selected.length} onClick={() => go(2)}>
            {T('生成结算单', 'Generate sheet')}
          </button> : <button type="button" className="btn primary" disabled={!canReview} onClick={review}>
            {T('核对结算单', 'Review sheet')}
          </button>}
        </div>
      </>}
  </section>
}
