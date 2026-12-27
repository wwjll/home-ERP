import { post } from '../../data/api-client'
import { T } from '../../i18n/preferences'

export async function auditAction(button: HTMLButtonElement) {
  const panel = button.closest<HTMLElement>('[data-audit]')!
  const ids = Array.from(panel.querySelectorAll<HTMLInputElement>('[data-audit-pick]:checked'), field => field.value)
  const count = ids.length
  if (!count) return null
  const deleting = button.dataset.action === 'delete-audit'
  const entries = count === 1 ? 'entry' : 'entries'
  if (deleting && !confirm(T(
    `确认删除所选的 ${count} 条审计日志？删除后无法撤销。系统将保留一条删除记录，业务数据和已有备份不受影响。`,
    `Delete ${count} selected audit ${entries}? This cannot be undone. One deletion event will remain. Business records and existing backups will stay unchanged.`,
  ))) return null
  try {
    if (deleting) {
      await post('/audit/bulk-delete', { ids, confirmed: true })
      return T(`已删除 ${count} 条日志。`, `Deleted ${count} log ${entries}.`)
    }
    const data = await post('/audit/export', { ids })
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `home-erp-audit-${new Date().toISOString().replaceAll(':', '-')}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return null
  } catch (error) {
    if ((error as { status?: number }).status === 409) {
      throw new Error(T('部分日志已被删除，请重新选择。', 'Some entries were deleted. Please select again.'))
    }
    throw error
  }
}
