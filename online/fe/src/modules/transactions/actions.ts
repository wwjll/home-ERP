import { post, prepareFile } from '../../data/api-client'
import { T } from '../../i18n/preferences'
import { cents, money, openingAmounts } from './money'

export async function openAccount(form: HTMLFormElement, data: FormData) {
  const { openingCents, priorSettledCents, net } = openingAmounts(String(data.get('opening')), String(data.get('priorSettled') ?? '0'))
  if (openingCents === null) throw new Error(T('请输入期初金额，最多两位小数。', 'Enter an opening amount with up to two decimal places.'))
  if (priorSettledCents === null || priorSettledCents < 0) throw new Error(T('已结算金额须为非负数，最多两位小数。',
    'Enter a nonnegative amount already settled with up to two decimal places.'))
  if (net === null) throw new Error(T('实际期初余额超出范围。', 'The resulting opening balance is out of range.'))
  const currency = data.get('currency')
  const calculation = `${currency} ${money(openingCents)} − ${money(priorSettledCents)} = ${money(net)}`
  const productIds = data.getAll('productId')
  if (!confirm(T(`确认设置 ${form.dataset.alias} 的账户？\n期初金额 − 已结算金额 = 实际期初余额\n${calculation}\n关联 ${productIds.length} 款产品。确认后不可修改。`,
    `Open the account for ${form.dataset.alias}?\nOpening amount − amount already settled = opening balance\n${calculation}\n${productIds.length} linked products. This cannot be changed.`))) return null
  await post('/transactions/open', { partnerId: form.dataset.partner, currency, openingCents, priorSettledCents, productIds, notes: data.get('notes'), confirmed: true })
  return T('期初余额已记录。', 'Opening balance recorded.')
}

export async function registerPayment(form: HTMLFormElement, data: FormData) {
  const amount = cents(String(data.get('amount')))
  if (!amount || amount < 0) throw new Error(T('请输入大于零的金额，最多两位小数。', 'Enter a positive amount with up to two decimal places.'))
  const payment = new FormData()
  payment.set('partnerId', form.dataset.partner!)
  payment.set('currency', form.dataset.currency!)
  payment.set('amountCents', String(amount))
  payment.set('notes', String(data.get('notes')))
  payment.set('paymentDate', String(data.get('paymentDate')))
  const file = data.get('file')
  if (file instanceof File && file.size) {
    const proof = await prepareFile(file)
    if (proof.size > 10 * 1024 * 1024) throw new Error(T('凭证不能超过 10 MB。', 'The payment proof must be 10 MB or smaller.'))
    payment.set('file', proof)
  }
  await post('/transactions/payments', payment)
  return T('付款已登记，待双方分别确认。', 'Payment recorded. Both parties still need to confirm.')
}

export async function confirmPayment(button: HTMLButtonElement) {
  const { id, side, amount, alias, date } = button.dataset
  const action = side === 'company' ? T('公司已付款', 'the company sent this payment') : T('已收到付款', 'you received this payment')
  if (!confirm(T(`确认${action}？\n${alias} · ${date} · ${amount}\n双方确认后计入余额。`,
    `Confirm ${action}?\n${alias} · ${date} · ${amount}\nThe balance changes after both confirmations.`))) return null
  const result = await post<{ posted: boolean }>('/transactions/payments/' + id + '/confirm', { side, confirmed: true })
  return result.posted ? T('双方已确认，付款已入账。', 'Both parties confirmed. Payment posted.') :
    T('已确认，等待另一方确认。', 'Confirmed. Waiting for the other party.')
}
