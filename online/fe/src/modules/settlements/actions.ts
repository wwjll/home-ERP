import { patch, post, type ApiError } from '../../data/api-client'
import { T } from '../../i18n/preferences'

function rethrow(caught: unknown): never {
  const error = caught as ApiError
  if (error.message === 'Quantity exceeds status limit') {
    throw new Error(T('可用或已送仓的未结算数量不足，请分别核对。', 'Review the unsettled quantities for available and shipped stock.'))
  }
  if (error.message === 'Quantity exceeds reference') {
    throw new Error(T('结算量超过可用和已送仓之和，请先修改数量。', 'Settled units exceed available plus shipped. Adjust the quantities first.'))
  }
  if (error.status === 409 || error.status === 403) {
    throw new Error(T('结算单或库存已经变化，请刷新页面后重新核对。', 'The sheet or stock changed. Refresh and review again.'))
  }
  throw caught
}

export async function saveSettlement(element: HTMLFormElement, data: FormData) {
  const { id, sheet, revision } = element.dataset
  const payload = { ...JSON.parse(element.dataset.pricing ?? '{}'), warehouseId: id, notes: data.get('notes'), confirmed: true, items: JSON.parse(String(data.get('items'))) }
  try {
    if (sheet) await patch('/settlements/' + encodeURIComponent(sheet), { ...payload, revision: Number(revision) })
    else await post('/settlements', payload)
  } catch (caught) {
    rethrow(caught)
  }
  return sheet ? T('结算单已更新。', 'Settlement updated.') : T('草稿已保存，待管理员完成。', 'Draft saved for admin completion.')
}

export const sheetActions = () => ({
  complete: [T('完成', 'Complete'), T('按单上填写的可用和已送仓数量分别标记。部分结算会拆行。', 'Mark the available and shipped units as entered. Partial lines will be split.')],
  'request-edit': [T('申请重新编辑', 'Request edit'), T('管理员同意后可再次编辑。', 'Editing resumes after admin approval.')],
  reopen: [T('重新开放', 'Reopen'), T('回退本单当前标记并取消剩余待补量，保留流水。重新完成后才会生效。', 'Release the current marks and cancel the outstanding balance. History stays. Complete again to apply.')],
  decline: [T('拒绝申请', 'Decline request'), T('这张单将保持锁定。', 'The sheet will remain locked.')],
  reverse: [T('撤销结算', 'Reverse settlement'), T('回退本单已生效的标记并取消剩余待补量，保留历史记录。', 'Release any active marks and cancel any outstanding balance. History stays.')],
})

export type Action = keyof ReturnType<typeof sheetActions>

export async function changeSettlement(element: HTMLElement) {
  const { id, date, total, op, revision, amount } = element.dataset
  const [verb, description] = sheetActions()[op as Action]
  const help = op === 'complete' && element.dataset.legacy
    ? T('旧单未分列，将优先标记已送仓，再标记可用。', 'This earlier draft uses shipped stock first, then available stock.')
    : description
  const posting = !amount ? '' : op === 'complete' ? T(`\n本次结算 ${amount}，将计入资金流水。`, `\nPost ${amount} to the account.`)
    : T(`\n将冲回结算金额 ${amount}。`, `\nReverse the posted amount of ${amount}.`)
  if (!confirm(T(`确认${verb}？\n${date} · ${total} 件\n${help}`, `${verb}?\n${date} · ${total} units\n${help}`) + posting)) return null
  try {
    await post('/settlements/' + encodeURIComponent(id!) + '/' + op, { confirmed: true, revision: Number(revision) })
  } catch (caught) {
    rethrow(caught)
  }
  return T('结算单已更新。', 'Settlement updated.')
}
