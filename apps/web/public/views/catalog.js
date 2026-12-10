import { api } from '../client.js';
import { T } from '../preferences.js';
import { admin, can, categoryName, date, editButton, editDialog, esc, field, fold, form, importField, importedTag, inline, page, pageName, send, stack, table, tag } from './shared.js';

export async function catalog(actor) {
  const rows = await api('/products');
  const productFields = (row = {}) => inline(field(T('编码', 'Code'), 'code', 'required maxlength="48" autocapitalize="characters" spellcheck="false"', row.code) +
    field(T('中文分类（可选）', 'Category in Chinese (optional)'), 'categoryZh', 'maxlength="60"', row.categoryZh ?? '') +
    field(T('英文分类（可选）', 'Category in English (optional)'), 'category', 'maxlength="60"', row.category ?? ''));
  const create = admin(actor) ? fold(T('添加产品', 'Add product'), form('product', productFields() + importField(actor) + send(T('保存产品', 'Save product')))) : '';
  const edit = can(actor, 'products.edit');
  const cells = rows.map((row) => {
    const cells = [`<span class="bold mono">${esc(row.code)}</span>`, categoryName(row) ? tag(categoryName(row)) : '<span class="c3">—</span>',
      row.createdAt ? `<span class="c3 t-sm">${date(row.createdAt)}</span>${importedTag(row)}` : '<span class="c3">—</span>'];
    if (edit) cells.push(editButton('product-' + row.id) + editDialog('product-' + row.id, 'edit-product', row.id, T('编辑产品', 'Edit product'), productFields(row)));
    return cells;
  });
  return page(pageName('catalog'), stack(create + table([T('编码', 'Code'), T('分类', 'Category'), T('创建时间', 'Created'), ...(edit ? [''] : [])],
    cells, T('还没有产品。', 'No products yet.'))),
    { sub: T('一个编码代表一种货（通常是型号，如 F5A+），库存按编码计数。', 'One code is one kind of goods (usually the model, e.g. F5A+); stock is counted per code.') });
}
