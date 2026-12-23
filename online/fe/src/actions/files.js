import { post, prepareFile } from '../data/api-client';
import { T } from '../i18n/preferences';

export function filesForms(ctx) {
  const forms = {
    async upload(element, data) {
      data.set('file', await prepareFile(data.get('file')));
      data.set('rec', element.dataset.id);
      data.set('entity', element.dataset.kind);
      await post('/files', data);
      return T('文件已上传。', 'File uploaded.');
    },
    async bulk(_form, data) {
      const ids = data.getAll('fileId');
      if (!ids.length) throw new Error(T('请先选择要删除的文件', 'Select files to delete'));
      if (!confirm(T(`删除所选的 ${ids.length} 个文件？`, `Delete ${ids.length} selected ${ids.length === 1 ? 'file' : 'files'}?`))) return null;
      const result = await post('/files/bulk-delete', { ids });
      const failed = result.failed.length;
      return T(`已删除 ${result.deleted.length} 个。` + (failed ? `${failed} 个无法删除。` : ''),
        result.deleted.length + ' deleted.' + (failed ? ' ' + failed + ' could not be deleted.' : ''));
    },
  };
  return forms;
}
