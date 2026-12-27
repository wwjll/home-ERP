import { T } from '../../i18n/preferences'
import type { Amounts, Summary } from './comparison'

export function Bars({ row, scale, summary = false }: { row: Amounts; scale: number; summary?: boolean }) {
  const { available, shipped, reference, settled, trial, difference } = row
  const width = (n: number) => (100 * n / scale) + '%'
  const description = T(`参考 ${reference} 件，结算 ${settled + trial} 件`, `Reference ${reference}, settled ${settled + trial}`)
  return <div className="fin-bars" role="img" aria-label={description} title={description}>
    {summary && <div className="fin-caption">{T('参考总量', 'Reference total')}<b>{reference}</b></div>}
    <div className="fin-meter">
      <i className="fin-available" style={{ width: width(available) }} />
      <i className="fin-shipped" style={{ width: width(shipped) }} />
    </div>
    {summary && <div className="fin-caption">
      {trial ? T('含本次试算', 'Including trial') : T('累计结算', 'Total settled')}<b>{settled + trial}</b>
    </div>}
    <div className="fin-meter">
      <i className="fin-settled" style={{ width: width(settled) }} />
      <i className="fin-trial" style={{ width: width(trial) }} />
      {difference < 0 && <i className="fin-extra" style={{ width: width(-difference), left: width(reference) }} />}
    </div>
  </div>
}

export function Overview({ summary }: { summary: Summary }) {
  const { totals, excess, overCount } = summary
  const { reference, available, shipped, settled, trial, difference } = totals
  return <section className="fin-overview" aria-label={T('全仓数量对照', 'Warehouse totals')}>
    <div className="fin-summary">
      <Bars row={totals} scale={Math.max(1, reference, settled + trial)} summary />
      <div className="fin-net" aria-live="polite">
        <span>{trial ? T('试算净差额', 'Trial net difference') : T('净差额', 'Net difference')}</span>
        <div><strong className={difference < 0 ? 'fin-warning' : ''}>{difference > 0 && '+'}{difference}</strong> {T('件', 'units')}</div>
        {overCount ? <span className="fin-warning">{T(`${overCount} 款超出 ${excess} 件`, `${overCount} over · ${excess} units`)}</span>
          : <span>{T('无超出项', 'No excess')}</span>}
      </div>
    </div>
    <div className="fin-legend">
      <span><i className="fin-available" />{T('可用', 'Available')} <b>{available}</b></span>
      <span><i className="fin-shipped" />{T('累计已送仓', 'Shipped to date')} <b>{shipped}</b></span>
      <span><i className="fin-settled" />{T('已结算', 'Settled')} <b>{settled}</b></span>
      {trial > 0 && <span><i className="fin-trial" />{T('本次试算', 'Trial')} <b>{trial}</b></span>}
      {overCount > 0 && <span><i className="fin-extra" />{T('超出', 'Over')}</span>}
    </div>
  </section>
}

export function Difference({ difference, reference }: Pick<Amounts, 'difference' | 'reference'>) {
  return <span className={difference < 0 ? 'fin-diff fin-warning' : 'fin-diff'}>
    {difference === 0 ? (reference ? T('已对平', 'Balanced') : T('不计入', 'Excluded'))
      : <>{difference < 0 ? T('超出', 'Over') : T('剩余', 'Left')} <b>{Math.abs(difference)}</b></>}
  </span>
}
