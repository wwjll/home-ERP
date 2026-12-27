import { productCategories, resolveCategory } from '../../../../shared/product-categories'
import { patch, post, type ApiError } from '../../data/api-client'
import type { Product } from '../../data/types'
import { T } from '../../i18n/preferences'
import { choose, field, inline } from '../../shared/fields.js'

export function productFields(row: Partial<Product> = {}) {
  const { code, category = '', categoryZh = '' } = row
  const labels = resolveCategory(category, categoryZh)
  const preset = productCategories.find(item => item.category === labels?.category)
  const selected = preset?.category ?? (category || categoryZh ? 'custom' : '')
  const zhChoices = [['', '未分类'], ...productCategories.map(item => [item.category, item.categoryZh]), ['custom', '自定义']]
  const enChoices = [['', 'Uncategorized'], ...productCategories.map(item => [item.category, item.category]), ['custom', 'Custom']]
  const custom = selected === 'custom'
  const attrs = 'required maxlength="60"' + (custom ? '' : ' disabled')
  return field(T('编码', 'Code'), 'code', 'required maxlength="48" autocapitalize="characters" spellcheck="false"', code) +
    inline(choose(T('中文分类', 'Category in Chinese'), 'categoryChoiceZh', zhChoices, selected, false) +
      choose(T('英文分类', 'Category in English'), 'categoryChoice', enChoices, selected, false)) +
    `<div class="inline-fields" data-custom-category${custom ? '' : ' hidden'}>` +
    field(T('自定义中文名', 'Custom Chinese name'), 'categoryZh', attrs, custom ? categoryZh : '') +
    field(T('自定义英文名', 'Custom English name'), 'category', attrs, custom ? category : '') + '</div>'
}

export function mountProductForms(root: HTMLElement) {
  for (const form of root.querySelectorAll<HTMLFormElement>('form[data-form="product"], form[data-form="edit-product"]')) {
    const choices = form.querySelectorAll<HTMLSelectElement>('select[name=categoryChoiceZh], select[name=categoryChoice]')
    const custom = form.querySelector<HTMLElement>('[data-custom-category]')!
    function select(value: string) {
      for (const choice of choices) choice.value = value
      custom.hidden = value !== 'custom'
      for (const input of custom.querySelectorAll('input')) input.disabled = custom.hidden
    }
    for (const choice of choices) choice.addEventListener('change', () => select(choice.value))
    form.closest('dialog')?.addEventListener('close', () => {
      form.reset()
      select(choices[0].value)
      form.querySelector<HTMLElement>('.form-error')!.hidden = true
    })
  }
}

export async function saveProduct(form: HTMLFormElement, data: FormData) {
  const id = form.dataset.id
  const text = (name: string) => String(data.get(name) ?? '').trim()
  const choice = text('categoryChoice')
  const custom = choice === 'custom'
  const en = custom ? text('category') : choice
  const zh = custom ? text('categoryZh') : ''
  if (custom && (!en || !zh)) throw new Error(T('请填写自定义分类的中英文名称。', 'Enter both custom category names.'))
  const labels = resolveCategory(en, zh)
  const mismatch = T('请使用对应的中英文分类名称。', 'Choose matching Chinese and English categories.')
  if (!labels) throw new Error(mismatch)
  const product = { code: data.get('code'), ...labels }
  try {
    if (id) await patch('/products/' + id, product)
    else await post('/products', product)
  } catch (caught) {
    const error = caught as ApiError
    if (error.status === 409) throw new Error(id ? T('这个编码已被其他产品使用。', 'Another product already uses this code.')
      : T('这个编码已存在。', 'This code already exists.'))
    if (error.message === 'Category translations do not match') throw new Error(mismatch)
    throw error
  }
  return id ? T('产品已更新。', 'Product updated.') : T('产品已添加。', 'Product added.')
}
