(() => {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem('home-erp:preferences')) || {};
  } catch {
    saved = {};
  }
  const root = document.documentElement;
  const language = saved.language || ((navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');
  const theme = saved.theme || 'system';
  root.lang = language === 'zh' ? 'zh-CN' : 'en';
  root.dataset.theme = theme === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme;
})();
