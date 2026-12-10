const storageKey = 'home-erp:preferences';
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const browserLanguage = () => (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
let current = { language: browserLanguage(), theme: 'system' };

function stored() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    return {};
  }
}
function paint() {
  const root = document.documentElement;
  root.lang = current.language === 'zh' ? 'zh-CN' : 'en';
  root.dataset.theme = current.theme === 'system' ? (darkQuery.matches ? 'dark' : 'light') : current.theme;
}

export function applyPreferences(next = {}) {
  const language = ['en', 'zh'].includes(next.language) ? next.language : current.language;
  const theme = ['system', 'light', 'dark'].includes(next.theme) ? next.theme : current.theme;
  current = { language, theme };
  try {
    localStorage.setItem(storageKey, JSON.stringify(current));
  } catch {}
  paint();
  return current;
}

export const preferences = () => current;
export const T = (zh, en) => current.language === 'zh' ? zh : en;
export const locale = () => current.language === 'zh' ? 'zh-CN' : 'en';

applyPreferences(stored());
darkQuery.addEventListener('change', paint);
