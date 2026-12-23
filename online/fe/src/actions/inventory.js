import { post, patch } from '../data/api-client';
import { T } from '../i18n/preferences';

export function inventoryForms(ctx) {
  const forms = {
    async receipt(element, data) {
      const fields = Object.fromEntries(data);
      const items = [...element.querySelectorAll('[data-receipt-item]')].map((row) => ({
        productId: row.querySelector('[name=productId]')?.value,
        quantity: Number(row.querySelector('[name=quantity]')?.value),
      }));
      if (!items.length || items.some((item) => !item.productId || !Number.isInteger(item.quantity) || item.quantity < 1)) {
        throw new Error(T('请为每个产品填写正整数数量。', 'Enter a positive whole quantity for every product.'));
      }
      if (new Set(items.map((item) => item.productId)).size !== items.length) {
        throw new Error(T('同一产品只能添加一次。', 'Add each product only once.'));
      }
      const payload = { warehouseId: fields.warehouseId, kind: fields.kind, notes: fields.notes, items };
      if (fields.importedAt) payload.importedAt = fields.importedAt;
      await post('/receipts', payload);
      return T('收货已记录。', 'Receipt recorded.');
    },
    async processing(_form, data) {
      const steps = data.getAll('steps');
      if (!steps.length) throw new Error(T('请选择已完成的步骤', 'Choose the completed steps'));
      const quantity = Number(data.get('quantity'));
      const disposed = Number(data.get('disposed') || 0);
      if (!quantity && !disposed) throw new Error(T('请填写转为可用或报废的数量', 'Enter a quantity to make available or dispose'));
      const imported = data.get('importedAt');
      await post('/processing', {
        stockLineId: data.get('stockLineId'), notes: data.get('notes'), steps, quantity, disposed, ...(imported ? { importedAt: imported } : {}),
      }).catch((error) => {
        if (error.message === 'Not enough pending stock on this line') throw new Error(T('转为可用和报废的数量加起来超过了这条待处理库存。', 'Available plus disposed is more than this pending line holds.'));
        throw error;
      });
      return T('处理结果已保存。', 'Processing saved.');
    },
    async 'edit-stock-line'(element, data) {
      const id = element.dataset.id;
      const disposeAsk = (count) => confirm(T(`报废 ${count} 件？报废后不再计入在库，只在「已报废」状态下显示，可在那里恢复为可用。`,
        `Dispose of ${count} ${count === 1 ? 'unit' : 'units'}? Disposed units leave stock. They show under the Disposed status, where you can restore them.`));
      if (data.get('mode') === 'units') {
        const value = (row, field) => row.querySelector(`[data-field=${field}]`);
        const units = [...element.querySelectorAll('[data-unit]')].map((row) => ({
          disposed: value(row, 'disposed').checked, notes: value(row, 'notes').value,
        }));
        const disposed = units.filter((unit) => unit.disposed).length;
        const newlyDisposed = element.querySelector('[data-units]').dataset.disposed ? 0 : disposed;
        if (newlyDisposed && !disposeAsk(newlyDisposed)) return null;
        await post('/stock-lines/' + id + '/units', { units });
        return T('库存明细已更新。', 'Stock line updated.');
      }
      const change = { notes: data.get('notes') ?? '' };
      if (element.querySelector('[name=settled]')) change.settled = data.has('settled');
      if (data.has('dispose')) {
        if (!disposeAsk(Number(element.querySelector('[data-units]')?.dataset.quantity))) return null;
        change.status = 'disposed';
      }
      if (data.has('restore')) change.status = 'available';
      await patch('/stock-lines/' + id, change);
      return T('库存明细已更新。', 'Stock line updated.');
    },
  };
  return forms;
}
