import type { ProductTotals } from './comparison'
import type { Sheet } from './Sheet'

export type Counts = { available: string; shipped: string }
export type Selection = Record<string, Counts>
export type RecordedCounts = { availableQuantity?: number | null; shippedQuantity?: number | null }

export const capacity = (row: ProductTotals) => row.availableRemaining + row.shippedRemaining

export function exceedsCapacity(item: RecordedCounts & { quantity: number }, row?: ProductTotals) {
  if (!row) return true
  return item.availableQuantity == null || item.shippedQuantity == null
    ? item.quantity > row.available + row.shipped - row.settled
    : item.availableQuantity > row.availableRemaining || item.shippedQuantity > row.shippedRemaining
}

export function restoreSelection(sheet: Sheet, rows: ProductTotals[]): Selection {
  const stock = new Map(rows.map(row => [row.productId, row]))
  return Object.fromEntries(sheet.items.map(item => {
    // Suggest the old allocation only when editing an unsplit draft. Preserve any excess for review.
    const shipped = item.shippedQuantity ?? Math.min(item.quantity, stock.get(item.productId)?.shippedRemaining ?? 0)
    const available = item.availableQuantity ?? item.quantity - shipped
    return [item.productId, { available: String(available), shipped: String(shipped) }]
  }))
}

export function quantities(counts: Counts) {
  const parse = (value: string) => /^\d*$/.test(value) ? Number(value) : NaN
  const availableQuantity = parse(counts.available)
  const shippedQuantity = parse(counts.shipped)
  return { availableQuantity, shippedQuantity, quantity: availableQuantity + shippedQuantity }
}

export function invalidCount(value: string, limit: number) {
  return !/^\d*$/.test(value) || Number(value) > limit
}
