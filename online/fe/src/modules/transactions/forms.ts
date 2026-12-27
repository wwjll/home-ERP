import { T } from '../../i18n/preferences'
import { esc, field, fold, form, inline, send } from '../../shared/fields.js'
import type { Account } from './money'

const note = () => `<label class="field"><span class="lbl">${T('备注（选填）', 'Notes (optional)')}</span>
  <textarea class="input" name="notes" maxlength="1000" rows="2"></textarea></label>`

export function paymentForm(account: Account) {
  const now = new Date()
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  return fold(T('登记付款', 'Record payment'), form('payment',
    inline(field(T('付款金额', 'Payment amount') + ' · ' + esc(account.currency), 'amount', 'required inputmode="decimal" placeholder="0.00"') +
      field(T('付款日期', 'Payment date'), 'paymentDate', 'type="date" required', today)) + note() +
    field(T('付款凭证（选填）', 'Payment proof (optional)'), 'file', 'type="file" accept="image/*,application/pdf"') +
    `<p class="c3 t-sm">${T('图片或 PDF，最大 10 MB。登记后无法修改，双方确认后才计入余额。', 'Image or PDF up to 10 MB. Payment details are final once recorded. Both parties must confirm before posting.')}</p>` +
    send(T('登记付款', 'Record payment')), `data-partner="${esc(account.partnerId)}" data-currency="${esc(account.currency)}"`), 'plus')
}
