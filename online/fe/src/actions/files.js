import { post } from '../data/api-client';
import { T } from '../i18n/preferences';

// POST /files/bulk-delete accepts at most 100 IDs per request.
const batchSize = 100;

export async function deleteDocuments(button) {
  const panel = button.closest('[data-document]');
  const ids = Array.from(panel.querySelectorAll('[data-document-pick]:checked'), field => field.value);
  const count = ids.length;
  if (!count) return null;
  if (!confirm(T(`删除所选的 ${count} 份单据？删除后无法恢复。`,
    `Delete ${count} selected ${count === 1 ? 'document' : 'documents'}? This cannot be undone.`))) return null;

  panel.inert = true;
  let deleted = 0;
  let failed = 0;
  try {
    for (let i = 0; i < count; i += batchSize) {
      const result = await post('/files/bulk-delete', { ids: ids.slice(i, i + batchSize) });
      deleted += result.deleted.length;
      failed += result.failed.length;
    }
    return T(`已删除 ${deleted} 份单据。` + (failed ? `${failed} 份无法删除。` : ''),
      `${deleted} deleted.` + (failed ? ` ${failed} could not be deleted.` : ''));
  } catch (error) {
    if (error.status === 401 || count <= batchSize) throw error;
    throw new Error(T(`已确认删除 ${deleted}/${count} 份单据，操作已停止。请核对列表。`,
      `Confirmed ${deleted} of ${count} deletions. Stopped. Check the document list.`));
  } finally {
    panel.inert = false;
  }
}
