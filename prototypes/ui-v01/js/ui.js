(function () {
  const M = window.MACHINES;
  const S = window.Store;
  const UI_KEY = 'home-erp-ui-v2';

  const UI = {
    plat: 'pc',
    view: 'desk',
    theme: 'system',
    lang: 'zh',
    persona: 'u2',
    phone: { stack: [{ s: 'home', p: {} }], sheet: null },
    desk: { page: 'overview', p: {}, drawer: null, modal: null },
    form: {},
    adminView: 'cards',
    map: { sel: 'screens:partner', focus: null },
    deskSide: false,
    style: { preset: 'linear', o: {} },
    styleV: 3,
    notes: false,
    tune: false,
    tuneFmt: 'css',
  };

  try {
    const saved = JSON.parse(localStorage.getItem(UI_KEY) || 'null');
    if (saved) Object.assign(UI, saved, { form: {} });
  } catch (e) {
    localStorage.removeItem(UI_KEY);
  }
  if (!UI.style || typeof UI.style !== 'object' || !UI.style.o || UI.styleV !== 3) {
    UI.style = { preset: 'linear', o: {} };
    UI.styleV = 3;
  }
  if (!['pc', 'mobile'].includes(UI.plat)) UI.plat = 'pc';
  if (!['desk', 'phone', 'map'].includes(UI.view)) UI.view = 'desk';
  delete UI.dev;
  if (UI.desk.page === 'settingsMirror') UI.desk.page = 'settingsFiles';
  if (UI.map.sel === 'life:mirrorRun') UI.map.sel = 'life:file';

  function persistUI() {
    const { form, ...rest } = UI;
    localStorage.setItem(UI_KEY, JSON.stringify(rest));
  }

  const t = (value) => (value == null ? '' : typeof value === 'string' ? value : value[UI.lang] ?? value.en ?? '');
  const T = (zh, en) => (UI.lang === 'zh' ? zh : en);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    minus: '<path d="M5 12h14"/>',
    tasks: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="m8 12 3 3 5-6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    receive: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
    process: '<path d="M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8Z"/><path d="M19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z"/>',
    truck: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    count: '<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4V3h6v1"/><path d="M9 11h6M9 15h4"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    unlock: '<rect x="4.5" y="10.5" width="15" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 7.7-1.5"/>',
    chevR: '<path d="m9 6 6 6-6 6"/>',
    chevL: '<path d="m15 6-6 6 6 6"/>',
    chevD: '<path d="m6 9 6 6 6-6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    msg: '<path d="M4 5h16v11H9l-5 4Z"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1.2"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z"/><path d="M9 8h6M9 12h6"/>',
    sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    warehouse: '<path d="M3 9.5 12 4l9 5.5V20H3Z"/><path d="M7 20v-7h10v7"/><path d="M7 16h10"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
    file: '<path d="M6 3h8l5 5v13H6Z"/><path d="M14 3v5h5"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 3v5h5"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 21v-5h-5"/>',
    cloudOff: '<path d="M3 3l18 18"/><path d="M8 7.5A6 6 0 0 1 18 11a4 4 0 0 1 2.5 6.8"/><path d="M17 19H7a5 5 0 0 1-1.6-9.7"/>',
    alert: '<path d="M12 4 2.5 20h19Z"/><path d="M12 10v4M12 17h.01"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
    map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2Z"/><path d="M9 4v14M15 6v14"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    send: '<path d="M21 3 10 14"/><path d="M21 3 14.5 21l-4.5-7-7-4.5Z"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8Z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
    db: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13"/><path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="4"/><path d="M12 4v4M9 14h.01M15 14h.01"/><circle cx="12" cy="3.5" r="1"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M9 10v10"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    pause: '<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
    signal: '<path d="M4 18h2M9 15v3M14 11v7M19 7v11"/>',
    battery: '<rect x="2.5" y="7" width="17" height="10" rx="3"/><path d="M22 10.5v3"/><rect x="5" y="9.5" width="10" height="5" rx="1.2" fill="currentColor" stroke="none"/>',
    route: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
  };

  function ic(name, size = 20, sw = 1.8) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;
  }

  const SYMBOL = { CNY: '¥', USD: 'US$', CAD: 'C$', USDT: 'USDT ' };
  function fmtMoney(amount, currency) {
    const v = Number(amount || 0).toLocaleString(UI.lang === 'zh' ? 'zh-CN' : 'en-US', { maximumFractionDigits: 2 });
    return `${SYMBOL[currency] || `${currency} `}${v}`;
  }
  function fmtTotals(totals) {
    const parts = Object.entries(totals || {}).filter(([, v]) => v);
    return parts.length ? parts.map(([c, v]) => fmtMoney(v, c)).join(' · ') : fmtMoney(0, 'CNY');
  }
  function fmtAgo(ts) {
    if (!ts) return T('从未', 'never');
    const d = Date.now() - ts;
    const future = d < 0;
    const a = Math.abs(d);
    let s;
    if (a < 60e3) s = T('刚刚', 'just now');
    else if (a < 3600e3) s = T(`${Math.round(a / 60e3)} 分钟`, `${Math.round(a / 60e3)} min`);
    else if (a < 86400e3) s = T(`${Math.round(a / 3600e3)} 小时`, `${Math.round(a / 3600e3)} h`);
    else s = T(`${Math.round(a / 86400e3)} 天`, `${Math.round(a / 86400e3)} d`);
    if (a < 60e3) return s;
    return future ? T(`${s}后`, `in ${s}`) : T(`${s}前`, `${s} ago`);
  }
  function fmtDate(ts, withTime) {
    if (!ts) return '—';
    const d = new Date(ts);
    const opts = withTime ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { month: 'short', day: 'numeric' };
    return d.toLocaleString(UI.lang === 'zh' ? 'zh-CN' : 'en-US', opts);
  }
  const isoDay = (ts) => new Date(ts).toISOString().slice(0, 10);

  const TONE_OF = (machine, state) => {
    const m = M.lifecycles[machine];
    return (m && m.states[state] && m.states[state].tone) || 'neutral';
  };
  const stateLabel = (machine, state) => {
    const m = M.lifecycles[machine];
    return m && m.states[state] ? t(m.states[state].label) : state;
  };
  const pill = (machine, state) => `<span class="pill ${TONE_OF(machine, state)}">${esc(stateLabel(machine, state))}</span>`;

  const HUES = ['#5b5bd6', '#18a058', '#e08a00', '#2b7de9', '#d6409f', '#0fa3a3', '#e5484d', '#8e4ec6'];
  function avatar(whId, size) {
    const w = S.wh(whId);
    const u = w && S.user(w.user);
    const mine = u && u.roles.includes('admin');
    const letter = mine ? '★' : u ? t(u.name).slice(0, 1) : '?';
    return `<span class="avatar ${size || ''}" style="--av:${HUES[(w ? w.hue : 0) % HUES.length]}">${esc(letter)}</span>`;
  }
  const whName = (whId) => {
    const w = S.wh(whId);
    if (!w) return '—';
    return `${t(S.user(w.user).name)} · ${w.city}`;
  };
  const pname = (pid) => t(S.product(pid).name);
  const uname = (uid) => (uid === 'system' ? T('系统', 'System') : S.user(uid) ? t(S.user(uid).name) : uid);

  const CAT = {
    device: { label: { zh: '主机', en: 'Device' }, tone: 'allocated', icon: 'box' },
    mask: { label: { zh: '面罩', en: 'Mask' }, tone: 'violet', icon: 'layers' },
    humidifier: { label: { zh: '加湿器', en: 'Humidifier' }, tone: 'available', icon: 'layers' },
    battery: { label: { zh: '电池', en: 'Battery' }, tone: 'pending', icon: 'battery' },
    nebulizer: { label: { zh: '雾化器', en: 'Nebulizer' }, tone: 'hold', icon: 'layers' },
    accessory: { label: { zh: '配件', en: 'Accessory' }, tone: 'neutral', icon: 'tag' },
  };
  function ptile(pid, lg) {
    const c = CAT[S.product(pid).cat] || CAT.accessory;
    return `<span class="tile t-${c.tone} ${lg ? 'lg' : ''}">${ic(c.icon, lg ? 22 : 18)}</span>`;
  }

  const STEPS = {
    inspect: { zh: '检查机器状况', en: 'Inspect condition' },
    accessories: { zh: '更换配件', en: 'Replace accessories' },
    label: { zh: '更换标签', en: 'Replace labels' },
    package: { zh: '包装', en: 'Package' },
  };
  const COND = {
    new: { zh: '全新未拆', en: 'New, sealed' },
    opened: { zh: '已拆封', en: 'Opened' },
    damaged: { zh: '有损坏', en: 'Damaged' },
  };
  const RCV_TYPE = {
    return: { zh: '退货', en: 'Return' },
    transfer: { zh: '转运', en: 'Transfer' },
    newStock: { zh: '新货', en: 'New stock' },
  };

  function setPath(obj, path, value) {
    const keys = path.split('.');
    let cur = obj;
    keys.slice(0, -1).forEach((k) => {
      if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {};
      cur = cur[k];
    });
    cur[keys[keys.length - 1]] = value;
  }
  function getPath(obj, path) {
    return path.split('.').reduce((cur, k) => (cur == null ? undefined : cur[k]), obj);
  }

  const F = (key, init) => {
    if (!UI.form[key]) UI.form[key] = typeof init === 'function' ? init() : init;
    return UI.form[key];
  };
  const dropForm = (key) => {
    delete UI.form[key];
  };

  function input(path, opts = {}) {
    const v = getPath(UI.form, path) ?? '';
    const id = `in-${path.replace(/\./g, '-')}`;
    const attrs = `id="${id}" data-f="${path}" ${opts.num ? 'data-num="1" inputmode="decimal"' : ''} ${opts.live ? 'data-live="1"' : ''} ${opts.r ? 'data-r="1"' : ''} ${opts.ac ? `autocomplete="${opts.ac}"` : ''} placeholder="${esc(opts.ph || '')}" ${opts.disabled ? 'disabled' : ''}`;
    if (opts.area) return `<textarea class="input" ${attrs}>${esc(v)}</textarea>`;
    if (opts.options) return `<select class="input ${opts.sm ? 'sm' : ''}" ${attrs} data-r="1">${opts.options.map(([val, label]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
    return `<input class="input ${opts.sm ? 'sm' : ''} ${opts.cls || ''}" type="${opts.type || 'text'}" value="${esc(v)}" ${attrs}>`;
  }
  function field(label, control, hint) {
    return `<div class="field"><label>${esc(label)}</label>${control}${hint ? `<div class="hint">${esc(hint)}</div>` : ''}</div>`;
  }
  function genPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, (b) => chars[b % chars.length]).join('');
  }
  function seg(a, options, current, cls = '') {
    return `<div class="seg ${cls}">${options.map(([v, label]) => `<button class="${String(v) === String(current) ? 'on' : ''}" data-a="${a}" data-v="${esc(v)}">${label}</button>`).join('')}</div>`;
  }
  function stepper(a, v, value, min, max) {
    return `<div class="stepper"><button data-a="${a}" data-v="${esc(v)}|-1" ${value <= min ? 'disabled' : ''}>${ic('minus', 16, 2.2)}</button><span class="v">${value}</span><button data-a="${a}" data-v="${esc(v)}|1" ${max != null && value >= max ? 'disabled' : ''}>${ic('plus', 16, 2.2)}</button></div>`;
  }
  function empty(icon, text) {
    return `<div class="empty"><span class="tile t-neutral">${ic(icon, 22)}</span>${esc(text)}</div>`;
  }
  function kv(rows, cls = '') {
    return `<dl class="kv ${cls}">${rows.filter(Boolean).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
  }
  function stackBar(s, cls = '') {
    const parts = [['pending', 'pending'], ['available', 'available'], ['allocated', 'allocated'], ['onHold', 'hold']];
    const total = parts.reduce((sum, [k]) => sum + s[k], 0) || 1;
    return `<div class="stack-bar ${cls}">${parts.filter(([k]) => s[k]).map(([k, c]) => `<i class="bg-${c}" style="width:${(s[k] / total) * 100}%"></i>`).join('')}</div>`;
  }
  function legend(s) {
    const parts = [['pending', 'pending'], ['available', 'available'], ['allocated', 'allocated'], ['onHold', 'hold']];
    return `<div class="legend">${parts.map(([k, c]) => `<span><i class="sw bg-${c}"></i>${stateLabel('stockLine', k)}${s ? ` <b class="t-num">${s[k]}</b>` : ''}</span>`).join('')}</div>`;
  }
  function historyList(entries) {
    if (!entries.length) return empty('history', T('还没有变更记录', 'No changes yet'));
    return `<div class="timeline">${entries.map((a) => {
      const machine = M.lifecycles[a.entity];
      const tone = machine && a.to ? TONE_OF(a.entity, a.to) : 'neutral';
      const what = a.from || a.to ? `${a.from && a.from !== '[*]' ? stateLabel(a.entity, a.from) : T('新建', 'Created')}${a.to ? ` → ${stateLabel(a.entity, a.to)}` : ''}` : a.action;
      const changes = a.changes ? a.changes.map((c) => `${esc(c.field)}: ${esc(c.old)} → ${esc(c.new)}`).join('; ') : '';
      return `<div class="tl"><span class="d bg-${tone === 'hold' ? 'hold' : tone}"></span><div><div class="t-sm bold">${esc(what)} <span class="c3 t-xs t-mono">${esc(a.action)}</span>${a.self ? ` <span class="self-flag">${T('自审', 'self-approved')}</span>` : ''}</div><div class="t-xs c2">${esc(uname(a.user))} · ${esc(a.channel)}${a.replay ? T(' · 离线同步', ' · synced later') : ''} · ${fmtDate(a.t, true)}</div>${a.note ? `<div class="t-xs c2 mt-4">“${esc(a.note)}”</div>` : ''}${changes ? `<div class="t-xs c2 mt-4">${changes}</div>` : ''}</div></div>`;
    }).join('')}</div>`;
  }

  const ctxOf = (device) => (device === 'phone' ? { user: UI.persona, role: 'partner', device: 'phone' } : { user: 'u1', role: 'admin', device: 'desk' });

  function abtn(device, machine, rec, event, label, a, v, cls = 'primary', icon) {
    const res = S.can(ctxOf(device), machine, rec, event);
    if (!res.ok) return '';
    return gbtn(device, label, a, v, cls, icon);
  }
  function gbtn(device, label, a, v, cls = 'primary', icon) {
    return `<button class="btn ${cls}" data-a="${a}" data-v="${esc(v || '')}">${icon ? ic(icon, 17) : ''}${esc(label)}</button>`;
  }

  const toasts = { phone: null, desk: null };
  function toast(device, msg, err) {
    toasts[device] = { msg, err, id: Date.now() };
    const host = document.getElementById(`toast-${device}`);
    if (host) host.innerHTML = `<div class="toast ${err ? 'err' : ''}">${esc(msg)}</div>`;
    clearTimeout(toasts[`${device}Timer`]);
    toasts[`${device}Timer`] = setTimeout(() => {
      toasts[device] = null;
      const h = document.getElementById(`toast-${device}`);
      if (h) h.innerHTML = '';
    }, err ? 3600 : 2600);
  }
  function toastHost(device) {
    const cur = toasts[device];
    return `<div class="toast-host ${device === 'desk' ? 'toast-desk' : ''}" id="toast-${device}">${cur ? `<div class="toast ${cur.err ? 'err' : ''}">${esc(cur.msg)}</div>` : ''}</div>`;
  }

  function act(device, op, args, okMsg, after) {
    const ctx = ctxOf(device);
    try {
      const r = S.run(ctx, op, args, okMsg);
      if (r.queued) toast(device, T('没有网络，已保存在本机，联网后会自动同步', 'Offline: saved on this device and will sync when online'));
      else if (okMsg) toast(device, okMsg);
      if (after) after(r.result, r);
      return true;
    } catch (e) {
      toast(device, e.msg ? t(e.msg) : String(e.message), true);
      return false;
    } finally {
      render();
    }
  }

  const P = () => UI.phone;
  const ptop = () => (UI.phone.sheet ? UI.phone.sheet.s : UI.phone.stack[UI.phone.stack.length - 1].s);
  function hasSession(userId) {
    return S.db.sessions.some((s) => s.user === userId && s.current && s.state === 'active');
  }

  function pgo(s, p = {}) {
    if (s === 'admin:overview') {
      S.coverNav('partner', ptop(), 'admin:overview');
      UI.view = 'desk';
      dgo('overview');
      return;
    }
    const from = ptop();
    const node = M.screens.partner.nodes[s];
    S.coverNav('partner', from, s);
    S.coverScreen('partner', s);
    if (node.kind === 'tab') {
      UI.phone.stack = [{ s, p }];
      UI.phone.sheet = null;
    } else if (node.kind === 'sheet') {
      UI.phone.sheet = { s, p };
    } else {
      UI.phone.sheet = null;
      if (s === 'login') UI.phone.stack = [{ s, p }];
      else UI.phone.stack.push({ s, p });
    }
    persistUI();
  }
  function pback() {
    if (UI.phone.sheet) UI.phone.sheet = null;
    else if (UI.phone.stack.length > 1) UI.phone.stack.pop();
    persistUI();
  }
  function preplace(s, p = {}) {
    const from = ptop();
    S.coverNav('partner', from, s);
    S.coverScreen('partner', s);
    UI.phone.sheet = null;
    UI.phone.stack[UI.phone.stack.length - 1] = { s, p };
    persistUI();
  }
  const dtop = () => (UI.desk.modal ? UI.desk.modal.s : UI.desk.drawer ? UI.desk.drawer.s : UI.desk.page);
  function dgo(s, p = {}) {
    UI.deskSide = false;
    if (s === 'partner:home') {
      S.coverNav('admin', dtop(), 'partner:home');
      UI.persona = 'u1';
      UI.view = 'phone';
      UI.phone.stack = [{ s: hasSession('u1') ? 'home' : 'login', p: {} }];
      UI.phone.sheet = null;
      S.coverScreen('partner', 'home');
      persistUI();
      return;
    }
    const node = M.screens.admin.nodes[s];
    S.coverNav('admin', dtop(), s);
    S.coverScreen('admin', s);
    if (s === 'systemFlows') {
      UI.view = 'map';
      UI.map.sel = 'screens:admin';
      UI.map.focus = null;
      persistUI();
      return;
    }
    if (node.kind === 'page') {
      UI.desk.page = s;
      UI.desk.p = p;
      UI.desk.drawer = null;
      UI.desk.modal = null;
    } else if (node.kind === 'drawer') {
      UI.desk.drawer = { s, p };
      UI.desk.modal = null;
    } else {
      UI.desk.modal = { s, p };
    }
    persistUI();
  }
  function dclose(all) {
    if (UI.desk.modal && !all) UI.desk.modal = null;
    else {
      UI.desk.modal = null;
      UI.desk.drawer = null;
    }
    persistUI();
  }

  function attachments(device, entity, rec) {
    const context = ctxOf(device);
    const files = S.filesFor(context, entity, rec).filter((file) => file.state !== 'deleted');
    const key = `attachment-${device}-${entity}-${rec}`;
    F(key, { category: entity === 'outboundOrder' ? 'label' : 'evidence' });
    const rows = files.map((file) => {
      const expiry = file.expires_at == null ? T('永久保留', 'Permanent') : fmtDate(file.expires_at);
      const title = file.state === 'expired'
        ? `<span>${esc(file.name)}</span>`
        : `<button class="link" data-a="fileDemoDownload" data-v="${device}|${esc(file.id)}">${esc(file.name)}</button>`;
      const remove = S.canDeleteFile(context, file)
        ? `<button class="btn ghost sm" data-a="fileDelete" data-v="${device}|${esc(file.id)}">${T('删除', 'Delete')}</button>` : '';
      return `<div class="row between"><div class="grow">${title}<div class="t-xs c2">${file.state === 'expired' ? T('文件已过期', 'File expired') : expiry}</div></div>${remove}</div>`;
    });
    const picker = S.canUploadFile(context, entity, rec)
      ? `<div class="row wrap">${input(`${key}.category`, { options: [['label', T('标签', 'Label')], ['evidence', T('凭证', 'Evidence')]], sm: true })}
           <input type="file" accept="image/*,application/pdf" data-ch="filePick" data-v="${device}|${entity}|${esc(rec)}" aria-label="${T('添加附件', 'Add attachment')}" ${S.db.sim.offline ? 'disabled' : ''}></div>` : '';
    return `<div class="card col"><div class="lbl">${T('附件', 'Attachments')}</div>${rows.join('') || `<div class="t-sm c2">${T('暂无附件', 'No attachments')}</div>`}${picker}${S.db.sim.offline && picker ? `<div class="t-xs c2">${T('联网后再上传', 'Connect to upload')}</div>` : ''}</div>`;
  }

  const A = {
    filePick(value, element) {
        const [device, entity, rec] = element.dataset.v.split('|');
        const selected = element.files[0];
        if (!selected) return false;
        const { category } = F(`attachment-${device}-${entity}-${rec}`);
        act(device, 'uploadFile', { entity, rec, category, name: selected.name, size: selected.size, content_type: selected.type }, T('附件已添加', 'Attachment added'));
        return false;
      },
    fileDelete(value) {
        const [device, id] = value.split('|');
        act(device, 'deleteFile', { id }, T('附件已删除', 'Attachment deleted'));
        return false;
      },
    fileDemoDownload(value) {
        const [device, id] = value.split('|');
        const file = S.find('files', id);
        if (file?.state === 'stored' && S.filesFor(ctxOf(device), file.entity, file.rec).some((item) => item.id === id)) {
          toast(device, T('原型仅记录文件名', 'Demo attachment stores the file name only'));
        }
        return false;
      },
    noop: () => false,
    plat: (v) => {
      if (!['pc', 'mobile'].includes(v)) return false;
      UI.plat = v;
      UI.deskSide = false;
      persistUI();
    },
    dSide: () => {
      UI.deskSide = !UI.deskSide;
    },
    tTune: () => {
      UI.tune = !UI.tune;
      persistUI();
    },
    tNotes: () => {
      UI.notes = !UI.notes;
      persistUI();
    },
    tPreset: (v) => {
      if (!PRESETS[v]) return false;
      UI.style = { preset: v, o: {} };
      persistUI();
    },
    tSet: (v) => {
      const i = v.indexOf('=');
      setStyle(v.slice(0, i), v.slice(i + 1));
    },
    tDensity: (v) => setStyle('density', v),
    tFs: (v) => setStyle('fsAdd', Number(v)),
    tShadow: (v) => setStyle('shadow', v),
    tFont: (v) => setStyle('font', v),
    tFmt: (v) => {
      UI.tuneFmt = v;
      persistUI();
    },
    tReset: () => {
      UI.style.o = {};
      persistUI();
    },
    tCopy: () => {
      const text = exportText(UI.tuneFmt);
      const done = () => {
        UI.tuneCopied = Date.now();
        render();
        setTimeout(() => {
          UI.tuneCopied = 0;
          render();
        }, 1400);
      };
      const fallback = () => {
        const ta = document.getElementById('tune-export');
        if (ta) {
          ta.select();
          document.execCommand('copy');
        }
        done();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
      else fallback();
      return false;
    },
    tDownload: () => {
      const css = UI.tuneFmt === 'css';
      const blob = new Blob([exportText(UI.tuneFmt)], { type: css ? 'text/css' : 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = css ? 'home-erp-style.css' : 'home-erp-style.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      return false;
    },
    view: (v) => {
      UI.view = v === 'map' && UI.view === 'map' ? 'desk' : v;
      persistUI();
    },
    theme: (v) => {
      UI.theme = v;
      persistUI();
    },
    lang: (v) => {
      UI.lang = v;
      persistUI();
    },
    offline: () => {
      S.db.sim.offline = !S.db.sim.offline;
      S.save();
      if (!S.db.sim.offline && S.db.outbox.some((i) => i.state === 'queued')) {
        toast('phone', T('网络已恢复，正在自动同步…', 'Back online, syncing…'));
        setTimeout(() => {
          A.sync();
          render();
        }, 900);
      }
    },
    sync: () => {
      try {
        const r = S.sync(ctxOf('phone'));
        toast('phone', r.bad ? T(`已同步 ${r.ok} 条，${r.bad} 条需要处理`, `${r.ok} synced, ${r.bad} need attention`) : T(`已全部同步（${r.ok} 条）`, `All synced (${r.ok})`), r.bad > 0);
      } catch (e) {
        toast('phone', t(e.msg), true);
      }
    },
    persona: (v) => {
      UI.persona = v;
      UI.phone.stack = [{ s: hasSession(v) ? 'home' : 'login', p: {} }];
      UI.phone.sheet = null;
      UI.form = {};
      persistUI();
    },
    reset: () => {
      if (!window.confirm(T('重置演示数据？（交互覆盖记录会保留）', 'Reset demo data? (Coverage is kept)'))) return false;
      S.reset(true);
      UI.phone = { stack: [{ s: 'home', p: {} }], sheet: null };
      UI.desk = { page: 'overview', p: {}, drawer: null, modal: null };
      UI.form = {};
      persistUI();
    },
    resetCoverage: () => {
      S.db.cover = { tr: {}, nav: {}, screens: {} };
      S.db.unmapped = [];
      S.db.trace = [];
      S.save();
    },
    pgo: (v) => {
      const [s, raw] = v.split('|');
      pgo(s, raw ? JSON.parse(raw) : {});
    },
    pback: () => pback(),
    dgo: (v) => {
      const [s, raw] = v.split('|');
      dgo(s, raw ? JSON.parse(raw) : {});
    },
    dclose: () => dclose(),
    dcloseAll: () => dclose(true),
    pclose: () => {
      UI.phone.sheet = null;
    },
    tog: (path) => {
      setPath(UI.form, path, !getPath(UI.form, path));
    },
    set: (v) => {
      const i = v.indexOf('=');
      const path = v.slice(0, i);
      let value = v.slice(i + 1);
      if (value === 'true') value = true;
      else if (value === 'false') value = false;
      setPath(UI.form, path, value);
    },
  };

  const PRESETS = {
    linear: { label: { zh: 'Linear · 紫色', en: 'Linear · indigo' }, accent: '#5e6ad2', radius: 8, density: 'default', fsAdd: 0, shadow: 'on', font: 'inter' },
    soft: { label: { zh: '圆润宽松 · 紫色', en: 'Softer · indigo' }, accent: '#5e6ad2', radius: 12, density: 'comfy', fsAdd: 1, shadow: 'on', font: 'system' },
    teal: { label: { zh: 'Linear · 青色（对照）', en: 'Linear · teal (reference)' }, accent: '#12a594', radius: 8, density: 'default', fsAdd: 0, shadow: 'on', font: 'inter' },
  };
  const ACCENTS = [['#5e6ad2', 'Linear indigo'], ['#3e63dd', 'Radix indigo 9'], ['#8e4ec6', 'Radix purple'], ['#0090ff', 'Radix blue'], ['#12a594', 'Radix teal 9'], ['#00a2c7', 'Radix cyan 9'], ['#30a46c', 'Radix green']];
  const DENS = { compact: 0.875, default: 1, comfy: 1.125 };
  const DENS_LABEL = { compact: { zh: '紧凑', en: 'Compact' }, default: { zh: '标准', en: 'Default' }, comfy: { zh: '宽松', en: 'Comfy' } };
  const styleNow = () => ({ ...(PRESETS[UI.style.preset] || PRESETS.linear), ...UI.style.o });
  function setStyle(key, value) {
    const base = PRESETS[UI.style.preset] || PRESETS.linear;
    if (key === 'radius') value = Number(value);
    if (String(base[key]) === String(value)) delete UI.style.o[key];
    else UI.style.o[key] = value;
    persistUI();
  }
  function applyStyle() {
    const s = styleNow();
    const root = document.documentElement;
    if (root.style && root.style.setProperty) {
      root.style.setProperty('--accent', s.accent);
      root.style.setProperty('--r-base', `${s.radius}px`);
      root.style.setProperty('--density', String(DENS[s.density] || 1));
      root.style.setProperty('--fs-add', `${s.fsAdd}px`);
    }
    root.dataset.preset = UI.style.preset;
    root.dataset.shadow = s.shadow;
    root.dataset.font = s.font;
    root.dataset.notes = UI.notes ? 'on' : 'off';
  }
  function exportText(fmt) {
    const s = styleNow();
    if (fmt === 'json') {
      return JSON.stringify({ source: 'Home-ERP prototype ui-v01', preset: UI.style.preset, accent: s.accent, radiusBase: s.radius, density: s.density, densityScale: DENS[s.density] || 1, fontSizeAdd: s.fsAdd, shadow: s.shadow, font: s.font }, null, 2);
    }
    return [
      `/* Home-ERP prototype ui-v01 · preset: ${UI.style.preset} */`,
      ':root {',
      `  --accent: ${s.accent};`,
      `  --r-base: ${s.radius}px;`,
      `  --density: ${DENS[s.density] || 1};`,
      `  --fs-add: ${s.fsAdd}px;`,
      '}',
      `/* <html data-shadow="${s.shadow}" data-font="${s.font}"> */`,
    ].join('\n');
  }
  function tunePanel() {
    if (!UI.tune) return '';
    const s = styleNow();
    const changed = Object.keys(UI.style.o).length;
    const presets = Object.entries(PRESETS).map(([k, p]) => `<button class="preset ${UI.style.preset === k ? 'on' : ''}" data-a="tPreset" data-v="${k}"><i class="sw" style="--c:${p.accent}"></i>${esc(t(p.label))}<small>${p.radius}px · ${esc(t(DENS_LABEL[p.density]))}</small></button>`).join('');
    const swatches = ACCENTS.map(([c, n]) => `<button class="swatch ${s.accent.toLowerCase() === c ? 'on' : ''}" style="--c:${c}" title="${esc(n)} ${c}" data-a="tSet" data-v="accent=${c}"></button>`).join('');
    return `<div class="tune" data-a="stop">
      <div class="tune-h"><b>${T('样式调节', 'Style tuning')}</b><button class="icon-btn" data-a="tTune" title="${T('关闭', 'Close')}">${ic('x', 16)}</button></div>
      <div class="tune-sec"><label>${T('预设', 'Preset')}</label><div class="preset-list">${presets}</div></div>
      <div class="tune-sec"><label>${T('强调色', 'Accent')}<output>${esc(s.accent)}</output></label><div class="swatches">${swatches}<input type="color" class="swatch-custom" data-tune="accent" value="${esc(s.accent)}" title="${T('自定义颜色', 'Custom colour')}"></div></div>
      <div class="tune-sec"><label>${T('圆角基准', 'Base radius')}<output id="tune-out-radius">${s.radius}px</output></label><input type="range" min="2" max="16" step="1" value="${s.radius}" data-tune="radius"></div>
      <div class="tune-sec"><label>${T('疏密', 'Density')}</label>${seg('tDensity', Object.keys(DENS).map((k) => [k, t(DENS_LABEL[k])]), s.density, 'full')}</div>
      <div class="tune-sec"><label>${T('字号加大', 'Font size')}<output>${T('中文另外自动 +1px', 'Chinese adds 1px')}</output></label>${seg('tFs', [0, 1, 2, 3].map((n) => [n, `+${n}px`]), s.fsAdd, 'full')}</div>
      <div class="tune-sec"><label>${T('阴影', 'Shadow')}</label>${seg('tShadow', [['on', T('极淡阴影', 'Faint')], ['off', T('只用描边', 'Lines only')]], s.shadow, 'full')}</div>
      <div class="tune-sec"><label>${T('字体', 'Font')}</label>${seg('tFont', [['inter', 'Inter'], ['system', T('系统字体', 'System')]], s.font, 'full')}</div>
      <div class="tune-sec"><label>${T('导出', 'Export')}${changed ? `<output>${T(`改了 ${changed} 项`, `${changed} changed`)}</output>` : ''}</label>${seg('tFmt', [['css', 'CSS'], ['json', 'JSON']], UI.tuneFmt)}<textarea id="tune-export" readonly>${esc(exportText(UI.tuneFmt))}</textarea>
        <div class="btn-row"><button class="btn sm" data-a="tCopy">${ic(UI.tuneCopied ? 'check' : 'file', 14)}${UI.tuneCopied ? T('已复制', 'Copied') : T('复制', 'Copy')}</button><button class="btn sm" data-a="tDownload">${ic('receive', 14)}${T('下载', 'Download')}</button><button class="btn sm ghost" data-a="tReset" ${changed ? '' : 'disabled'}>${ic('refresh', 14)}${T('回到预设', 'Reset')}</button></div></div>
    </div>`;
  }

  const statusbar = () => `<div class="statusbar"><span>9:41</span><span class="sb-r">${S.db.sim.offline ? `<span style="color:var(--hold)">${ic('cloudOff', 16, 2)}</span>` : ic('signal', 16, 2.2)}${ic('battery', 22, 1.6)}</span></div>`;
  function pane(app) {
    const mobile = UI.plat === 'mobile';
    const inner = app === 'phone' ? window.Partner.render() : window.Admin.render();
    let frame;
    if (app === 'phone') frame = mobile ? `<div class="phone"><div class="app-host">${inner}</div></div>` : `<div class="pcwin"><div class="app-host">${inner}</div></div>`;
    else frame = mobile ? `<div class="phone"><div class="screen m-admin">${statusbar()}<div class="app-host">${inner}</div></div></div>` : `<div class="app-host">${inner}</div>`;
    return `<div class="stage-col ${mobile ? '' : 'wide'}">${frame}</div>`;
  }

  function shellBar() {
    const cov = S.coverage();
    const pct = Math.round(((cov.trHit + cov.navHit) / (cov.trTotal + cov.navTotal)) * 100);
    const personas = S.db.users.filter((u) => u.roles.includes('partner') && u.state !== 'deactivated');
    const unmapped = S.db.unmapped.length;
    const changed = Object.keys(UI.style.o).length;
    const role = UI.view === 'phone' ? 'phone' : 'desk';
    return `<div class="brand"><span class="brand-mark">${ic('warehouse', 16, 2)}</span>Home-ERP <small>${T('原型 v01', 'Prototype v01')}</small></div>
      <div class="seg lvl1">${[['pc', 'monitor', T('电脑端', 'Desktop')], ['mobile', 'phone', T('移动端', 'Mobile')]].map(([v, icon, label]) => `<button class="${UI.plat === v ? 'on' : ''}" data-a="plat" data-v="${v}">${ic(icon, 15)}${label}</button>`).join('')}</div>
      <span class="shell-sep">${ic('chevR', 14)}</span>
      ${seg('view', [['desk', T('管理员', 'Admin')], ['phone', T('合作伙伴', 'Partner')]], role)}
      ${role === 'phone' ? `<select class="shell-sel" data-ch="persona" title="${T('以哪个合作伙伴登录', 'Signed-in partner')}">${personas.map((u) => `<option value="${u.id}" ${u.id === UI.persona ? 'selected' : ''}>${esc(t(u.name))}${u.roles.includes('admin') ? T('（管理员自己的仓）', ' (admin’s own warehouse)') : ''}</option>`).join('')}</select>` : `<button class="shell-btn ${UI.view === 'map' ? 'on' : ''}" data-a="view" data-v="map" title="${T('管理员的可选入口：查看全部页面跳转和业务状态流转', 'Admin entry: every screen route and business state flow')}">${ic('map', 14)}${esc(t(M.screens.admin.nodes.systemFlows.label))}</button>`}
      <span class="spacer"></span>
      <div class="seg danger"><button class="${S.db.sim.offline ? 'on' : ''}" data-a="offline">${ic('cloudOff', 15)}${T('模拟断网', 'Simulate offline')}</button></div>
      ${seg('theme', [['system', ic('monitor', 15)], ['light', ic('sun', 15)], ['dark', ic('moon', 15)]], UI.theme)}
      ${seg('lang', [['zh', '中文'], ['en', 'EN']], UI.lang)}
      <button class="shell-btn ${UI.notes ? 'on' : ''}" data-a="tNotes" title="${T('显示或隐藏原型说明文字', 'Show or hide prototype notes')}">${ic('alert', 14)}${T('原型注释', 'Notes')}</button>
      <button class="shell-btn ${UI.tune ? 'on' : ''}" data-a="tTune">${ic('sliders', 14)}${esc(t((PRESETS[UI.style.preset] || PRESETS.linear).label))}${changed ? ' *' : ''}</button>
      <button class="cov-pill" data-a="view" data-v="map" title="${T('已走过的跳转和状态变化占比', 'Share of transitions exercised')}"><span class="ring" style="--p:${pct}%"></span>${T('交互覆盖', 'Coverage')} ${pct}%${unmapped ? ` <span class="badge-n red">${unmapped}</span>` : ''}</button>
      <button class="btn ghost sm" data-a="reset">${ic('refresh', 15)}${T('重置数据', 'Reset data')}</button>${tunePanel()}`;
  }

  function render() {
    const scroll = {};
    document.querySelectorAll('[data-scroll]').forEach((el) => {
      scroll[el.dataset.scroll] = el.scrollTop;
    });
    const active = document.activeElement;
    const focus = active && active.id ? { id: active.id, start: active.selectionStart, end: active.selectionEnd } : null;

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    document.documentElement.dataset.theme = UI.theme === 'system' ? (mq.matches ? 'dark' : 'light') : UI.theme;
    document.documentElement.lang = UI.lang === 'zh' ? 'zh-CN' : 'en';
    applyStyle();
    document.getElementById('bar').innerHTML = shellBar();

    let html = '';
    if (UI.view === 'phone' || UI.view === 'desk') html = `<div class="stage">${pane(UI.view)}</div>`;
    else html = `<div class="stage">${window.MapView.render()}</div>`;
    document.getElementById('app').innerHTML = html;

    document.querySelectorAll('[data-scroll]').forEach((el) => {
      if (scroll[el.dataset.scroll] != null) el.scrollTop = scroll[el.dataset.scroll];
    });
    if (focus) {
      const el = document.getElementById(focus.id);
      if (el) {
        el.focus();
        try {
          if (focus.start != null) el.setSelectionRange(focus.start, focus.end);
        } catch (e) {
          el.focus();
        }
      }
    }
    if (window.MapView.after) window.MapView.after();
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el || el.disabled) return;
    if (el.dataset.a === 'stop') return;
    if (el.classList.contains('scrim') || el.classList.contains('dscrim') || el.classList.contains('modal-wrap')) {
      if (e.target !== el) return;
    }
    const fn = A[el.dataset.a];
    if (!fn) return;
    e.preventDefault();
    if (fn(el.dataset.v, el, e) !== false) render();
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.dataset.f) return;
    let v = el.value;
    if (el.dataset.num) v = v === '' ? '' : Number(v.replace(/[^\d.-]/g, ''));
    setPath(UI.form, el.dataset.f, v);
    if (el.dataset.live) render();
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.ch && A[el.dataset.ch]) {
      if (A[el.dataset.ch](el.value, el) !== false) render();
      return;
    }
    if (el.dataset.f && el.dataset.r) render();
  });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (UI.theme === 'system') render();
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.dataset || !el.dataset.tune) return;
    setStyle(el.dataset.tune, el.value);
    applyStyle();
    const out = document.getElementById(`tune-out-${el.dataset.tune}`);
    if (out) out.textContent = el.dataset.tune === 'radius' ? `${el.value}px` : el.value;
    const ta = document.getElementById('tune-export');
    if (ta) ta.value = exportText(UI.tuneFmt);
  });
  document.addEventListener('change', (e) => {
    if (e.target.dataset && e.target.dataset.tune) render();
  });

  setInterval(() => {
    const n = S.db.outbox.filter((i) => i.state === 'queued').length;
    if (n && UI.view !== 'desk' && UI.view !== 'map') toast('phone', T(`提醒：还有 ${n} 条记录没有同步`, `Reminder: ${n} item(s) not synced yet`));
  }, 30000);

  function cleanDueFiles() {
    const due = S.run({ user: 'system', role: 'system' }, 'expireDue', {}).result;
    if (due) render();
  }

  setTimeout(cleanDueFiles, 0);
  setInterval(cleanDueFiles, S.HOUR);

  window.App = { attachments, UI, M, S, t, T, esc, ic, fmtMoney, fmtTotals, fmtAgo, fmtDate, isoDay, pill, stateLabel, TONE_OF, avatar, whName, pname, uname, ptile, CAT, STEPS, COND, RCV_TYPE, F, dropForm, input, field, genPassword, seg, stepper, empty, kv, stackBar, legend, historyList, abtn, gbtn, toast, toastHost, act, ctxOf, pgo, pback, preplace, ptop, dgo, dclose, dtop, A, render, persistUI, hasSession, setPath, getPath };
})();
