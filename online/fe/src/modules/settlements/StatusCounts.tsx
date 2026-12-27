import { T } from '../../i18n/preferences'
import type { RecordedCounts } from './quantities'

export function StatusCounts({ availableQuantity, shippedQuantity }: RecordedCounts) {
  if (availableQuantity == null || shippedQuantity == null) return null
  return <span className="fin-note"> ({T('可用', 'Available')} {availableQuantity} · {T('已送仓', 'Shipped')} {shippedQuantity})</span>
}
