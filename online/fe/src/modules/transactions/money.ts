export type Account = {
  partnerId: string
  alias: string
  currency: string | null
  balanceCents: number
  settledCents: number
  paidCents: number
  units: number
  models: number
}

export function cents(input: string) {
  const value = input.trim()
  if (!/^-?\d{1,10}(?:\.\d{1,2})?$/.test(value)) return null
  const [whole, fraction = ''] = value.replace(/^-/, '').split('.')
  return (value.startsWith('-') ? -1 : 1) * (Number(whole) * 100 + Number(fraction.padEnd(2, '0')))
}

export function openingAmounts(amount: string, prior: string) {
  const openingCents = cents(amount)
  const priorSettledCents = cents(prior)
  const net = openingCents === null || priorSettledCents === null || priorSettledCents < 0
    ? null : openingCents - priorSettledCents
  return { openingCents, priorSettledCents, net: net !== null && net >= -999_999_999_999 ? net : null }
}

export const decimal = (value: number) => (value / 100).toFixed(2)
export const money = (value: number, signed = false) => (value < 0 ? '−' : value && signed ? '+' : '') +
  (Math.abs(value) / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
