import { api } from '../../data/api-client';
import { T } from '../../i18n/preferences';
import { admin, categoryChoices, categoryKey, categoryName, choose, date, editButton, editDialog, esc, field, filterValues, fold, form, inline, page, pageName, send, stack, table, tag } from '../../shared/fields.js';

export async function catalog(actor, raw = '') {
  const products = await api('/products');
  // CAT-01: one category selector, like the inventory page; an unknown category in the address falls back to all.
  const values = filterValues(raw);
  const categories = categoryChoices(products);
  const category = values.category && categories.some(([key]) => key === values.category) ? values.category : '';
  const rows = products.filter((row) => !category || categoryKey(row) === category);
  const filters = `<div class="page-filters" data-page-filters="catalog">
    ${choose(T('分类', 'Category'), 'category', [['', T('全部分类', 'All categories')], ...categories], category, false)}</div>`;
  const productFields = (row = {}) => inline(field(T('编码', 'Code'), 'code', 'required maxlength="48" autocapitalize="characters" spellcheck="false"', row.code) +
    field(T('中文分类（可选）', 'Category in Chinese (optional)'), 'categoryZh', 'maxlength="60"', row.categoryZh ?? '') +
    field(T('英文分类（可选）', 'Category in English (optional)'), 'category', 'maxlength="60"', row.category ?? ''));
  // CAT-01: partners add and edit products; admins act as a partner first (2026-12-21).
  const edit = !admin(actor);
  const create = edit ? fold(T('添加产品', 'Add product'), form('product', productFields() + send(T('保存产品', 'Save product')))) : '';
  const cells = rows.map((row) => {
    const cells = [`<span class="bold mono">${esc(row.code)}</span>`, categoryName(row) ? tag(categoryName(row)) : '<span class="c3">—</span>',
      row.createdAt ? `<span class="c3 t-sm">${date(row.createdAt)}</span>` : '<span class="c3">—</span>'];
    if (edit) cells.push(editButton('product-' + row.id) + editDialog('product-' + row.id, 'edit-product', row.id, T('编辑产品', 'Edit product'), productFields(row)));
    return cells;
  });
  return page(pageName('catalog'), stack(create + filters + table([T('编码', 'Code'), T('分类', 'Category'), T('创建时间', 'Created'), ...(edit ? [''] : [])],
    cells, T('还没有产品。', 'No products yet.'))),
    { sub: T('一个编码代表一种货（通常是型号，如 F5A+），库存按编码计数。', 'One code is one kind of goods (usually the model, e.g. F5A+); stock is counted per code.') });
}
