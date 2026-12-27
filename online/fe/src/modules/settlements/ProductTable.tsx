import { products } from './sections'
import { T } from '../../i18n/preferences'
import { Bars, Difference } from './Bars'
import type { Summary } from './comparison'

export function ProductTable({ summary }: { summary: Summary }) {
  const { rows, scale, remaining, excess } = summary
  const available = T('可用', 'Available'), shipped = T('已送仓', 'Shipped'), settled = T('已结算', 'Settled')
  const figure = (title: string, value: number) => <div><span className="fin-mobile">{title}</span>{value}</div>
  return <>
    <div className="fin-heading">
      <h2 id={products.id} tabIndex={-1} className="t-h2">{products.label()}</h2>
      <span>{T(`剩余 ${remaining} 件 · 超出 ${excess} 件`, `${remaining} left · ${excess} over`)}</span>
    </div>
    <section className="fin-table" aria-label={products.label()}>
      <div className="fin-grid fin-columns">
        <div className="fin-pick">{T('产品', 'Product')}</div>
        <span>{available}</span><span>{shipped}</span>
        <span>{T('参考量 / 结算量', 'Reference / Settled')}</span>
        <span>{settled}</span><span>{T('差额', 'Difference')}</span>
      </div>
      {rows.map(row => {
        const { productId, code, disposed, reference } = row
        return <div className="fin-grid fin-row" role="group" aria-label={code} key={productId}
          data-inactive={!reference && !row.settled || undefined}>
          <div className="fin-pick fin-code">
            <span>{code}{disposed > 0 && <small>{T(`报废 ${disposed}`, `${disposed} disposed`)}</small>}
              {!!row.balance && <small className="fin-balance">{T('待补', 'Balance')} {row.balance > 0 && '+'}{row.balance}</small>}</span>
          </div>
          {figure(available, row.available)}
          {figure(shipped, row.shipped)}
          <Bars row={row} scale={scale} />
          {figure(settled, row.settled)}
          <Difference {...row} />
        </div>
      })}
    </section>
  </>
}
