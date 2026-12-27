export const productCategories = [
  { category: 'Machine', categoryZh: '呼吸机' },
  { category: 'Mask', categoryZh: '氧气面罩' },
] as const

type Category = { category: string; categoryZh: string }

function presetFor(value: string) {
  const name = value === '面罩' ? '氧气面罩' : value.toLowerCase()
  return productCategories.find(item => item.category.toLowerCase() === name || item.categoryZh === name)
}

// CAT-01: accept one known label, but never silently overwrite a conflicting translation.
export function resolveCategory(category: string, categoryZh: string): Category | undefined {
  const en = category.trim()
  const zh = categoryZh.trim()
  if (!en && !zh) return { category: '', categoryZh: '' }
  if (!en || !zh) return presetFor(en || zh)

  const english = presetFor(en)
  const chinese = presetFor(zh)
  if (english || chinese) return english === chinese ? english : undefined
  return { category: en, categoryZh: zh }
}
