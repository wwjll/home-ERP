import type { Actor } from '../data/types'
type Preferences = Pick<Actor, 'language' | 'theme'>
const storageKey = 'home-erp:preferences'
const darkQuery = matchMedia('(prefers-color-scheme: dark)')
let current: { language: 'en' | 'zh'; theme: 'system' | 'dark' | 'light' } = {
  language: navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en',
  theme: 'system',
}
function paint() {
  const root = document.documentElement
  root.lang = locale()
  root.dataset.theme = current.theme === 'system' ? (darkQuery.matches ? 'dark' : 'light') : current.theme
}
export function applyPreferences(next: Preferences = {}) {
  const language = next.language === 'zh' || next.language === 'en' ? next.language : current.language
  const theme = next.theme === 'light' || next.theme === 'dark' || next.theme === 'system' ? next.theme : current.theme
  current = { language, theme }
  try { localStorage.setItem(storageKey, JSON.stringify(current)) } catch {}
  paint()
  return current
}
export const preferences = () => current
export const T = (zh: string, en: string) => current.language === 'zh' ? zh : en
export const locale = () => current.language === 'zh' ? 'zh-CN' : 'en'
try { applyPreferences(JSON.parse(localStorage.getItem(storageKey) || '{}')) } catch { paint() }
darkQuery.addEventListener('change', paint)
