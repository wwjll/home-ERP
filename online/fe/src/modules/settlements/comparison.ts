export type ProductTotals = {
  productId: string
  code: string
  category: string
  categoryZh: string
  availableRemaining: number
  shippedRemaining: number
  balance: number
  available: number
  shipped: number
  disposed: number
  settled: number
}
export type Draft = Record<string, string>
export type Amounts = Pick<ProductTotals, 'available' | 'shipped' | 'settled' | 'disposed'> & {
  trial: number
  reference: number
  difference: number
}
export type Comparison = ProductTotals & Amounts & { selected: boolean; invalid: boolean }

export function compare(products: ProductTotals[], draft: Draft) {
  const totals: Amounts = { available: 0, shipped: 0, disposed: 0, settled: 0, trial: 0, reference: 0, difference: 0 }
  let scale = 1, remaining = 0, excess = 0, overCount = 0
  const rows: Comparison[] = products.map(product => {
    const reference = product.available + product.shipped
    const raw = draft[product.productId]
    const selected = reference > 0 && raw !== undefined
    const invalid = selected && (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 100000)
    const trial = selected && !invalid ? Number(raw) : 0
    const difference = reference - product.settled - trial
    const row = { ...product, selected, invalid, trial, reference, difference }
    for (const key of Object.keys(totals) as (keyof Amounts)[]) totals[key] += row[key]
    scale = Math.max(scale, reference, product.settled + trial)
    if (difference < 0) {
      overCount++
      excess -= difference
    } else remaining += difference
    return row
  })
  const selected = rows.filter(row => row.selected)
  const exceeded = selected.filter(row => row.difference < 0)
  return { rows, totals, scale, remaining, excess, overCount, selected, exceeded, invalid: selected.some(row => row.invalid) }
}

export type Summary = ReturnType<typeof compare>
