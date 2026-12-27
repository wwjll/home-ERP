import { api, remove, type ApiError } from '../../data/api-client'
import type { BackupRow } from '../../data/types'
import { T } from '../../i18n/preferences'

export async function deleteBackups(button: HTMLButtonElement) {
  const panel = button.closest<HTMLElement>('[data-backup]')!
  const rows = [...panel.querySelectorAll<HTMLInputElement>('[data-backup-pick]')]
  const selected = rows.filter(row => row.checked)
  const count = selected.length
  if (!count) return null

  const all = count === rows.length
  const warning = all ? T('删除后将没有任何备份。', 'No backups will remain. ') : ''
  const when = count === 1 ? selected[0].closest('td')?.textContent?.trim() : ''
  const question = when ? T(`删除 ${when} 的数据库备份？`, `Delete the database backup from ${when}?`)
    : T(`删除所选的 ${count} 份数据库备份？`, `Delete ${count} selected database backups?`)
  if (!confirm(question + '\n' + warning + T('删除后无法恢复，当前数据库不受影响。', 'This cannot be undone. The current database will not change.'))) return null

  // Freeze the selection and recheck the list before the first irreversible request.
  const names = selected.map(row => row.value).reverse()
  panel.inert = true
  let deleted = 0
  try {
    const current = new Set((await api<BackupRow[]>('/backups')).map(backup => backup.name))
    if (names.some(name => !current.has(name)) || (count === current.size) !== all) {
      throw new Error(T('备份列表已变化，未删除任何备份，请重新选择。', 'The backup list changed. Nothing was deleted. Please select again.'))
    }
    // Use the existing authorized, audited endpoint. Keep newer copies until last.
    for (const name of names) {
      try {
        await remove('/backups/' + encodeURIComponent(name))
        deleted++
      } catch (error) {
        if ((error as ApiError).status === 401) throw error
        throw new Error(T(`已确认删除 ${deleted}/${count} 份备份，操作已停止。请核对列表。`,
          `Confirmed ${deleted} of ${count} deletions. Stopped. Check the backup list.`))
      }
    }
    return T(`已删除 ${count} 份备份。`, `Deleted ${count} ${count === 1 ? 'backup' : 'backups'}.`)
  } finally {
    panel.inert = false
  }
}
