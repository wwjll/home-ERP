import { api, post, patch } from '../data/api-client';
import { T } from '../i18n/preferences';
import { shipmentSelection } from './boxEvents.js';
import { withoutBlanks, cents, current, readBoxes, taskStockError, boxStockError } from './inputs.js';

export function recordForms(ctx) {
  async function record(element, data) {
    const fields = Object.fromEntries(data);
    fields.kind = element.dataset.kind;
    if (fields.kind === 'outboundOrder') {
      fields.boxes = readBoxes(element);
      for (const key of ['sizeCm', 'weightKg', 'label', 'productId', 'quantity']) delete fields[key];
    }
    if (fields.kind === 'task') {
      fields.rewardCents = cents(fields.reward);
      fields.stock = [...element.querySelectorAll('[data-task-stock] .order-line')]
        .map((line) => ({ stockLineId: line.querySelector('[name=stockLineId]').value, quantity: Number(line.querySelector('[name=quantity]').value) }))
        .filter((line) => line.stockLineId);
      delete fields.stockLineId;
      delete fields.quantity;
    }
    if (fields.kind === 'request') fields.amountCents = cents(fields.amount);
    withoutBlanks(fields, ['due', 'referenceUrl', 'importedAt']);
    const { kind, ...plan } = fields;
    const result = await (kind === 'outboundOrder' ? post('/shipping-plans', plan) : post('/records', fields))
      .catch((error) => { throw taskStockError(boxStockError(error)); });
    location.hash = '#' + current()[0] + '/' + result.id;
    return T('记录已保存。', 'Record saved.');
  }

  async function transition(element, _data, submitter) {
    const action = submitter?.value;
    if (!action) throw new Error(T('请选择操作', 'Choose an action'));
    const { id, kind, amount } = element.dataset;
    const data = { action };
    if (action === 'reject' || action === 'cancel') {
      const reason = prompt(T('请填写原因', 'Reason for this change'));
      if (reason == null) return null;
      if (!reason.trim()) throw new Error(T('必须填写原因', 'A reason is required'));
      data.reason = reason;
    }
    if (kind === 'task' && action === 'submit') {
      const result = prompt(T('结果说明', 'Result notes'), '');
      if (result == null) return null;
      data.result = result;
    }
    if (kind === 'request' && action === 'approve') {
      const approved = prompt(T('批准金额', 'Amount to approve'), (Number(amount) / 100).toFixed(2));
      if (approved == null) return null;
      if (!approved.trim() || !Number.isFinite(Number(approved)) || Number(approved) < 0) throw new Error(T('请输入有效金额', 'Enter a valid amount'));
      data.amountCents = cents(approved);
    }
    await post('/records/' + id + '/actions', data);
    return T('记录已更新。', 'Record updated.');
  }

  const forms = {
    record,
    transition,
    async 'task-stock'(element, data) {
      await post('/records/' + encodeURIComponent(element.dataset.id) + '/stock', { stockLineId: data.get('stockLineId'), quantity: Number(data.get('quantity')) })
        .catch((error) => { throw taskStockError(error); });
      return T('库存已关联。', 'Stock linked.');
    },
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
      await patch('/shipping-plans/' + encodeURIComponent(id) + '/batches/' + encodeURIComponent(batch), Object.fromEntries(data));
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
