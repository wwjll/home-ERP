import { api, post, patch } from '../data/api-client';
import { T } from '../i18n/preferences';
import { shipmentSelection } from './boxEvents.js';
import { withoutBlanks, readBoxes, boxStockError } from './inputs.js';

export function recordForms(ctx) {
  async function record(element, data) {
    const fields = Object.fromEntries(data);
    fields.boxes = readBoxes(element);
    for (const key of ['sizeCm', 'weightKg', 'label', 'productId', 'quantity']) delete fields[key];
    const result = await post('/shipping-plans', withoutBlanks(fields, ['importedAt']))
      .catch((error) => { throw boxStockError(error); });
    location.hash = '#orders/' + result.id;
    return T('记录已保存。', 'Record saved.');
  }

  const forms = {
    record,
    async 'plan-box'(element) {
      const [box] = readBoxes(element);
      const { id, box: boxId } = element.dataset;
      const path = '/shipping-plans/' + encodeURIComponent(id) + '/boxes';
      await (boxId ? api(path + '/' + encodeURIComponent(boxId), { method: 'PUT', data: box }) : post(path, box))
        .catch((error) => { throw boxStockError(error); });
      return boxId ? T('箱子已更新。', 'Box updated.') : T('已添加一箱。', 'Box added.');
    },
    async plan(element, data) {
      await patch('/shipping-plans/' + encodeURIComponent(element.dataset.id), Object.fromEntries(data));
      return T('计划已更新。', 'Plan updated.');
    },
    async 'batch-edit'(element, data) {
      const { id, batch } = element.dataset;
      const path = '/shipping-plans/' + encodeURIComponent(id);
      // A History form can stay open while a sibling batch edits the same plan.
      // Submit only changed fields, keeping a combined edit in one request.
      const changes = Object.fromEntries([...data].filter(([key, value]) => value !== element.elements.namedItem(key).defaultValue));
      if (!Object.keys(changes).length) return '';
      if (!('date' in changes || 'inboundNumber' in changes)) {
        await patch(path, changes);
        return T('计划已更新。', 'Plan updated.');
      }
      await patch(path + '/batches/' + encodeURIComponent(batch), changes);
      return T('批次已更新。', 'Batch updated.');
    },
    async batch(element, data) {
      const id = element.dataset.id;
      const { boxIds } = shipmentSelection(element.closest('[data-shipment-group]'));
      if (!boxIds.length) throw new Error(T('请先在计划箱表格里勾选要送仓的箱子。', 'Select boxes in the plan table first.'));
      await post('/shipping-plans/' + encodeURIComponent(id) + '/batches', withoutBlanks({ ...Object.fromEntries(data), boxIds }, ['date', 'inboundNumber']));
      return T(`已创建送仓批次（${boxIds.length} 箱）。`, `Shipment batch created (${boxIds.length} ${boxIds.length === 1 ? 'box' : 'boxes'}).`);
    },
    async 'add-field'(_form, data) {
      const fields = Object.fromEntries(data);
      if (!fields.warehouseId) delete fields.warehouseId;
      try {
        await post('/order-fields', fields);
      } catch (error) {
        if (error.status === 409) throw new Error(T('已有同名列（中文或英文名重复），会和它显示在同一张表里。', 'A column with this Chinese or English name already shows in the same table.'));
        throw error;
      }
      return T('已添加列。', 'Column added.');
    },
  };
  return forms;
}
