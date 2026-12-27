import { post, patch } from '../data/api-client';
import { readLineChanges, supplementText } from '../modules/inventory/lineActions';
import { T } from '../i18n/preferences';

function stockError(error) {
  if (error.message === 'Supplement preview changed') throw new Error(T('补充单或库存已变化，请刷新后重新确认。', 'The supplement or stock changed. Refresh and confirm again.'));
  throw error;
}

function preview(batch, disposed, restored) {
  if (restored) {
    const matched = Math.min(restored, Number(batch.remaining));
    if (!confirm(T(`确认恢复 ${batch.code} 共 ${restored} 件？\n恢复后，${matched} 件已结算，${restored - matched} 件未结算。${batch.remaining !== '' ? `抵减待补 ${matched} 件，已冲抵的商品保持已结算。` : ''}`,
      `Restore ${restored} units of ${batch.code}?\n${matched} return settled and ${restored - matched} unsettled.${batch.remaining !== '' ? ` The balance falls by ${matched}. Replacements keep their marks.` : ''}`))) return null;
    if (batch.remaining !== '') return { kind: 'restore', quantity: restored, matched };
  }
  if (batch.settled === 'true' && disposed) return { kind: 'dispose', quantity: disposed, matched: Math.min(disposed, Number(batch.offset)) };
}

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
    async processing(element, data) {
      const steps = data.getAll('steps');
      if (!steps.length) throw new Error(T('请选择已完成的步骤', 'Choose the completed steps'));
      const quantity = Number(data.get('quantity'));
      const disposed = Number(data.get('disposed') || 0);
      if (!quantity && !disposed) throw new Error(T('请填写转为可用或报废的数量', 'Enter a quantity to make available or dispose'));
      const imported = data.get('importedAt');
      const option = element.querySelector('[name=stockLineId]').selectedOptions[0];
      const confirmation = preview(option.dataset, disposed, 0);
      if (confirmation) {
        if (!String(data.get('notes') || '').trim()) throw new Error(T('请填写报废备注。', 'Enter a disposal note.'));
        if (!confirm(option.textContent + '\n' + supplementText(disposed, confirmation.matched))) return null;
      }
      await post('/processing', {
        confirmation,
        stockLineId: data.get('stockLineId'), notes: data.get('notes'), steps, quantity, disposed, ...(imported ? { importedAt: imported } : {}),
      }).catch((error) => {
        if (error.message === 'Not enough pending stock on this line') throw new Error(T('转为可用和报废的数量加起来超过了这条待处理库存。', 'Available plus disposed is more than this pending line holds.'));
        stockError(error);
      });
      return T('处理结果已保存。', 'Processing saved.');
    },
    async 'edit-stock-line'(element, data) {
      const id = element.dataset.id;
      const panel = element.querySelector('[data-mode-panel=batch]');
      if (data.get('mode') === 'units') {
        const units = [...element.querySelectorAll('[data-unit]')].map(row => {
          const notes = row.querySelector('[data-field=notes]').value;
          const restore = row.querySelector('[data-restore]');
          const change = readLineChanges(row, notes);
          if (restore) change.disposed = !restore.checked;
          return change;
        });
        const disposed = units.filter(unit => unit.disposed).length;
        const confirmation = preview(panel.dataset, disposed, element.querySelectorAll('[data-restore]:checked').length);
        if (confirmation === null) return null;
        await post('/stock-lines/' + id + '/units', { units, confirmation }).catch(stockError);
      } else {
        const { disposed, ...change } = readLineChanges(panel, data.get('notes') ?? '');
        if (disposed) change.status = 'disposed';
        if (data.has('restore')) change.status = 'available';
        const count = Number(panel.dataset.quantity);
        const confirmation = preview(panel.dataset, disposed ? count : 0, data.has('restore') ? count : 0);
        if (confirmation === null) return null;
        await patch('/stock-lines/' + id, { ...change, expectedQuantity: count, confirmation }).catch(stockError);
      }
      return T('库存明细已更新。', 'Stock line updated.');
    },
  };
  return forms;
}
