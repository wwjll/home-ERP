import { T } from '../i18n/preferences';

export const current = () => location.hash.slice(1).split('/');
export const cents = (value) => Math.round(Number(value || 0) * 100);
export const linkGone = () => T('这个链接无效或已过期，请回到“我的账户”重新发送。', 'This link is invalid or has expired. Send a new one from My account.');
export const takenEmail = () => T('这个邮箱已被其他账户使用。', 'Another account already uses this email.');
export const addressValues = (scope) => Object.fromEntries([...(scope?.querySelectorAll('input[name], select[name]') ?? [])].map((input) => [input.name, input.value]));
export const homeValues = (scope) => addressValues(scope.querySelector('[data-address=home]'));
export const withoutBlanks = (fields, keys) => {
  for (const key of keys) if (!fields[key]) delete fields[key];
  return fields;
};
export function addressError(error) {
  const message = error.message || '';
  const block = /^warehouses\.(\d+)\./.exec(message.split(':')[0]);
  const prefix = block ? T(`家庭仓 ${Number(block[1]) + 1}：`, `Home warehouse ${Number(block[1]) + 1}: `) : '';
  if (message.includes('like A1A 1A1')) return new Error(prefix + T('请输入正确的加拿大邮编，例如 V6M 1Z6。', 'Enter a Canadian postal code like V6M 1Z6.'));
  if (message.includes('like 12345')) return new Error(prefix + T('请输入正确的美国邮编，例如 98103 或 98103-1234。', 'Enter a US ZIP code like 98103 or 98103-1234.'));
  if (message.includes('province or state')) return new Error(prefix + T('请选择省或州。', 'Choose a province or state.'));
  return error;
}
export function readBoxes(element) {
  return [...element.querySelectorAll('[data-boxes] [data-box]')].map((box) => {
    const weight = box.querySelector('[name=weightKg]').value;
    const sides = [...box.querySelectorAll('[data-side]')].map((input) => input.value.trim());
    return {
      sizeCm: sides.some(Boolean) ? sides.join('×') : '', ...(weight ? { weightKg: Number(weight) } : {}),
      label: box.querySelector('[name=label]').value,
      items: [...box.querySelectorAll('.order-line')].map((row) => ({
        productId: row.querySelector('select').value, quantity: Number(row.querySelector('input').value),
      })),
    };
  });
}
export const boxStockError = (error) => error.message === 'Not enough available stock for this box'
  ? new Error(T('可用库存不足，装不下这一箱。', 'Not enough available stock for this box.'))
  : error.message.endsWith('Enter the size as length, width and height in cm')
    ? new Error(T('尺寸要填齐长、宽、高（厘米）。', 'Enter the size as length, width and height in cm.')) : error;
export const taskStockError = (error) => error.message === 'A stock line of an outbound order can only be linked whole'
  ? new Error(T('属于出库工单的库存明细只能整行关联。', 'A stock line of an outbound order can only be linked whole.')) : error;
