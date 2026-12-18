(function () {
  const App = window.App;
  const { UI, S, M, t, T, esc, ic, A } = App;
  const L = M.L;
  const NODES = M.screens.admin.nodes;
  const DEV = 'desk';
  let pwShown = null;
  const ctx = () => App.ctxOf(DEV);
  const nav = (s, p) => `data-a="dgo" data-v="${s}${p ? `|${esc(JSON.stringify(p))}` : ''}"`;
  const money = App.fmtMoney;
  const CUR = ['CNY', 'USD', 'CAD', 'USDT'].map((c) => [c, c]);
  const ICONS = { overview: 'grid', warehouses: 'warehouse', inventory: 'box', counts: 'count', receipts: 'receive', outbound: 'truck', tasks: 'tasks', requests: 'receipt', settlement: 'wallet', messages: 'msg', audit: 'history', systemFlows: 'map', settingsFields: 'sliders', settingsProducts: 'tag', settingsRates: 'globe', settingsFiles: 'db', settingsAI: 'bot' };
  const ENTITY = { stockLine: L('库存行', 'Stock line'), receipt: L('收货记录', 'Receipt'), product: L('产品', 'Product'), task: L('任务', 'Task'), outboundOrder: L('发货工单', 'Outbound order') };
  const FTYPE = { text: L('文本', 'Text'), number: L('数字', 'Number'), select: L('单选', 'Single choice'), money: L('金额', 'Money'), date: L('日期', 'Date') };
  const FVIS = { edit: L('合作伙伴可填', 'Partners can edit'), view: L('合作伙伴只读', 'Partners read only'), admin: L('仅管理员可见', 'Admins only') };
  const PAY = ['WeChat Pay', 'Alipay', 'Interac e-Transfer', 'PayPal', 'USDT', 'Cash', 'Other'];

  const sum = (list, fn) => list.reduce((acc, x) => acc + fn(x), 0);
  const pieces = (items) => sum(items || [], (i) => Number(i.qty) || 0);
  const partnerWhs = () => S.db.warehouses.filter((w) => S.user(w.user));
  const activeWhs = () => partnerWhs().filter((w) => S.user(w.user).state !== 'deactivated');
  const whOpts = () => activeWhs().map((w) => [w.id, App.whName(w.id)]);
  const prodOpts = () => S.db.products.map((p) => [p.id, `${p.sku} · ${t(p.name)}`]);
  const destName = (id) => {
    const d = S.db.dests.find((x) => x.id === id);
    return d ? t(d.name) : '—';
  };
  function rewardText(task) {
    const r = task.reward || { type: 'none' };
    if (r.type === 'none') return T('无报酬', 'No reward');
    if (r.type === 'fixed') return money(r.amount, r.currency);
    return `${money(r.unit, r.currency)} ${T('/ 件', '/ piece')}`;
  }
  const catPill = (task) => `<span class="pill nodot ${task.cat === 'paid' ? 'accent' : ''}">${task.cat === 'paid' ? T('有偿任务', 'Paid task') : T('小任务', 'Small task')}</span>`;
  const selfFlag = (on) => (on ? `<span class="self-flag">${ic('user', 12, 2.2)}${T('自审', 'Self-approved')}</span>` : '');
  const whCell = (whId) => `<div class="row" style="gap:8px;min-width:0">${App.avatar(whId, 'sm')}<span class="ell">${esc(App.whName(whId))}</span></div>`;
  const prodCell = (pid) => `<div class="row" style="gap:9px;min-width:0">${App.ptile(pid)}<div style="min-width:0"><div class="ell">${esc(App.pname(pid))}</div><div class="t-xs c3 t-mono">${esc(S.product(pid).sku)}</div></div></div>`;
  const itemsText = (items) => (items || []).map((i) => `${App.pname(i.pid)} × ${i.qty}`).join('，');

  function card(title, body, right = '', cls = '') {
    return `<div class="card ${cls}">${title ? `<div class="card-h"><div class="t-h3">${title}</div>${right}</div>` : ''}${body}</div>`;
  }
  function tbl(head, rows, emptyText) {
    if (!rows.length) return `<div class="tbl-wrap">${App.empty('box', emptyText || T('没有记录', 'Nothing here'))}</div>`;
    return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${head.map((h) => (Array.isArray(h) ? `<th class="${h[1]}">${esc(h[0])}</th>` : `<th>${esc(h)}</th>`)).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  }
  const row = (cells, s, p) => `<tr class="${s ? 'tap' : ''}" ${s ? nav(s, p) : ''}>${cells.map((c) => (Array.isArray(c) ? `<td class="${c[1]}">${c[0]}</td>` : `<td>${c}</td>`)).join('')}</tr>`;
  function chips(path, options, current) {
    return `<div class="chips">${options.map(([v, label, n]) => `<button class="chip ${String(v) === String(current) ? 'on' : ''}" data-a="set" data-v="${path}=${esc(v)}">${esc(label)}${n != null ? ` <span class="n">${n}</span>` : ''}</button>`).join('')}</div>`;
  }
  function rbtn(machine, rec, event, label, p, cls = 'outline') {
    const res = S.can(ctx(), machine, rec, event);
    if (!res.ok) return '';
    return `<button class="btn ${cls}" data-a="d_reason" data-v="${esc(JSON.stringify({ title: label, ...p }))}">${esc(label)}</button>`;
  }
  const openBtn = (s, p, label) => `<button class="btn sm outline" ${nav(s, p)}>${esc(label || T('查看', 'Open'))}</button>`;
  const note = (text) => `<div class="note-proto">${ic('alert', 14)}<span>${text}</span></div>`;
  const sec = (title, right = '') => `<div class="sec-h" style="padding:0">${title}${right}</div>`;
  function itemRows(key, items) {
    return `<div class="col" style="gap:8px;align-items:stretch">${items.map((i, k) => `<div class="row" style="gap:8px"><div class="grow">${App.input(`${key}.items.${k}.pid`, { options: prodOpts(), sm: true })}</div><div style="width:92px">${App.input(`${key}.items.${k}.qty`, { num: true, sm: true, cls: 'num' })}</div><button class="icon-btn" data-a="d_rowRm" data-v="${key}|${k}" ${items.length < 2 ? 'disabled' : ''}>${ic('x', 16)}</button></div>`).join('')}<button class="btn sm ghost" data-a="d_rowAdd" data-v="${key}" style="align-self:flex-start">${ic('plus', 15)}${T('添加产品', 'Add product')}</button></div>`;
  }

  function whStats(w) {
    const s = S.summary(w.id);
    const tasks = S.db.tasks.filter((x) => x.wh === w.id && ['assigned', 'inProgress'].includes(x.state)).length;
    const review = S.adminQueue().filter((x) => x.wh === w.id).length;
    const owed = S.unsettled(w.id);
    return { s, tasks, review, owed, owedCNY: S.totalCNY(owed) };
  }

  function actText(a) {
    const lc = M.lifecycles[a.entity];
    if (lc) {
      const x = lc.transitions.find((y) => y.event === a.action);
      return `${t(lc.title).split(' · ')[0]}：${x ? t(x.label) : a.action}`;
    }
    const map = { receipt: T('新建收货记录', 'Receipt created'), processing: T('处理完成', 'Processing done'), message: T('发送消息', 'Message sent'), warehouse: T('新建家庭仓', 'Warehouse created'), product: T('新建产品', 'Product created'), rate: T('修改汇率', 'Rate changed'), aiConnection: T('AI 连接变更', 'AI connection changed'), statement: T('结算单修改', 'Statement edited') };
    return map[a.entity] || `${a.entity} · ${a.action}`;
  }

  const DS = {};
  const DD = {};

  DS.overview = () => {
    const db = S.db;
    const all = S.summary(null);
    const q = S.adminQueue();
    const totals = {};
    db.warehouses.forEach((w) => Object.entries(S.unsettled(w.id)).forEach(([c, v]) => {
      totals[c] = (totals[c] || 0) + v;
    }));
    const openTasks = db.tasks.filter((x) => ['assigned', 'inProgress'].includes(x.state));
    const overdue = openTasks.filter((x) => x.due < Date.now()).length;
    const kpi = (icon, tone, label, value, sub) => `<div class="kpi"><div class="k">${ic(icon, 14, 2)}${esc(label)}</div><b>${value}</b><div class="sub ell">${sub}</div></div>`;
    const kpis = `<div class="kpis">${[
      kpi('box', 'accent', T('在库', 'On hand'), all.onHand, T(`${activeWhs().length} 个家庭仓`, `${activeWhs().length} home warehouses`)),
      kpi('process', 'pending', T('待处理', 'Pending'), all.pending, T('收到但还没处理', 'Received, not processed')),
      kpi('check', 'available', T('可用', 'Available'), all.available, T(`另有 ${all.allocated} 件被工单占用`, `${all.allocated} more allocated`)),
      kpi('flag', 'hold', T('待我审核', 'To review'), q.length, T('任务、申请、工单、盘点', 'Tasks, requests, orders, counts')),
      kpi('tasks', 'violet', T('进行中任务', 'Open tasks'), openTasks.length, overdue ? T(`${overdue} 个已逾期`, `${overdue} overdue`) : T('没有逾期', 'None overdue')),
      kpi('wallet', 'pending', T('未结算（折人民币）', 'Unsettled (CNY)'), money(Math.round(S.totalCNY(totals)), 'CNY'), esc(App.fmtTotals(totals))),
    ].join('')}</div>`;
    const view = UI.adminView === 'heat' ? 'heat' : 'cards';
    const toggle = App.seg('d_view', [['cards', `${ic('grid', 14)}${T('卡片', 'Cards')}`], ['heat', `${ic('table', 14)}${T('热力表', 'Heat table')}`]], view);
    const partners = card(T('合作伙伴', 'Partners'), view === 'heat' ? heatTable() : `<div class="pgrid">${partnerWhs().map(pcard).join('')}</div>`, toggle);
    const queue = card(`${T('待我审核', 'Review queue')} <span class="badge-n ${q.length ? 'red' : ''}">${q.length}</span>`, q.length ? q.map(queueItem).join('') : App.empty('check', T('都处理完了', 'All clear')));
    return { body: `${kpis}<div class="ov-grid"><div class="col" style="gap:18px;min-width:0;align-items:stretch">${partners}${activity()}</div>${queue}</div>` };
  };

  function pcard(w) {
    const u = S.user(w.user);
    const st = whStats(w);
    const stale = w.last && Date.now() - w.last > 3 * S.DAY;
    let tag = '';
    if (u.state !== 'active') tag = App.pill('user', u.state);
    else if (stale) tag = `<span class="pill hold">${T('久未活动', 'Inactive')}</span>`;
    else if (u.roles.includes('admin')) tag = `<span class="pill nodot accent">${T('我的仓', 'Mine')}</span>`;
    return `<button class="pcard" ${nav('warehouse', { id: w.id })} style="${u.state === 'deactivated' ? 'opacity:.55' : ''}">
      <div class="row">${App.avatar(w.id)}<div class="grow" style="min-width:0"><div class="bold ell">${esc(t(u.name))}</div><div class="t-xs c2 ell">${esc(w.city)}, ${esc(w.region)} · ${w.last ? App.fmtAgo(w.last) : T('还没登录', 'Never signed in')}</div></div>${tag}</div>
      <div><div class="row between" style="align-items:baseline"><span class="t-num" style="font-size:26px;font-weight:750;letter-spacing:-.02em">${st.s.onHand}</span><span class="t-xs c2">${T('件在库', 'on hand')} · ${T('可用', 'avail.')} ${st.s.available}</span></div><div class="mt-8">${App.stackBar(st.s, 'thin')}</div></div>
      <div class="row between t-xs c2"><span>${T('待处理', 'Pending')} <b class="t-num" style="color:var(--pending)">${st.s.pending}</b></span><span>${T('任务', 'Tasks')} <b class="t-num">${st.tasks}</b></span><span>${T('待审', 'Review')} <b class="t-num" style="color:${st.review ? 'var(--hold)' : 'inherit'}">${st.review}</b></span></div>
      <div class="row between t-xs"><span class="c3">${T('未结算', 'Unsettled')}</span><span class="money">${st.owedCNY ? esc(App.fmtTotals(st.owed)) : '—'}</span></div></button>`;
  }

  function heatTable() {
    const rows = partnerWhs().map((w) => ({ w, st: whStats(w) }));
    const cols = [
      ['pending', T('待处理', 'Pending'), 'pending', (r) => r.st.s.pending],
      ['available', T('可用', 'Available'), 'available', (r) => r.st.s.available],
      ['allocated', T('已占用', 'Allocated'), 'allocated', (r) => r.st.s.allocated],
      ['onHold', T('暂扣', 'On hold'), 'hold', (r) => r.st.s.onHold],
      ['tasks', T('进行中任务', 'Open tasks'), 'violet', (r) => r.st.tasks],
      ['review', T('待审', 'To review'), 'hold', (r) => r.st.review],
      ['owed', T('未结算 ¥', 'Unsettled ¥'), 'pending', (r) => Math.round(r.st.owedCNY)],
    ];
    const max = {};
    cols.forEach(([k, , , fn]) => {
      max[k] = Math.max(1, ...rows.map(fn));
    });
    const cell = (v, k) => {
      if (!v) return '<td class="c3">·</td>';
      const p = Math.round(6 + 30 * (v / max[k]));
      return `<td style="background:color-mix(in oklab, var(--accent) ${p}%, transparent)">${v}</td>`;
    };
    return `<div style="overflow-x:auto"><table class="heat"><thead><tr><th>${T('家庭仓', 'Warehouse')}</th>${cols.map((c) => `<th>${esc(c[1])}</th>`).join('')}<th>${T('最近活动', 'Last active')}</th></tr></thead><tbody>${rows.map((r) => `<tr class="tap" ${nav('warehouse', { id: r.w.id })}><td><div class="row" style="gap:8px">${App.avatar(r.w.id, 'sm')}<span class="bold">${esc(t(S.user(r.w.user).name))}</span><span class="c3 t-xs">${esc(r.w.city)}</span></div></td>${cols.map(([k, , tone, fn]) => cell(fn(r), k, tone)).join('')}<td class="t-xs c2">${r.w.last ? App.fmtAgo(r.w.last) : '—'}</td></tr>`).join('')}</tbody></table></div>
      <div class="note-proto mt-8">${ic('alert', 14)}<span>${T('颜色越深数量越多。点任意一行打开仓库详情。', 'Darker means more. Click a row to open the warehouse.')}</span></div>`;
  }

  function queueItem(x) {
    let icon = 'flag';
    let tone = 't-hold';
    let title = '';
    let sub = '';
    let acts = '';
    let self = false;
    if (x.type === 'task') {
      const k = S.find('tasks', x.id);
      self = k.assignee === 'u1';
      icon = 'tasks';
      tone = 't-pending';
      title = T('任务待审：', 'Task: ') + t(k.title);
      sub = `${App.whName(k.wh)} · ${T('数量', 'qty')} ${k.submit ? k.submit.qty : '—'} · ${rewardText(k)}`;
      acts = App.abtn(DEV, 'task', k, 'approve', T('通过', 'Approve'), 'd_taskApprove', k.id, 'success sm', 'check') + openBtn('taskReview', { id: k.id });
    } else if (x.type === 'request') {
      const r = S.find('requests', x.id);
      self = r.user === 'u1';
      icon = 'receipt';
      tone = 't-violet';
      title = (r.kind === 'reimb' ? T('报销：', 'Reimbursement: ') : T('核销：', 'Work claim: ')) + t(r.desc);
      sub = `${App.whName(r.wh)} · ${money(r.amount, r.currency)}`;
      acts = App.abtn(DEV, 'request', r, 'approve', T('按原金额通过', 'Approve as is'), 'd_reqApprove', r.id, 'success sm', 'check') + openBtn('requestReview', { id: r.id });
    } else if (x.type === 'order') {
      const o = S.find('orders', x.id);
      icon = 'truck';
      tone = 't-allocated';
      title = T('发货待确认：', 'Outbound to confirm: ') + destName(o.dest);
      sub = `${App.whName(o.wh)} · ${o.boxes.length} ${T('箱', 'box(es)')} · ${sum(o.boxes, (b) => pieces(b.items))} ${T('件', 'pcs')}`;
      acts = App.abtn(DEV, 'outboundOrder', o, 'complete', T('确认完成', 'Complete'), 'd_ordComplete', o.id, 'success sm', 'check') + openBtn('outboundDetail', { id: o.id });
    } else if (x.type === 'count') {
      const c = S.find('counts', x.id);
      icon = 'count';
      title = T('盘点有差异', 'Stock count difference');
      sub = `${App.whName(c.wh)} · ${c.items.filter((i) => i.actual !== i.expected).length} ${T('项不一致', 'item(s) differ')}`;
      acts = openBtn('countReview', { id: c.id }, T('审核', 'Review'));
    } else if (x.type === 'notice') {
      const n = S.find('notices', x.id);
      icon = 'receive';
      title = T('到货有差异：', 'Inbound difference: ') + t(n.title);
      sub = App.whName(n.wh);
      acts = App.abtn(DEV, 'inboundNotice', n, 'acknowledge', T('确认差异', 'Acknowledge'), 'd_ntcAck', n.id, 'success sm', 'check') + openBtn('receipts');
    }
    return `<div class="queue-item"><span class="tile ${tone}">${ic(icon, 18)}</span><div class="grow" style="min-width:0"><div class="bold t-sm">${esc(title)} ${selfFlag(self)}</div><div class="t-xs c2 ell">${esc(sub)} · ${App.fmtAgo(x.t)}</div><div class="q-acts">${acts}</div></div></div>`;
  }

  function activity() {
    const list = S.db.audit.filter((a) => a.action !== 'split').slice(0, 7);
    const body = `<div class="group plain">${list.map((a) => `<div class="item"><span class="tile t-neutral">${ic(a.channel === 'mcp' ? 'bot' : a.role === 'system' ? 'refresh' : 'user', 16)}</span><div class="grow" style="min-width:0"><div class="t-sm ell"><b>${esc(App.uname(a.user))}</b> · ${esc(actText(a))}</div><div class="t-xs c3">${esc(a.rec)} · ${esc(a.channel)} · ${App.fmtAgo(a.t)}</div></div>${selfFlag(a.self)}</div>`).join('')}</div>`;
    return card(T('最近动态', 'Recent activity'), body, `<button class="link" ${nav('audit')}>${T('审计日志', 'Audit log')} ›</button>`);
  }

  DS.warehouses = () => {
    const rows = partnerWhs().map((w) => {
      const u = S.user(w.user);
      const st = whStats(w);
      const sess = S.db.sessions.filter((s) => s.user === u.id && s.state === 'active').length;
      return row([
        `<div class="row" style="gap:9px">${App.avatar(w.id, 'sm')}<span class="bold">${esc(t(u.name))}</span></div>`,
        `<span class="t-sm">${esc(w.city)}, ${esc(w.region)} · ${esc(w.cc)}</span>`,
        `<span class="t-sm c2">@${esc(u.username)}</span>`,
        `${App.pill('user', u.state)}${u.roles.includes('admin') ? ` <span class="pill nodot accent">${T('管理员', 'Admin')}</span>` : ''}`,
        [st.s.onHand, 'num'],
        [st.s.pending, 'num'],
        [st.tasks, 'num'],
        [st.owedCNY ? esc(App.fmtTotals(st.owed)) : '—', 'num'],
        [sess, 'num'],
        `<span class="t-sm c2">${w.last ? App.fmtAgo(w.last) : '—'}</span>`,
      ], 'warehouse', { id: w.id });
    });
    return {
      top: `<button class="btn primary" ${nav('inviteForm')}>${ic('plus', 17)}${T('新建合作伙伴账号', 'New partner account')}</button>`,
      body: tbl([T('合作伙伴', 'Partner'), T('地区', 'Region'), T('用户名', 'Username'), T('状态', 'Status'), [T('在库', 'On hand'), 'num'], [T('待处理', 'Pending'), 'num'], [T('任务', 'Tasks'), 'num'], [T('未结算', 'Unsettled'), 'num'], [T('登录设备', 'Devices'), 'num'], T('最近活动', 'Last active')], rows)
        + note(T('一个家庭仓对应一个账号（v1）。停用账号会立刻移除它所有设备的登录和 AI 授权，数据保留。', 'One account per home warehouse (v1). Deactivating signs out every device and revokes AI access; data is kept.')),
    };
  };

  DD.warehouse = (p) => {
    const w = S.wh(p.id);
    const u = S.user(w.user);
    const st = whStats(w);
    const prods = S.db.products.map((x) => ({ x, s: S.summary(w.id, x.id) })).filter((r) => r.s.onHand);
    const sessions = S.db.sessions.filter((s) => s.user === u.id);
    const ai = S.db.ai.filter((x) => x.user === u.id);
    const hist = S.db.audit.filter((a) => a.user === u.id).slice(0, 6);
    const stats = `<div class="statgrid">${['pending', 'available', 'allocated', 'onHold'].map((k) => `<div class="stat"><b style="color:var(--${k === 'onHold' ? 'hold' : k})">${st.s[k]}</b><span>${App.stateLabel('stockLine', k)}</span></div>`).join('')}</div>`;
    const prodList = prods.length ? `<div class="group">${prods.map((r) => `<div class="item">${App.ptile(r.x.id)}<div class="grow" style="min-width:0"><div class="t-sm bold ell">${esc(t(r.x.name))}</div><div class="mt-4">${App.stackBar(r.s, 'thin')}</div></div><span class="t-num bold">${r.s.onHand}</span></div>`).join('')}</div>` : App.empty('box', T('仓里还没有货', 'No stock yet'));
    const sessList = sessions.length ? `<div class="group">${sessions.map((s) => `<div class="item"><span class="tile t-neutral">${ic(/iPhone|Android/.test(s.device) ? 'phone' : 'monitor', 16)}</span><div class="grow" style="min-width:0"><div class="t-sm bold ell">${esc(s.device)}</div><div class="t-xs c3">${App.fmtAgo(s.last)}${s.current ? T(' · 当前设备', ' · current') : ''}</div></div>${App.pill('session', s.state)}${App.abtn(DEV, 'session', s, 'revoke', T('移除', 'Revoke'), 'd_sessRevoke', s.id, 'outline xs')}</div>`).join('')}</div>` : `<div class="t-sm c3">${T('没有登录设备', 'No devices')}</div>`;
    const aiList = ai.length ? `<div class="group">${ai.map((x) => `<div class="item"><span class="tile t-violet">${ic('bot', 16)}</span><div class="grow"><div class="t-sm bold">${esc(x.client)} · ${x.access === 'readWrite' ? T('可读写', 'Read + write') : T('只读', 'Read only')}</div><div class="t-xs c3">${T('最近使用', 'Last used')} ${App.fmtAgo(x.last)}</div></div><span class="pill ${x.state === 'active' ? 'available' : ''}">${x.state === 'active' ? T('已连接', 'Connected') : T('已断开', 'Revoked')}</span></div>`).join('')}</div>` : `<div class="t-sm c3">${T('没有连接 AI 工具', 'No AI tools connected')}</div>`;
    const body = `${stats}${sec(T('各产品在库', 'Stock by product'))}${prodList}
      ${pwShown && pwShown.id === u.id ? note(T(`新密码：${pwShown.pw}。请私下发给对方（例如微信）；关闭后不再显示。`, `New password: ${pwShown.pw}. Send it privately (e.g. WeChat); it is not shown again.`)) : ''}
      ${sec(T('联系信息', 'Contact'))}${App.kv([[T('用户名', 'Username'), `@${esc(u.username)}`], [T('地址', 'Address'), esc(w.address || '—')], [T('角色', 'Roles'), u.roles.map((r) => (r === 'admin' ? T('管理员', 'Admin') : T('合作伙伴', 'Partner'))).join(' + ')], [T('未结算', 'Unsettled'), st.owedCNY ? esc(App.fmtTotals(st.owed)) : '—'], [T('最近活动', 'Last active'), w.last ? App.fmtAgo(w.last) : '—']])}
      ${sec(T('登录设备', 'Signed-in devices'))}${sessList}
      ${sec(T('AI 连接', 'AI connections'))}${aiList}
      ${sec(T('最近操作', 'Recent changes'))}${App.historyList(hist)}`;
    const foot = `<button class="btn outline" ${nav('compose', { to: u.id })}>${ic('msg', 16)}${T('发消息', 'Message')}</button>${App.abtn(DEV, 'user', u, 'resetPassword', T('设置新密码', 'Set new password'), 'd_pwReset', u.id, 'outline')}${u.id === 'u1' ? '' : App.abtn(DEV, 'user', u, 'deactivate', T('停用账号', 'Deactivate'), 'd_userAct', `deactivate|${u.id}`, 'danger') + App.abtn(DEV, 'user', u, 'reactivate', T('重新启用', 'Reactivate'), 'd_userAct', `reactivate|${u.id}`, 'success')}`;
    return { title: `${t(u.name)} · ${w.city}`, sub: `${App.pill('user', u.state)}${u.roles.includes('admin') ? `<span class="pill nodot accent">${T('管理员 + 自己的仓', 'Admin + own warehouse')}</span>` : ''}`, body, foot };
  };

  DD.inviteForm = () => {
    App.F('inv', () => ({ name: '', username: '', password: App.genPassword(), city: '', region: '', cc: 'CA', address: '' }));
    const body = `${App.field(T('称呼（别人看到的名字）', 'Alias (shown to others)'), App.input('inv.name', { ph: T('例如：陈家', 'e.g. Chen family') }))}
      ${App.field(T('用户名（用来登录，之后不能改）', 'Username (for sign-in, cannot be changed)'), App.input('inv.username', { ph: 'chen', ac: 'off' }))}
      ${App.field(T('初始密码', 'Initial password'), App.input('inv.password', { ac: 'off' }), T('已自动生成，也可以自己改，至少 8 位。', 'Generated for you; you can change it. At least 8 characters.'))}
      <div class="split">${App.field(T('城市', 'City'), App.input('inv.city', { ph: 'Toronto' }))}${App.field(T('省 / 州', 'Province / state'), App.input('inv.region', { ph: 'ON' }))}</div>
      ${App.field(T('国家', 'Country'), App.input('inv.cc', { options: [['CA', T('加拿大', 'Canada')], ['US', T('美国', 'United States')], ['CN', T('中国', 'China')]] }))}
      ${App.field(T('地址（只有管理员可见）', 'Address (admins only)'), App.input('inv.address'))}
      ${note(T('创建后把用户名和初始密码私下发给对方（例如微信），之后不再显示密码。对方第一次登录后账号变为“正常”，可以在“我的”里改密码。', 'After creating the account, send the username and initial password privately (e.g. WeChat); the password is not shown again. The account becomes active on first sign-in; they can change the password under Me.'))}`;
    return { title: T('新建合作伙伴账号', 'New partner account'), body, foot: `<button class="btn ghost" data-a="dcloseAll">${T('取消', 'Cancel')}</button><button class="btn primary" data-a="d_invite">${ic('plus', 16)}${T('创建账号', 'Create account')}</button>` };
  };

  DS.inventory = () => {
    const f = App.F('dinv', { wh: 'all', st: 'live', q: '', cols: {} });
    const live = ['pending', 'available', 'allocated', 'onHold'];
    const fields = S.db.fields.filter((x) => x.entity === 'stockLine' && x.state !== 'deleted');
    const base = S.db.lines.filter((l) => l.qty > 0 && (f.wh === 'all' || l.wh === f.wh));
    const match = (l, st) => st === 'all' || (st === 'live' ? live.includes(l.state) : l.state === st);
    const q = String(f.q || '').trim().toLowerCase();
    const list = base.filter((l) => match(l, f.st) && (!q || `${l.id} ${App.pname(l.pid)} ${S.product(l.pid).sku} ${App.whName(l.wh)}`.toLowerCase().includes(q))).sort((a, b) => b.created - a.created);
    const shown = fields.filter((x) => f.cols[x.id]);
    const states = [['live', T('在库', 'On hand')], ...Object.keys(M.lifecycles.stockLine.states).map((k) => [k, App.stateLabel('stockLine', k)]), ['all', T('全部', 'All')]];
    const s = S.summary(f.wh === 'all' ? null : f.wh);
    const tools = `<div class="toolbar"><div style="width:230px">${App.input('dinv.wh', { options: [['all', T('全部家庭仓', 'All warehouses')], ...partnerWhs().map((w) => [w.id, App.whName(w.id)])], sm: true })}</div><div class="input-wrap grow" style="max-width:320px">${ic('search', 17)}${App.input('dinv.q', { live: true, sm: true, ph: T('搜索产品、SKU、编号', 'Search product, SKU, ID') })}</div><span class="grow"></span>${App.legend(s)}</div>
      ${chips('dinv.st', states.map(([k, label]) => [k, label, sum(base.filter((l) => match(l, k)), (l) => l.qty)]), f.st)}
      ${fields.length ? `<div class="row wrap" style="gap:8px"><span class="t-xs c3">${T('显示自定义字段列：', 'Custom field columns:')}</span>${fields.map((x) => `<button class="chip toggle ${f.cols[x.id] ? 'on' : ''}" data-a="tog" data-v="dinv.cols.${x.id}" style="height:28px">${ic('sliders', 13)}${esc(t(x.label))}${x.scope !== 'global' ? ` <span class="n">${esc(S.wh(x.scope) ? S.wh(x.scope).city : '')}</span>` : ''}</button>`).join('')}</div>` : ''}`;
    const rows = list.slice(0, 120).map((l) => row([
      `<span class="t-mono t-xs">${l.id}</span>`,
      whCell(l.wh),
      prodCell(l.pid),
      [`<b>${l.qty}</b>`, 'num'],
      App.pill('stockLine', l.state),
      App.pill('stockSettlement', l.settle),
      `<span class="t-sm c2">${esc(t(App.COND[l.cond] || ''))}</span>`,
      `<span class="t-mono t-xs c2">${[l.task, l.order].filter(Boolean).join(' · ') || '—'}</span>`,
      ...shown.map((x) => `<span class="t-sm">${esc(l.cf[x.id] ?? '') || '<span class="c3">—</span>'}</span>`),
      `<span class="t-xs c3">${App.fmtAgo(l.created)}</span>`,
    ], 'lineDrawer', { id: l.id }));
    const head = [T('编号', 'ID'), T('家庭仓', 'Warehouse'), T('产品', 'Product'), [T('数量', 'Qty'), 'num'], T('实物状态', 'Status'), T('结算', 'Settlement'), T('外观', 'Condition'), T('关联', 'Linked'), ...shown.map((x) => t(x.label)), T('入库', 'Created')];
    return { body: `${tools}${tbl(head, rows, T('没有符合条件的库存', 'No matching stock'))}${list.length > 120 ? note(T(`只显示前 120 行，共 ${list.length} 行`, `Showing 120 of ${list.length}`)) : ''}` };
  };

  DD.lineDrawer = (p) => {
    const l = S.find('lines', p.id);
    if (!l) return { title: '—', body: App.empty('box', T('记录不存在', 'Not found')) };
    const f = App.F(`dl-${l.id}`, () => ({ qty: l.qty, cf: { ...l.cf } }));
    if (f.qty > l.qty) f.qty = l.qty;
    const live = !['shipped', 'disposed'].includes(l.state);
    const fields = S.fieldsFor('stockLine', l.wh, 'admin');
    const acts = live ? [
      App.abtn(DEV, 'stockLine', l, 'hold', T('暂扣', 'Put on hold'), 'd_lineAct', `hold|${l.id}`, 'outline', 'pause'),
      App.abtn(DEV, 'stockLine', l, 'releaseHold', T('解除暂扣', 'Release hold'), 'd_lineAct', `releaseHold|${l.id}`, 'outline', 'check'),
      rbtn('stockLine', l, 'dispose', T('报废', 'Dispose'), { op: 'dispose', args: { line: l.id, qty: f.qty }, key: 'note', ok: T('已报废', 'Disposed') }, 'danger'),
    ].join('') : '';
    const cfInputs = fields.map((x) => App.field(`${t(x.label)}${x.locked ? T('（已锁定）', ' (locked)') : ''}${x.scope !== 'global' ? T(' · 本仓字段', ' · warehouse field') : ''}`, x.type === 'select' ? App.input(`dl-${l.id}.cf.${x.id}`, { options: [['', '—'], ...(x.options || []).map((o) => [o, o])] }) : App.input(`dl-${l.id}.cf.${x.id}`, { num: x.type === 'number' || x.type === 'money' }))).join('');
    const body = `${App.kv([[T('家庭仓', 'Warehouse'), esc(App.whName(l.wh))], [T('产品', 'Product'), `${esc(App.pname(l.pid))} <span class="t-mono t-xs c3">${esc(S.product(l.pid).sku)}</span>`], [T('数量', 'Quantity'), `<b>${l.qty}</b>`], [T('外观', 'Condition'), esc(t(App.COND[l.cond] || ''))], [T('处理步骤', 'Steps'), l.steps && l.steps.length ? l.steps.map((s) => esc(t(App.STEPS[s]))).join('、') : '—'], [T('收货单', 'Receipt'), l.receipt ? `<span class="t-mono">${l.receipt}</span>` : '—'], [T('关联任务', 'Task'), l.task ? `<span class="t-mono">${l.task}</span>` : '—'], [T('发货工单', 'Order'), l.order ? `<span class="t-mono">${l.order}</span>` : '—'], [T('入库时间', 'Created'), App.fmtDate(l.created, true)]])}
      ${live && acts ? `${sec(T('状态操作', 'Status actions'))}${l.qty > 1 ? `<div class="row between"><span class="t-sm c2">${T('操作数量（少于全部时会拆分这一行）', 'Quantity (less than all splits the line)')}</span>${App.stepper('d_lineQty', l.id, f.qty, 1, l.qty)}</div>` : ''}<div class="btn-row">${acts}</div>` : ''}
      ${fields.length ? `${sec(T('自定义字段', 'Custom fields'))}${cfInputs}<div>${App.gbtn(DEV, T('保存字段', 'Save fields'), 'd_lineCf', l.id, 'soft sm')}</div>` : ''}
      ${sec(T('变更历史', 'Change history'))}${App.historyList(S.history('stockLine', l.id))}`;
    return { title: `${App.pname(l.pid)} × ${l.qty}`, sub: `${App.pill('stockLine', l.state)}${App.pill('stockSettlement', l.settle)}<span class="t-mono t-xs c3">${l.id}</span>`, body };
  };

  DS.counts = () => {
    const rows = S.db.counts.map((c) => {
      const diff = c.items.filter((i) => i.actual !== i.expected).length;
      return row([whCell(c.wh), `<span class="t-sm">${App.fmtDate(c.created, true)}</span>`, [c.items.length, 'num'], [diff ? `<b style="color:var(--hold)">${diff}</b>` : '0', 'num'], App.pill('stockCount', c.state), `<span class="t-sm c2 ell">${esc(c.reason || '')}</span>`], 'countReview', { id: c.id });
    });
    return { body: tbl([T('家庭仓', 'Warehouse'), T('提交时间', 'Submitted'), [T('盘点项', 'Items'), 'num'], [T('差异项', 'Differences'), 'num'], T('状态', 'Status'), T('备注', 'Note')], rows, T('还没有盘点记录', 'No counts yet')) + note(T('合作伙伴在手机上提交盘点。数量一致直接记为“无差异”；有差异的需要管理员接受（按实际数量调整）或驳回（请对方重新盘点）。', 'Partners submit counts on the phone. Matching counts close automatically; differences need an admin to accept (adjust stock) or dismiss (ask for a recount).')) };
  };

  DD.countReview = (p) => {
    const c = S.find('counts', p.id);
    const rows = c.items.map((i) => {
      const d = i.actual - i.expected;
      return `<tr><td>${prodCell(i.pid)}</td><td class="num">${i.expected}</td><td class="num"><b>${i.actual}</b></td><td class="num" style="color:${d ? 'var(--hold)' : 'var(--text-3)'};font-weight:700">${d > 0 ? `+${d}` : d}</td></tr>`;
    }).join('');
    const body = `${App.kv([[T('家庭仓', 'Warehouse'), esc(App.whName(c.wh))], [T('提交人', 'By'), esc(App.uname(c.by))], [T('时间', 'Time'), App.fmtDate(c.created, true)]])}
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>${T('产品', 'Product')}</th><th class="num">${T('系统数', 'Expected')}</th><th class="num">${T('实盘', 'Counted')}</th><th class="num">${T('差异', 'Diff')}</th></tr></thead><tbody>${rows}</tbody></table></div>
      ${c.reason ? `<div class="banner info">${ic('msg', 16)}<span>“${esc(c.reason)}”</span></div>` : ''}
      ${note(T('接受后：少了的件数按“先进先出”从库存行核减（盘亏），多出来的件数按“待处理”入库（盘盈）。', 'Accepting writes off missing units oldest-first and books extra units as pending.'))}
      ${sec(T('变更历史', 'Change history'))}${App.historyList(S.history('stockCount', c.id))}`;
    const foot = `${rbtn('stockCount', c, 'dismiss', T('驳回，请重新盘点', 'Dismiss, ask recount'), { op: 'dismissCount', args: { id: c.id }, ok: T('已驳回，已通知合作伙伴', 'Dismissed; partner notified') })}${App.abtn(DEV, 'stockCount', c, 'accept', T('接受并调整库存', 'Accept and adjust'), 'd_cntAccept', c.id, 'primary', 'check')}`;
    return { title: `${T('盘点', 'Count')} · ${App.whName(c.wh)}`, sub: App.pill('stockCount', c.state), body, foot };
  };

  DS.receipts = () => {
    const f = App.F('drc', { tab: 'notices' });
    const db = S.db;
    const tabs = App.seg('set', [['drc.tab=notices', `${T('到货预告', 'Inbound notices')} · ${db.notices.length}`], ['drc.tab=receipts', `${T('收货记录', 'Receipts')} · ${db.receipts.length}`]], `drc.tab=${f.tab}`);
    let body;
    if (f.tab === 'notices') {
      const rows = db.notices.map((n) => {
        const items = n.items.map((i, k) => {
          const got = n.actual ? n.actual[k].qty : null;
          return `<div class="t-sm">${esc(App.pname(i.pid))} × ${i.qty}${got != null && got !== i.qty ? ` <b style="color:var(--hold)">→ ${T('实收', 'got')} ${got}</b>` : ''}</div>`;
        }).join('');
        const acts = App.abtn(DEV, 'inboundNotice', n, 'acknowledge', T('确认差异', 'Acknowledge'), 'd_ntcAck', n.id, 'success xs') + App.abtn(DEV, 'inboundNotice', n, 'cancel', T('取消', 'Cancel'), 'd_ntcCancel', n.id, 'outline xs');
        return row([`<div class="bold">${esc(t(n.title))}</div><div class="t-xs c3">${T('发布', 'by')} ${esc(App.uname(n.by))} · ${App.fmtAgo(n.created)}</div>`, whCell(n.wh), items, `<span class="t-sm">${App.fmtDate(n.eta)}</span>`, App.pill('inboundNotice', n.state), `<div class="row" style="gap:6px;justify-content:flex-end">${acts}</div>`]);
      });
      body = tbl([T('标题', 'Title'), T('家庭仓', 'Warehouse'), T('货品', 'Items'), T('预计到达', 'ETA'), T('状态', 'Status'), ''], rows, T('没有到货预告', 'No inbound notices')) + note(T('到货预告用于临时转运：管理员先告诉合作伙伴“会到什么”，对方到货后逐项确认，有差异会进入审核队列。日常退货不需要预告，合作伙伴直接收货。', 'Notices are for ad-hoc transfers: tell the partner what is coming, they confirm on arrival, and differences go to the review queue. Everyday returns need no notice.'));
    } else {
      const rows = db.receipts.map((r) => row([`<span class="t-mono t-xs">${r.id}</span>`, whCell(r.wh), `<span class="pill nodot">${esc(t(App.RCV_TYPE[r.type] || ''))}</span>`, `<span class="t-sm">${esc(itemsText(r.items))}</span>`, `<span class="t-sm c2">${esc(t(App.COND[r.cond] || ''))}</span>`, `<span class="t-sm">${esc(App.uname(r.by))}</span>`, `<span class="t-mono t-xs c2">${r.notice || '—'}</span>`, `<span class="t-xs c3">${App.fmtAgo(r.t)}</span>`]));
      body = tbl([T('编号', 'ID'), T('家庭仓', 'Warehouse'), T('类型', 'Type'), T('货品', 'Items'), T('外观', 'Condition'), T('收货人', 'By'), T('预告', 'Notice'), T('时间', 'When')], rows, T('还没有收货记录', 'No receipts yet'));
    }
    return { top: `<button class="btn primary" ${nav('noticeForm')}>${ic('plus', 17)}${T('新建到货预告', 'New inbound notice')}</button>`, body: `<div class="toolbar">${tabs}</div>${body}` };
  };

  DD.noticeForm = () => {
    const f = App.F('ntc', () => ({ wh: activeWhs()[0].id, title: '', items: [{ pid: S.db.products[1].id, qty: 1 }], eta: App.isoDay(Date.now() + 2 * S.DAY) }));
    const body = `${App.field(T('发到哪个家庭仓', 'Destination warehouse'), App.input('ntc.wh', { options: whOpts() }))}
      ${App.field(T('标题', 'Title'), App.input('ntc.title', { ph: T('例如：Seattle 转运 2 箱', 'e.g. 2 boxes forwarded from Seattle') }))}
      ${App.field(T('预计到达', 'Expected arrival'), App.input('ntc.eta', { type: 'date' }))}
      <div class="field"><label>${T('预计货品', 'Expected items')}</label>${itemRows('ntc', f.items)}</div>
      ${note(T('发布后合作伙伴会收到“需处理”的站内信，首页待办里也会出现。', 'The partner gets an action message and a to-do on their home screen.'))}`;
    return { title: T('新建到货预告', 'New inbound notice'), body, foot: `<button class="btn ghost" data-a="dcloseAll">${T('取消', 'Cancel')}</button><button class="btn primary" data-a="d_ntcSave">${ic('send', 16)}${T('发布', 'Publish')}</button>` };
  };

  DS.outbound = () => {
    const f = App.F('dout', { st: 'open' });
    const states = Object.keys(M.lifecycles.outboundOrder.states);
    const match = (o, st) => st === 'all' || (st === 'open' ? ['draft', 'submitted'].includes(o.state) : o.state === st);
    const list = S.db.orders.filter((o) => match(o, f.st));
    const rows = list.map((o) => row([`<span class="t-mono t-xs">${o.id}</span>`, whCell(o.wh), `<span class="t-sm">${esc(destName(o.dest))}</span>`, [o.boxes.length, 'num'], [sum(o.boxes, (b) => pieces(b.items)), 'num'], `<span class="t-mono t-xs c2">${o.task || '—'}</span>`, `${App.pill('outboundOrder', o.state)} ${selfFlag(o.selfApproved)}`, `<span class="t-xs c3">${App.fmtAgo(o.submitted || o.created)}</span>`], 'outboundDetail', { id: o.id }));
    return { body: `${chips('dout.st', [['open', T('进行中', 'Open'), S.db.orders.filter((o) => match(o, 'open')).length], ...states.map((k) => [k, App.stateLabel('outboundOrder', k), S.db.orders.filter((o) => o.state === k).length]), ['all', T('全部', 'All'), S.db.orders.length]], f.st)}${tbl([T('编号', 'ID'), T('家庭仓', 'Warehouse'), T('目的地', 'Destination'), [T('箱数', 'Boxes'), 'num'], [T('件数', 'Pieces'), 'num'], T('任务', 'Task'), T('状态', 'Status'), T('时间', 'When')], rows, T('没有发货工单', 'No outbound orders'))}${note(T('合作伙伴提交工单时，对应件数从“可用”变成“已占用”，不能再被别的工单使用；管理员确认完成后才真正扣减库存。', 'On submit, units move from available to allocated so no other order can use them; stock is deducted only when an admin completes the order.'))}` };
  };

  DD.outboundDetail = (p) => {
    const o = S.find('orders', p.id);
    const self = S.ownerOf(o.wh) === 'u1';
    const boxes = o.boxes.length ? o.boxes.map((b, k) => `<div class="box-card"><div class="box-h"><span class="box-n">${k + 1}</span><b class="grow">${T('箱', 'Box')} ${k + 1}</b><span class="t-xs c3">${esc([b.size, b.weight].filter(Boolean).join(' · ') || T('规格未填', 'No size yet'))}</span></div>${b.items.map((i) => `<div class="row between t-sm" style="padding:4px 0"><span>${esc(App.pname(i.pid))}</span><b class="t-num">× ${i.qty}</b></div>`).join('')}</div>`).join('') : App.empty('box', T('还没有装箱', 'No boxes yet'));
    const alloc = o.alloc.length ? `<div class="row wrap" style="gap:6px">${o.alloc.map((id) => {
      const l = S.find('lines', id);
      return l ? `<span class="pill ${App.TONE_OF('stockLine', l.state)}">${l.id} · ${esc(App.pname(l.pid))} × ${l.qty}</span>` : '';
    }).join('')}</div>` : `<div class="t-sm c3">${T('还没有占用库存（草稿）', 'Nothing allocated yet (draft)')}</div>`;
    const body = `${App.kv([[T('家庭仓', 'Warehouse'), esc(App.whName(o.wh))], [T('目的地', 'Destination'), esc(destName(o.dest))], [T('承运商', 'Carrier'), esc(o.carrier || '—')], [T('物流单号', 'Tracking'), o.tracking ? `<span class="t-mono">${esc(o.tracking)}</span>` : '—'], [T('来自任务', 'From task'), o.task ? `${esc(t(S.find('tasks', o.task).title))}` : '—'], [T('创建人', 'Created by'), esc(App.uname(o.by))], [T('备注', 'Notes'), esc(o.notes || '—')]])}
      ${sec(`${T('装箱', 'Boxes')} · ${o.boxes.length} ${T('箱', 'box(es)')} · ${sum(o.boxes, (b) => pieces(b.items))} ${T('件', 'pcs')}`)}<div class="col" style="gap:10px;align-items:stretch">${boxes}</div>
      ${sec(T('占用的库存行', 'Allocated stock lines'))}${alloc}
      ${self && o.state === 'submitted' ? note(T('这是你自己仓的工单，确认完成会在审计日志里标记“自审”。', 'This is your own warehouse; completing it is flagged as self-approved in the audit log.')) : ''}
      ${App.attachments(DEV, 'outboundOrder', o.id)}
      ${sec(T('变更历史', 'Change history'))}${App.historyList(S.history('outboundOrder', o.id))}`;
    const foot = [
      App.abtn(DEV, 'outboundOrder', o, 'discard', T('丢弃草稿', 'Discard draft'), 'd_ordDiscard', o.id, 'outline'),
      App.abtn(DEV, 'outboundOrder', o, 'submit', T('代为提交', 'Submit for partner'), 'd_ordSubmit', o.id, 'outline'),
      rbtn('outboundOrder', o, 'cancel', T('取消工单', 'Cancel order'), { op: 'cancelOrder', args: { id: o.id }, ok: T('工单已取消，占用已释放', 'Cancelled; allocation released') }),
      App.abtn(DEV, 'outboundOrder', o, 'complete', T('确认完成（扣减库存）', 'Complete (deduct stock)'), 'd_ordComplete', o.id, 'primary', 'check'),
    ].join('');
    return { title: `${T('发货工单', 'Outbound order')} ${o.id}`, sub: `${App.pill('outboundOrder', o.state)}${selfFlag(o.selfApproved)}${o.rlock ? App.pill('recordLock', o.rlock) : ''}`, body, foot };
  };

  DS.tasks = () => {
    const f = App.F('dtk', { st: 'open' });
    const open = ['assigned', 'inProgress', 'submitted'];
    const match = (x, st) => st === 'all' || (st === 'open' ? open.includes(x.state) : x.state === st);
    const list = S.db.tasks.filter((x) => match(x, f.st)).sort((a, b) => (a.state === 'submitted' ? -1 : 0) - (b.state === 'submitted' ? -1 : 0) || a.due - b.due);
    const rows = list.map((x) => {
      const late = open.includes(x.state) && x.due < Date.now();
      return row([`<div class="bold ell" style="max-width:340px">${esc(t(x.title))}</div><div class="row mt-4" style="gap:6px">${catPill(x)}${x.ship ? `<span class="pill nodot">${ic('truck', 12)}${T('含发货', 'Shipping')}</span>` : ''}</div>`, whCell(x.wh), `${App.pill('task', x.state)} ${selfFlag(x.selfApproved)}`, `<span class="t-sm" style="color:${late ? 'var(--hold)' : 'inherit'}">${App.fmtAgo(x.due)}</span>`, `<span class="t-sm money">${rewardText(x)}</span>`, `<span class="t-sm c2">${esc(App.uname(x.by))}</span>`], 'taskReview', { id: x.id });
    });
    const states = Object.keys(M.lifecycles.task.states);
    return {
      top: `<button class="btn primary" ${nav('taskForm')}>${ic('plus', 17)}${T('发布任务', 'New task')}</button>`,
      body: `${chips('dtk.st', [['open', T('未完成', 'Open'), S.db.tasks.filter((x) => match(x, 'open')).length], ...states.map((k) => [k, App.stateLabel('task', k), S.db.tasks.filter((x) => x.state === k).length]), ['all', T('全部', 'All'), S.db.tasks.length]], f.st)}${tbl([T('任务', 'Task'), T('指派给', 'Assigned to'), T('状态', 'Status'), T('截止', 'Due'), T('报酬', 'Reward'), T('发布人', 'By')], rows, T('没有任务', 'No tasks'))}${note(T('任务必须指派给一个具体的家庭仓。报酬可选：无报酬、固定金额或按件计费；按件的结算数量以管理员审核时确认的为准。', 'Every task is assigned to one warehouse. Reward is optional: none, fixed, or per piece; the approved quantity decides the per-piece amount.'))}`,
    };
  };

  DD.taskForm = () => {
    const f = App.F('tkf', () => ({ wh: activeWhs()[0].id, title: '', desc: '', cat: 'paid', due: App.isoDay(Date.now() + 3 * S.DAY), rtype: 'piece', amount: '', currency: 'CNY', doc: '', ship: false, dest: 'd1', items: [{ pid: S.db.products[1].id, qty: 1 }] }));
    const body = `${App.field(T('指派给', 'Assign to'), App.input('tkf.wh', { options: whOpts() }))}
      ${App.field(T('标题', 'Title'), App.input('tkf.title', { ph: T('例如：处理 6 个 F20 面罩退货', 'e.g. Process 6 returned F20 masks') }))}
      ${App.field(T('说明', 'Description'), App.input('tkf.desc', { area: true, ph: T('要做什么、注意什么', 'What to do, what to watch for') }))}
      <div class="split">${App.field(T('类型', 'Type'), App.seg('set', [['tkf.cat=paid', T('有偿任务', 'Paid')], ['tkf.cat=small', T('小任务', 'Small')]], `tkf.cat=${f.cat}`, 'block'))}${App.field(T('截止日期', 'Due date'), App.input('tkf.due', { type: 'date' }))}</div>
      ${App.field(T('报酬（可选）', 'Reward (optional)'), App.seg('set', [['tkf.rtype=none', T('无', 'None')], ['tkf.rtype=fixed', T('固定金额', 'Fixed')], ['tkf.rtype=piece', T('按件', 'Per piece')]], `tkf.rtype=${f.rtype}`, 'block'))}
      ${f.rtype !== 'none' ? `<div class="split">${App.field(f.rtype === 'piece' ? T('每件金额', 'Amount per piece') : T('金额', 'Amount'), App.input('tkf.amount', { num: true, ph: '0' }))}${App.field(T('币种', 'Currency'), App.input('tkf.currency', { options: CUR }))}</div>` : ''}
      ${App.field(T('参考文档链接', 'Reference document URL'), App.input('tkf.doc', { ph: T('外部 URL', 'External URL') }))}
      <div class="item tap" data-a="tog" data-v="tkf.ship" style="padding:10px 0"><span class="check ${f.ship ? 'on' : ''}">${ic('check', 15, 2.6)}</span><div class="grow"><div class="bold t-sm">${T('这个任务包含发货', 'This task includes shipping')}</div><div class="t-xs c2">${T('合作伙伴可以一键从任务生成发货工单', 'The partner can generate an outbound order from it')}</div></div></div>
      ${f.ship ? `${App.field(T('发往', 'Ship to'), App.input('tkf.dest', { options: S.db.dests.map((d) => [d.id, t(d.name)]) }))}<div class="field"><label>${T('发哪些货', 'Items to ship')}</label>${itemRows('tkf', f.items)}</div>` : ''}`;
    return { title: T('发布任务', 'New task'), body, foot: `<button class="btn ghost" data-a="dcloseAll">${T('取消', 'Cancel')}</button><button class="btn primary" data-a="d_taskSave">${ic('send', 16)}${T('发布并通知', 'Publish and notify')}</button>` };
  };

  DD.taskReview = (p) => {
    const k = S.find('tasks', p.id);
    const self = k.assignee === 'u1';
    const processed = S.db.processing.filter((x) => x.task === k.id).reduce((acc, x) => acc + x.qty, 0);
    const orders = S.db.orders.filter((o) => o.task === k.id);
    let approve = '';
    if (k.state === 'submitted') {
      const f = App.F(`tr-${k.id}`, () => ({ qty: (k.submit && k.submit.qty) || 0 }));
      const amount = k.reward.type === 'piece' ? k.reward.unit * f.qty : k.reward.type === 'fixed' ? k.reward.amount : 0;
      approve = `${sec(T('审核', 'Review'))}<div class="card flat"><div class="row between"><div><div class="bold t-sm">${T('确认数量', 'Approved quantity')}</div><div class="t-xs c2">${T('合作伙伴填写', 'Partner reported')} ${k.submit ? k.submit.qty : 0}${processed ? T(` · 系统记录处理 ${processed} 件`, ` · ${processed} processed in system`) : ''}</div></div>${k.reward.type === 'piece' ? App.stepper('d_tqStep', k.id, f.qty, 0, null) : `<b class="t-num">${f.qty}</b>`}</div><div class="divider" style="margin:12px 0"></div><div class="row between"><span class="t-sm c2">${T('通过后生成结算行', 'Settlement line on approval')}</span><b class="money">${amount ? money(amount, k.reward.currency) : T('无报酬', 'No reward')}</b></div></div>
        ${self ? note(T('这是指派给你自己仓的任务。你可以自己审核，审计日志会标记“自审”，另一位管理员能看到。', 'This task is for your own warehouse. You may approve it; the audit log flags it as self-approved for the other admins.')) : ''}`;
    }
    const body = `${App.kv([[T('指派给', 'Assigned to'), esc(App.whName(k.wh))], [T('类型', 'Type'), catPill(k)], [T('截止', 'Due'), `${App.fmtDate(k.due)} · ${App.fmtAgo(k.due)}`], [T('报酬', 'Reward'), `<span class="money">${rewardText(k)}</span>`], [T('发布人', 'By'), esc(App.uname(k.by))], [T('参考文档', 'Docs'), k.docs.length ? k.docs.map((d) => `<a class="link" href="${esc(S.externalUrl(d.url))}" target="_blank" rel="noopener">${ic('link', 13)} ${esc(t(d.title))}</a>`).join('<br>') : '—']])}
      ${t(k.desc) ? `<div class="card flat t-sm">${esc(t(k.desc))}</div>` : ''}
      ${k.ship ? `${sec(T('发货要求', 'Shipping'))}<div class="t-sm">${esc(destName(k.ship.dest))} · ${esc(itemsText(k.ship.items))}</div>${orders.length ? `<div class="row wrap" style="gap:6px">${orders.map((o) => `<span class="pill ${App.TONE_OF('outboundOrder', o.state)}">${o.id} · ${App.stateLabel('outboundOrder', o.state)}</span>`).join('')}</div>` : `<div class="t-xs c3">${T('合作伙伴还没生成工单', 'No order generated yet')}</div>`}` : ''}
      ${k.submit ? `${sec(T('合作伙伴提交', 'Partner submission'))}${App.kv([[T('数量', 'Quantity'), `<b>${k.submit.qty}</b>`], [T('说明', 'Notes'), esc(t(k.submit.notes) || '—')], [T('链接', 'Link'), k.submit.link ? `<a class="link" href="${esc(S.externalUrl(k.submit.link))}" target="_blank" rel="noopener">${esc(k.submit.link)}</a>` : '—'], [T('提交时间', 'Submitted'), App.fmtDate(k.submit.t, true)]])}` : ''}
      ${k.rejectReason && k.state === 'inProgress' ? `<div class="banner warn">${ic('alert', 16)}<span>${T('上次驳回：', 'Last rejection: ')}“${esc(k.rejectReason)}”</span></div>` : ''}
      ${approve}
      ${App.attachments(DEV, 'task', k.id)}
      ${sec(T('变更历史', 'Change history'))}${App.historyList(S.history('task', k.id))}`;
    const foot = [
      rbtn('task', k, 'cancel', T('取消任务', 'Cancel task'), { op: 'cancelTask', args: { id: k.id }, ok: T('任务已取消', 'Task cancelled') }, 'ghost'),
      rbtn('task', k, 'reject', T('驳回重做', 'Reject'), { op: 'rejectTask', args: { id: k.id }, ok: T('已驳回，合作伙伴会收到原因', 'Rejected; partner sees the reason') }),
      App.abtn(DEV, 'task', k, 'approve', T('通过', 'Approve'), 'd_taskApprove', k.id, 'primary', 'check'),
    ].join('');
    return { title: t(k.title), sub: `${App.pill('task', k.state)}${catPill(k)}${selfFlag(k.selfApproved)}`, body, foot };
  };

  DS.requests = () => {
    const f = App.F('drq', { st: 'submitted' });
    const states = Object.keys(M.lifecycles.request.states);
    const list = S.db.requests.filter((r) => f.st === 'all' || r.state === f.st);
    const rows = list.map((r) => row([`<span class="pill nodot ${r.kind === 'reimb' ? 'violet' : 'allocated'}">${r.kind === 'reimb' ? T('报销', 'Reimbursement') : T('核销', 'Work claim')}</span>`, `<div class="ell" style="max-width:300px">${esc(t(r.desc))}</div>`, whCell(r.wh), [`<span class="money">${money(r.approved ?? r.amount, r.currency)}</span>${r.approved != null && r.approved !== r.amount ? `<div class="t-xs c3">${T('原', 'was')} ${money(r.amount, r.currency)}</div>` : ''}`, 'num'], `${App.pill('request', r.state)} ${selfFlag(r.selfApproved)}`, `<span class="t-xs c3">${App.fmtAgo(r.created)}</span>`], 'requestReview', { id: r.id }));
    return { body: `${chips('drq.st', [...states.map((k) => [k, App.stateLabel('request', k), S.db.requests.filter((r) => r.state === k).length]), ['all', T('全部', 'All'), S.db.requests.length]], f.st)}${tbl([T('类型', 'Type'), T('说明', 'Description'), T('家庭仓', 'Warehouse'), [T('金额', 'Amount'), 'num'], T('状态', 'Status'), T('提交', 'Submitted')], rows, T('没有申请', 'No requests'))}${note(T('报销 = 合作伙伴自己垫钱买了耗材；核销 = 做了没有提前发布任务的工作，申请补报酬。通过后都会生成结算行。', 'Reimbursement = the partner paid for supplies; work claim = work done without a task. Both create a settlement line when approved.'))}` };
  };

  DD.requestReview = (p) => {
    const r = S.find('requests', p.id);
    const f = App.F(`rq-${r.id}`, () => ({ amount: r.amount }));
    const body = `${App.kv([[T('类型', 'Type'), r.kind === 'reimb' ? T('报销', 'Reimbursement') : T('核销', 'Work claim')], [T('家庭仓', 'Warehouse'), esc(App.whName(r.wh))], [T('申请金额', 'Requested'), `<span class="money">${money(r.amount, r.currency)}</span>`], r.approved != null ? [T('批准金额', 'Approved'), `<b class="money">${money(r.approved, r.currency)}</b>`] : null, [T('发生日期', 'Date'), App.fmtDate(r.date)], [T('关联任务', 'Task'), r.task ? esc(t(S.find('tasks', r.task).title)) : '—']])}
      <div class="card flat t-sm">${esc(t(r.desc))}</div>
      ${r.state === 'submitted' ? `${sec(T('审核', 'Review'))}<div class="split">${App.field(T('批准金额（可调整）', 'Approved amount (adjustable)'), App.input(`rq-${r.id}.amount`, { num: true }))}${App.field(T('币种', 'Currency'), `<div class="input" style="display:flex;align-items:center">${r.currency}</div>`)}</div>${Number(f.amount) !== r.amount ? note(T('金额和申请不同，审计日志会记录调整前后。', 'Differs from the request; the audit log records the change.')) : ''}` : ''}
      ${r.rejectReason ? `<div class="banner bad">${ic('alert', 16)}<span>“${esc(r.rejectReason)}”</span></div>` : ''}
      ${App.attachments(DEV, 'request', r.id)}
      ${sec(T('变更历史', 'Change history'))}${App.historyList(S.history('request', r.id))}`;
    const foot = `${rbtn('request', r, 'reject', T('驳回', 'Reject'), { op: 'rejectRequest', args: { id: r.id }, ok: T('已驳回', 'Rejected') })}${App.abtn(DEV, 'request', r, 'approve', T('通过', 'Approve'), 'd_reqApprove', `${r.id}|form`, 'primary', 'check')}`;
    return { title: t(r.desc), sub: `${App.pill('request', r.state)}${selfFlag(r.selfApproved)}${r.rlock ? App.pill('recordLock', r.rlock) : ''}`, body, foot };
  };

  DS.settlement = () => {
    const db = S.db;
    const owing = partnerWhs().filter((w) => db.stl.some((l) => l.wh === w.id && l.state === 'unsettled'));
    const owingHtml = owing.length ? `<div class="pgrid">${owing.map((w) => {
      const lines = db.stl.filter((l) => l.wh === w.id && l.state === 'unsettled');
      const tot = S.unsettled(w.id);
      return `<div class="pcard" style="cursor:default"><div class="row">${App.avatar(w.id)}<div class="grow" style="min-width:0"><div class="bold ell">${esc(App.whName(w.id))}</div><div class="t-xs c2">${lines.length} ${T('笔未结算', 'unsettled line(s)')}</div></div></div><div><div class="money" style="font-size:20px">${esc(App.fmtTotals(tot))}</div><div class="t-xs c3">≈ ${money(Math.round(S.totalCNY(tot)), 'CNY')}</div></div><button class="btn sm primary" ${nav('statementForm', { wh: w.id })}>${ic('receipt', 15)}${T('开结算单', 'Issue statement')}</button></div>`;
    }).join('')}</div>` : App.empty('check', T('没有未结算的项目', 'Nothing to settle'));
    App.F('adj', () => ({ wh: activeWhs()[0].id, title: '', amount: '', currency: 'CNY' }));
    const adj = `<div class="toolbar"><div style="width:220px">${App.input('adj.wh', { options: whOpts(), sm: true })}</div><div class="grow">${App.input('adj.title', { sm: true, ph: T('说明，例如：上月运费补贴', 'Description, e.g. shipping allowance') })}</div><div style="width:110px">${App.input('adj.amount', { num: true, sm: true, cls: 'num', ph: T('金额（可负）', 'Amount (±)') })}</div><div style="width:100px">${App.input('adj.currency', { options: CUR, sm: true })}</div><button class="btn sm soft" data-a="d_adjSave">${ic('plus', 15)}${T('添加调整项', 'Add adjustment')}</button></div>${note(T('调整项用于补贴或扣款（负数），和任务、申请生成的结算行一起进入结算单。', 'Adjustments cover allowances or deductions (negative) and go on statements like other lines.'))}`;
    const rows = db.statements.map((st) => row([`<span class="t-mono t-xs">${st.id}</span>`, whCell(st.wh), [`<span class="money">${esc(App.fmtTotals(st.totals))}</span>`, 'num'], [st.lines.length, 'num'], `${App.pill('statement', st.state)}${st.rlock ? ` ${App.pill('recordLock', st.rlock)}` : ''}`, `<span class="t-sm c2">${st.paid ? `${esc(st.paid.method)} ${esc(st.paid.ref || '')}` : '—'}</span>`, `<span class="t-xs c3">${App.fmtAgo(st.created)}</span>`], 'statement', { id: st.id }));
    return { body: `${card(T('待结算', 'To settle'), owingHtml)}${card(T('手动调整', 'Manual adjustment'), adj)}${card(T('结算单', 'Statements'), tbl([T('编号', 'ID'), T('家庭仓', 'Warehouse'), [T('金额', 'Total'), 'num'], [T('笔数', 'Lines'), 'num'], T('状态', 'Status'), T('付款', 'Payment'), T('开具', 'Issued')], rows, T('还没有结算单', 'No statements yet')))}${note(T('没有固定结算周期，按需开单。系统只记账不付款：多币种分别合计，折算人民币仅供统计，汇率在“设置 · 汇率”里维护。', 'No fixed cycle; issue when needed. The system records but never pays: currencies are totalled separately, CNY equivalents are for stats only (see Settings · Exchange rates).'))}` };
  };

  DD.statementForm = (p) => {
    const lines = S.db.stl.filter((l) => l.wh === p.wh && l.state === 'unsettled');
    const key = `sf-${p.wh}`;
    const f = App.F(key, () => ({ sel: Object.fromEntries(lines.map((l) => [l.id, true])), note: '' }));
    const chosen = lines.filter((l) => f.sel[l.id]);
    const totals = {};
    chosen.forEach((l) => {
      totals[l.currency] = (totals[l.currency] || 0) + l.amount;
    });
    const list = lines.length ? `<div class="group">${lines.map((l) => `<div class="item tap" data-a="tog" data-v="${key}.sel.${l.id}"><span class="check ${f.sel[l.id] ? 'on' : ''}">${ic('check', 15, 2.6)}</span><div class="grow" style="min-width:0"><div class="t-sm bold ell">${esc(t(l.title))}</div><div class="t-xs c3">${l.src === 'task' ? T('任务', 'Task') : l.src === 'request' ? T('申请', 'Request') : T('调整', 'Adjustment')} · ${App.fmtAgo(l.created)} ${selfFlag(l.self)}</div></div><b class="money">${money(l.amount, l.currency)}</b></div>`).join('')}</div>` : App.empty('check', T('没有未结算的项目', 'Nothing to settle'));
    const body = `${list}<div class="card flat"><div class="row between"><span class="c2">${T('已选', 'Selected')} ${chosen.length} / ${lines.length}</span><b class="money" style="font-size:18px">${esc(App.fmtTotals(totals))}</b></div><div class="t-xs c3 tr mt-4">≈ ${money(Math.round(S.totalCNY(totals)), 'CNY')}</div></div>${App.field(T('备注（合作伙伴可见）', 'Note (visible to partner)'), App.input(`${key}.note`, { ph: T('例如：11 月上半月', 'e.g. first half of November') }))}`;
    return { title: `${T('开结算单', 'Issue statement')} · ${App.whName(p.wh)}`, body, foot: `<button class="btn ghost" data-a="dcloseAll">${T('取消', 'Cancel')}</button><button class="btn primary" data-a="d_stlIssue" data-v="${p.wh}" ${chosen.length ? '' : 'disabled'}>${ic('receipt', 16)}${T('开具', 'Issue')}</button>` };
  };

  DD.statement = (p) => {
    const st = S.find('statements', p.id);
    const lines = st.lines.map((id) => S.find('stl', id)).filter(Boolean);
    const hist = [...S.history('statement', st.id), ...S.history('recordLock', st.id)].sort((a, b) => b.t - a.t);
    let pay = '';
    if (st.state === 'issued') {
      App.F(`stp-${st.id}`, { method: PAY[0], ref: '' });
      pay = `${sec(T('登记付款（线下已付，这里只记录）', 'Record payment (paid offline; recorded here)'))}<div class="split">${App.field(T('方式', 'Method'), App.input(`stp-${st.id}.method`, { options: PAY.map((x) => [x, x]) }))}${App.field(T('流水号 / 备注', 'Reference'), App.input(`stp-${st.id}.ref`, { ph: 'WX-0000' }))}</div>`;
    } else if (st.paid) {
      pay = `${sec(T('付款信息', 'Payment'))}${App.kv([[T('方式', 'Method'), esc(st.paid.method)], [T('流水号', 'Reference'), esc(st.paid.ref || '—')], [T('时间', 'When'), App.fmtDate(st.paid.t, true)]])}`;
      if (st.rlock === 'unlocked') {
        App.F(`ste-${st.id}`, () => ({ method: st.paid.method, ref: st.paid.ref }));
        pay += `<div class="card flat"><div class="bold t-sm">${T('临时解锁中：修改付款信息', 'Unlocked: edit payment')}</div><div class="split mt-8">${App.field(T('方式', 'Method'), App.input(`ste-${st.id}.method`, { options: PAY.map((x) => [x, x]) }))}${App.field(T('流水号', 'Reference'), App.input(`ste-${st.id}.ref`))}</div><div class="btn-row mt-8"><button class="btn sm primary" data-a="d_stEdit" data-v="${st.id}">${T('保存并重新锁定', 'Save and relock')}</button>${App.abtn(DEV, 'recordLock', st, 'relock', T('不改了，锁回', 'Relock without changes'), 'd_stRelock', st.id, 'sm ghost')}</div></div>`;
      } else if (st.rlock === 'locked') {
        pay += note(T('已付款的结算单自动锁定，防止误改。确实需要修改时，点“解锁修改”并填写原因。', 'Paid statements lock automatically. To change one, unlock it with a reason.'));
      }
    }
    const body = `${App.kv([[T('家庭仓', 'Warehouse'), esc(App.whName(st.wh))], [T('开具', 'Issued'), `${App.fmtDate(st.created, true)}${st.by ? ` · ${esc(App.uname(st.by))}` : ''}`], [T('合计', 'Total'), `<b class="money">${esc(App.fmtTotals(st.totals))}</b>`], [T('折人民币', 'In CNY'), `≈ ${money(Math.round(S.totalCNY(st.totals)), 'CNY')}`], [T('备注', 'Note'), esc(st.note || '—')]])}
      ${sec(`${T('结算行', 'Lines')} · ${lines.length}`)}<div class="group">${lines.map((l) => `<div class="item"><div class="grow" style="min-width:0"><div class="t-sm bold ell">${esc(t(l.title))}</div><div class="mt-4">${App.pill('settlementLine', l.state)}</div></div><b class="money">${money(l.amount, l.currency)}</b></div>`).join('')}</div>
      ${pay}
      ${sec(T('变更历史', 'Change history'))}${App.historyList(hist)}`;
    const foot = [
      rbtn('statement', st, 'void', T('作废', 'Void'), { op: 'voidStatement', args: { id: st.id }, ok: T('已作废，结算行退回未结算', 'Voided; lines returned to unsettled') }, 'ghost'),
      rbtn('recordLock', st, 'unlock', T('解锁修改', 'Unlock to edit'), { op: 'unlockRecord', args: { list: 'statements', id: st.id }, ok: T('已临时解锁', 'Unlocked'), hint: T('终态记录默认锁定。解锁原因会写进审计日志，改完会自动重新锁定。', 'Final records are locked. The reason goes to the audit log; it relocks after the edit.') }),
      App.abtn(DEV, 'statement', st, 'markPaid', T('标记已付款', 'Mark paid'), 'd_stPaid', st.id, 'primary', 'check'),
    ].join('');
    return { title: `${T('结算单', 'Statement')} ${st.id}`, sub: `${App.pill('statement', st.state)}${st.rlock ? App.pill('recordLock', st.rlock) : ''}`, body, foot };
  };

  DS.messages = () => {
    const list = S.inbox('u1').slice(0, 60);
    const unread = S.unread('u1');
    const items = list.length ? `<div class="group plain">${list.map((m) => `<button class="item tap ${m.state === 'unread' ? 'unread' : ''}" data-a="d_msgOpen" data-v="${m.id}" style="width:100%;text-align:left"><span class="tile ${m.level === 'action' ? 't-pending' : 't-neutral'}">${ic(m.level === 'action' ? 'flag' : 'msg', 17)}</span><div class="grow" style="min-width:0"><div class="bold t-sm ell">${esc(t(m.title))}${m.count > 1 ? ` <span class="badge-n">×${m.count}</span>` : ''}</div><div class="t-xs c3 ell">${esc(App.uname(m.from))} · ${App.fmtAgo(m.t)}${m.body ? ` · “${esc(m.body)}”` : ''}</div></div>${App.pill('message', m.state)}${m.link ? ic('chevR', 16) : ''}</button>`).join('')}</div>` : App.empty('msg', T('没有消息', 'No messages'));
    const rules = [
      [T('发布任务、到货预告、驳回、请重新盘点', 'Task, inbound notice, rejection, recount'), T('对应合作伙伴', 'That partner'), T('需处理', 'Action')],
      [T('任务提交、报销/核销、工单提交、盘点差异、到货差异', 'Task submitted, request, order submitted, count or inbound difference'), T('全部管理员', 'All admins'), T('需处理', 'Action')],
      [T('审核通过、结算单开具/付款、工单完成', 'Approved, statement issued/paid, order completed'), T('对应合作伙伴', 'That partner'), T('通知', 'Info')],
      [T('合作伙伴新建/改名/删除自定义字段', 'Partner creates/renames/deletes a custom field'), T('全部管理员', 'All admins'), T('通知', 'Info')],
    ];
    const rulesHtml = `<table class="tbl"><thead><tr><th>${T('什么时候', 'When')}</th><th>${T('发给谁', 'Who')}</th><th>${T('类型', 'Type')}</th></tr></thead><tbody>${rules.map((r) => `<tr><td class="t-sm">${r[0]}</td><td class="t-sm">${r[1]}</td><td><span class="pill ${r[2] === T('需处理', 'Action') ? 'pending' : ''}">${r[2]}</span></td></tr>`).join('')}</tbody></table>
      <div class="col mt-12" style="gap:6px;align-items:stretch">${note(T('不通知操作者本人；5 分钟内同一件事的消息合并成一条（显示 ×N）。', 'The actor is never notified; repeats within 5 minutes merge into one (×N).'))}${note(T('“需处理”的消息在相关操作完成后自动变成“已处理”。', 'Action messages turn “done” automatically when the related action is completed.'))}${note(T('Codex 可以通过 MCP 读取未读消息并定时汇总（v1 只有站内信，不发邮件/推送）。', 'Codex can read unread messages over MCP on a schedule (v1 is in-app only, no email/push).'))}</div>`;
    return {
      top: `${unread ? `<button class="btn ghost" data-a="d_msgAll">${ic('check', 16)}${T('全部已读', 'Mark all read')}</button>` : ''}<button class="btn primary" ${nav('compose')}>${ic('send', 16)}${T('写消息 / 广播', 'Compose')}</button>`,
      body: `<div class="ov-grid"><div class="card" style="padding:8px 12px">${items}</div>${card(T('通知规则', 'Notification rules'), rulesHtml)}</div>`,
    };
  };

  DD.compose = (p) => {
    const key = `dcmp-${p.to || 'all'}`;
    App.F(key, { to: p.to || 'all', title: '', body: '' });
    const to = [['all', T('全部合作伙伴（广播）', 'All partners (broadcast)')], ...S.db.users.filter((u) => u.roles.includes('partner') && u.id !== 'u1' && u.state === 'active').map((u) => [u.id, t(u.name)]), ...S.db.users.filter((u) => u.roles.includes('admin') && u.id !== 'u1').map((u) => [u.id, `${t(u.name)} · ${T('管理员', 'admin')}`])];
    const body = `${App.field(T('发给', 'To'), App.input(`${key}.to`, { options: to }))}${App.field(T('标题', 'Subject'), App.input(`${key}.title`, { ph: T('例如：本周五起只收上午送货', 'e.g. Morning deliveries only from Friday') }))}${App.field(T('内容（可选）', 'Body (optional)'), App.input(`${key}.body`, { area: true }))}${note(T('站内信会出现在对方手机的铃铛和“我的 · 站内信”里。', 'Shows up under the bell and in Me · Messages on their phone.'))}`;
    return { title: T('写消息', 'New message'), body, foot: `<button class="btn ghost" data-a="dcloseAll">${T('取消', 'Cancel')}</button><button class="btn primary" data-a="d_cmpSend" data-v="${key}">${ic('send', 16)}${T('发送', 'Send')}</button>` };
  };

  DS.audit = () => {
    const f = App.F('aud', { q: '' });
    const q = String(f.q || '').trim().toLowerCase();
    const list = S.db.audit.filter((a) => !q || [a.rec, a.entity, a.action, App.uname(a.user), a.note, a.channel, a.from, a.to].join(' ').toLowerCase().includes(q)).slice(0, 200);
    const rows = list.map((a) => row([
      `<span class="t-xs c2">${App.fmtDate(a.t, true)}</span>`,
      `<span class="t-sm">${esc(App.uname(a.user))}</span> <span class="t-xs c3">${esc(a.role)}</span>`,
      `<span class="pill nodot ${a.channel === 'mcp' ? 'violet' : ''}">${esc(a.channel)}${a.replay ? ' · sync' : ''}</span>`,
      `<span class="t-sm">${esc(t(M.lifecycles[a.entity] ? M.lifecycles[a.entity].title : a.entity).split(' · ')[0])}</span> <span class="t-mono t-xs c3">${esc(a.rec)}</span>`,
      `<span class="t-mono t-xs">${esc(a.action)}</span>`,
      `<span class="t-xs">${a.from || a.to ? `${esc(a.from === '[*]' ? T('新建', 'new') : a.from || '')} → ${esc(a.to || '')}` : ''}</span>`,
      `<span class="t-xs c2">${esc(a.note || '')}${a.changes ? a.changes.map((c) => `${esc(c.field)}: ${esc(c.old)} → ${esc(c.new)}`).join('; ') : ''}</span> ${selfFlag(a.self)}`,
    ]));
    return { body: `<div class="toolbar"><div class="input-wrap" style="width:360px">${ic('search', 17)}${App.input('aud.q', { live: true, sm: true, ph: T('搜索记录编号、人、操作、原因…', 'Search record, person, action, reason…') })}</div><span class="t-sm c3">${list.length} ${T('条', 'entries')}</span></div>${tbl([T('时间', 'Time'), T('谁', 'Who'), T('渠道', 'Channel'), T('记录', 'Record'), T('操作', 'Action'), T('状态变化', 'State'), T('原因 / 改动', 'Reason / changes')], rows, T('没有匹配的记录', 'No matching entries'))}${note(T('审计日志只追加不修改；AI 通过 MCP 做的操作渠道显示为 mcp。', 'Append-only; changes made by AI over MCP show channel “mcp”.'))}` };
  };

  DS.settingsFields = () => {
    const list = S.db.fields.filter((x) => x.state !== 'deleted');
    const rows = list.map((x) => row([
      `<div class="bold">${esc(t(x.label))}</div><div class="t-xs c3">${T('创建人', 'by')} ${esc(App.uname(x.by))}</div>`,
      x.scope === 'global' ? `<span class="pill allocated">${T('全部仓', 'All warehouses')}</span>` : `<div class="row" style="gap:6px">${App.avatar(x.scope, 'sm')}<span class="t-sm">${esc(App.whName(x.scope))}</span></div>`,
      `<span class="t-sm">${esc(t(ENTITY[x.entity] || x.entity))}</span>`,
      `<span class="t-sm c2">${esc(t(FTYPE[x.type] || x.type))}${x.options && x.options.length ? ` · ${x.options.length}` : ''}</span>`,
      `<span class="t-sm c2">${esc(t(FVIS[x.vis] || x.vis))}</span>`,
      x.locked ? `<span class="pill neutral">${ic('lock', 12)}${T('已锁定', 'Locked')}</span>` : `<span class="t-xs c3">${T('未锁定', 'Unlocked')}</span>`,
      `<div class="row" style="gap:6px;justify-content:flex-end">${App.abtn(DEV, 'customField', x, 'globalize', T('应用到全部仓', 'Apply to all'), 'd_fldGlobal', x.id, 'outline xs')}${x.locked ? App.abtn(DEV, 'customField', x, 'unlock', T('解锁', 'Unlock'), 'd_fldLock', `${x.id}|0`, 'outline xs') : App.abtn(DEV, 'customField', x, 'lock', T('锁定', 'Lock'), 'd_fldLock', `${x.id}|1`, 'outline xs')}${App.abtn(DEV, 'customField', x, 'deleteGlobal', T('删除', 'Delete'), 'd_fldDel', x.id, 'danger xs')}</div>`,
    ]));
    return {
      top: `<button class="btn primary" ${nav('fieldForm')}>${ic('plus', 17)}${T('新建全局字段', 'New global field')}</button>`,
      body: `${tbl([T('字段', 'Field'), T('适用范围', 'Scope'), T('加在', 'On'), T('类型', 'Type'), T('可见性', 'Visibility'), T('锁定', 'Lock'), ''], rows)}
        <div class="col" style="gap:6px;align-items:stretch">${note(T('这是 ERP 保持灵活的折中办法：不改代码也能加字段。合作伙伴加的字段只作用于自己的仓，管理员可以一键“应用到全部仓”。', 'This keeps the ERP flexible without code changes: partners add fields for their own warehouse; admins can apply them to all.'))}${note(T('锁定后合作伙伴不能改名或删除（可以不填）。每次合作伙伴改动字段，管理员都会收到站内信。', 'Locked fields cannot be renamed or deleted by partners (they may stay empty). Admins get a message on every partner change.'))}${note(T('“仅管理员可见”的字段（例如采购成本）不会发给合作伙伴，也不会出现在他们的 AI 工具里。', 'Admin-only fields (e.g. unit cost) are never sent to partners or their AI tools.'))}</div>`,
    };
  };

  DD.fieldForm = () => {
    const f = App.F('dfld', { label: '', labelEn: '', entity: 'stockLine', type: 'text', options: '', vis: 'edit' });
    const body = `<div class="split">${App.field(T('字段名（中文）', 'Name (Chinese)'), App.input('dfld.label', { ph: T('例如：序列号', 'e.g. Serial number') }))}${App.field(T('字段名（英文）', 'Name (English)'), App.input('dfld.labelEn', { ph: 'Serial number' }))}</div>
      ${App.field(T('加在哪类记录上', 'Applies to'), App.input('dfld.entity', { options: Object.entries(ENTITY).map(([k, v]) => [k, t(v)]) }))}
      ${App.field(T('类型', 'Type'), App.input('dfld.type', { options: Object.entries(FTYPE).map(([k, v]) => [k, t(v)]) }))}
      ${f.type === 'select' ? App.field(T('选项（逗号分隔）', 'Options (comma separated)'), App.input('dfld.options', { ph: 'A, B, C' })) : ''}
      ${App.field(T('谁能看到', 'Visibility'), App.input('dfld.vis', { options: Object.entries(FVIS).map(([k, v]) => [k, t(v)]) }))}
      ${note(T('全局字段对所有家庭仓生效。序列号这类“通常不需要”的信息适合做成可选字段。', 'Global fields apply to every warehouse. Optional info such as serial numbers fits well here.'))}`;
    return { title: T('新建全局字段', 'New global field'), body, foot: `<button class="btn ghost" data-a="dcloseAll">${T('取消', 'Cancel')}</button><button class="btn primary" data-a="d_fldSave">${T('创建', 'Create')}</button>` };
  };

  DS.settingsProducts = () => {
    App.F('prod', { sku: '', name: '', nameEn: '', brand: '', cat: 'mask' });
    const rows = S.db.products.map((p) => {
      const s = S.summary(null, p.id);
      const c = App.CAT[p.cat] || App.CAT.accessory;
      return row([prodCell(p.id), `<span class="pill nodot ${c.tone}">${esc(t(c.label))}</span>`, `<span class="t-sm c2">${esc(p.brand)}</span>`, [s.onHand, 'num'], [s.pending, 'num'], [s.available, 'num']]);
    });
    const add = `<div class="toolbar"><div style="width:130px">${App.input('prod.sku', { sm: true, ph: 'SKU' })}</div><div class="grow">${App.input('prod.name', { sm: true, ph: T('名称（中文）', 'Name (Chinese)') })}</div><div class="grow">${App.input('prod.nameEn', { sm: true, ph: T('名称（英文）', 'Name (English)') })}</div><div style="width:130px">${App.input('prod.brand', { sm: true, ph: T('品牌', 'Brand') })}</div><div style="width:130px">${App.input('prod.cat', { sm: true, options: Object.entries(App.CAT).map(([k, v]) => [k, t(v.label)]) })}</div><button class="btn sm primary" data-a="d_prodSave">${ic('plus', 15)}${T('添加', 'Add')}</button></div>`;
    return { body: `${card(T('添加产品', 'Add product'), add)}${tbl([T('产品', 'Product'), T('类别', 'Category'), T('品牌', 'Brand'), [T('在库', 'On hand'), 'num'], [T('待处理', 'Pending'), 'num'], [T('可用', 'Available'), 'num']], rows)}${note(T('产品目录由管理员维护，合作伙伴收货时从这里选。可在任务中添加规格图与 SOP 的外部链接。', 'Admins maintain the catalog; partners pick from it when receiving. Add external URLs for specifications and SOPs to tasks.'))}` };
  };

  DS.settingsRates = () => {
    const f = App.F('rate', () => ({ ...S.db.rates }));
    const rows = Object.keys(S.db.rates).filter((c) => c !== 'CNY').map((c) => `<tr><td><b>1 ${c}</b></td><td style="width:160px">${App.input(`rate.${c}`, { num: true, sm: true, cls: 'num' })}</td><td>CNY</td><td class="t-xs c3">${Number(f[c]) !== S.db.rates[c] ? T('未保存', 'Unsaved') : ''}</td><td class="tr">${App.gbtn(DEV, T('保存', 'Save'), 'd_rateSave', c, 'soft xs')}</td></tr>`).join('');
    return { body: `<div class="tbl-wrap" style="max-width:640px"><table class="tbl"><thead><tr><th>${T('币种', 'Currency')}</th><th>${T('折合人民币', 'In CNY')}</th><th></th><th></th><th></th></tr></thead><tbody>${rows}</tbody></table></div>${note(T('汇率只用于统计和“折人民币”展示，不影响已开具的结算单金额。修改汇率会写入审计日志。', 'Rates are only used for stats and CNY equivalents; issued statements keep their amounts. Rate changes are audited.'))}` };
  };

  DS.settingsFiles = () => {
    const ctx = App.ctxOf(DEV);
    const category = (key) => key === 'label' ? T('标签', 'Label') : T('凭证', 'Evidence');
    const form = App.F('files', { category: '', state: '', due: false, record: '', selected: {} });
    App.F('fileRetention', { ...S.db.fileDefaults });
    const files = S.filesFor(ctx);
    const records = [...new Set(files.map((file) => `${file.entity}/${file.rec}`))].sort();
    const usage = files.filter((file) => file.state === 'stored').reduce((sum, file) => sum + file.size, 0);
    const now = Date.now();
    const visible = files.filter((file) =>
      (!form.category || form.category === file.category) &&
      (!form.state || form.state === file.state) &&
      (!form.record || form.record === `${file.entity}/${file.rec}`) &&
      (!form.due || (file.state === 'stored' && file.expires_at != null && file.expires_at >= now && file.expires_at <= now + 7 * S.DAY)));
    const periods = [90, 180, 360].map(days => [days, T(`${days} 天`, `${days} days`)]);
    const retention = `<div class="split">
      ${App.field(T('面单保留期', 'Label retention'), App.input('fileRetention.label', { num: true, options: periods }))}
      ${App.field(T('凭证保留期', 'Evidence retention'), App.input('fileRetention.evidence', { num: true, options: periods }))}
      </div>${App.gbtn(DEV, T('保存默认设置', 'Save defaults'), 'd_fileDefaults', '', 'soft sm')}`;
    const options = (entries) => [['', T('全部', 'All')], ...entries];
    const filters = `<div class="split">
      ${App.field(T('类别', 'Category'), App.input('files.category', { live: true, options: options(['label', 'evidence'].map((key) => [key, category(key)])) }))}
      ${App.field(T('状态', 'State'), App.input('files.state', { live: true, options: options(['stored', 'expired', 'deleted'].map((state) => [state, App.stateLabel('file', state)])) }))}
      ${App.field(T('关联记录', 'Linked record'), App.input('files.record', { live: true, options: options(records.map((record) => [record, record])) }))}
      <label class="row t-sm"><input type="checkbox" data-ch="d_fileDue" ${form.due ? 'checked' : ''}> ${T('7 天内到期', 'Expires within 7 days')}</label>
      </div>`;
    const rows = visible.map((file) => {
      const id = esc(file.id);
      const active = file.state === 'stored';
      const expiry = file.expires_at == null ? T('永久保留', 'Permanent') : App.fmtDate(file.expires_at);
      return row([
        active ? `<input type="checkbox" data-ch="d_fileSelect" data-v="${id}" aria-label="${esc(file.name)}" ${form.selected[file.id] ? 'checked' : ''}>` : '',
        `<div class="bold">${esc(file.name)}</div><div class="t-xs c2">${(file.size / 1024).toFixed(1)} KB</div>`,
        esc(category(file.category)),
        `<span class="t-mono">${esc(file.entity)}/${esc(file.rec)}</span>`,
        App.pill('file', file.state),
        `${expiry}${active ? `<div class="btn-row mt-4">
          <input type="date" class="input" data-ch="d_fileExpiry" data-v="${id}" aria-label="${T('修改有效期', 'Change expiry')}" value="${file.expires_at == null ? '' : App.isoDay(file.expires_at)}">
          ${file.expires_at != null ? App.gbtn(DEV, T('永久保留', 'Make permanent'), 'd_filePermanent', id, 'soft xs') : ''}
          </div>` : ''}`,
      ]);
    });
    const selected = files.filter((file) => file.state === 'stored' && form.selected[file.id]).length;
    const cleanupBar = `<div class="toolbar"><span class="grow">${T('总用量', 'Total usage')} · ${(usage / (1024 * 1024)).toFixed(2)} MB</span>
      <button class="btn danger sm" data-a="d_filesDelete" ${selected ? '' : 'disabled'}>${T('删除所选', 'Delete selected')} (${selected})</button></div>`;
    return { body: `${card(T('默认保留期限', 'Default retention'), retention)}${card(T('筛选', 'Filters'), filters)}
      ${cleanupBar}${tbl(['', T('文件', 'File'), T('类别', 'Category'), T('关联记录', 'Linked record'), T('状态', 'State'), T('到期日', 'Expiry')], rows, T('没有匹配的附件', 'No matching attachments'))}` };
  };

  DS.settingsAI = () => {
    const list = S.db.ai;
    const rows = list.map((x) => row([
      `<div class="row" style="gap:8px">${App.avatar(S.user(x.user).wh, 'sm')}<span>${esc(App.uname(x.user))}</span></div>`,
      `<span class="t-sm">${esc(x.client)}</span>`,
      x.state !== 'active' ? '<span class="c3">—</span>' : App.seg('d_aiAccess', [[`${x.id}|readOnly`, T('只读', 'Read only')], [`${x.id}|readWrite`, T('可读写', 'Read + write')]], `${x.id}|${x.access}`),
      `<span class="t-xs c2">${App.fmtAgo(x.since)}</span>`,
      `<span class="t-xs c2">${App.fmtAgo(x.last)}</span>`,
      `<span class="pill ${x.state === 'active' ? 'available' : ''}">${x.state === 'active' ? T('已连接', 'Connected') : T('已断开', 'Revoked')}</span>`,
      x.state === 'active' ? App.gbtn(DEV, T('断开', 'Revoke'), 'd_aiRevoke', x.id, 'outline xs') : '',
    ]));
    const how = `<div class="col" style="gap:10px;align-items:stretch"><div class="t-sm">${T('每个人在“我的 · 设备与 AI”里生成自己的连接码，把下面这段配置给 Codex 即可：', 'Each person creates a personal token under Me · Devices and AI, then gives Codex this config:')}</div><pre class="t-mono t-xs" style="margin:0;padding:12px;border-radius:12px;background:var(--surface-2);overflow:auto">[mcp_servers.home-erp]\nurl = "https://erp.example.com/mcp"\nbearer_token = "&lt;personal token&gt;"</pre>
      ${note(T('AI 按账号权限和连接授权范围操作，数据改动在审计日志里显示为 mcp 渠道。', 'AI acts within the account permissions and connection scope. Its data changes are audited as MCP actions.'))}
      ${note(T('可以问 Codex 的例子：“林家还有多少待处理？”“把王家提交的电池任务按 3 件通过”“生成本月结算单草稿”。', 'Things to ask Codex: “How many pending items does Lin have?” “Approve Wang’s battery task for 3 pieces.” “Draft this month’s statements.”'))}</div>`;
    return { body: `${tbl([T('用户', 'User'), T('工具', 'Client'), T('权限', 'Access'), T('连接于', 'Since'), T('最近使用', 'Last used'), T('状态', 'Status'), ''], rows, T('还没有 AI 连接', 'No AI connections'))}${card(T('怎么连接 Codex（MCP）', 'Connecting Codex (MCP)'), how)}` };
  };

  function sidebar(page) {
    const db = S.db;
    const badge = {
      tasks: db.tasks.filter((x) => x.state === 'submitted').length,
      requests: db.requests.filter((x) => x.state === 'submitted').length,
      outbound: db.orders.filter((x) => x.state === 'submitted').length,
      counts: db.counts.filter((x) => x.state === 'flagged').length,
      receipts: db.notices.filter((x) => x.state === 'discrepancy').length,
      messages: S.unread('u1'),
    };
    const soft = { warehouses: db.users.filter((u) => u.state === 'invited').length };
    const label = (id) => {
      const s = t(NODES[id].label);
      return id.startsWith('settings') ? s.split(' · ').pop() : s;
    };
    return `<aside class="side"><div class="brand"><span class="brand-mark">${ic('warehouse', 16, 2)}</span>Home-ERP</div>${M.sidebar.map((g) => `<div class="side-sec">${esc(t(g.section))}</div>${g.items.map((id) => `<button class="nav ${page === id ? 'on' : ''}" ${nav(id)}>${ic(ICONS[id] || 'file', 18)}<span class="ell">${esc(label(id))}</span>${badge[id] ? `<span class="cnt">${badge[id]}</span>` : soft[id] ? `<span class="cnt soft">${soft[id]}</span>` : ''}</button>`).join('')}`).join('')}
      <div class="side-foot">${App.avatar('w2', 'sm')}<div class="grow" style="min-width:0"><div class="bold t-sm">${T('我', 'Me')}</div><div class="t-xs c3 ell">${T('管理员 · 自己的仓在 Vancouver', 'Admin · own warehouse in Vancouver')}</div></div></div></aside>`;
  }

  function drawerHtml() {
    const d = UI.desk.drawer;
    if (!d || !DD[d.s]) return '';
    let x;
    try {
      x = DD[d.s](d.p || {});
    } catch (e) {
      console.error(e);
      UI.desk.drawer = null;
      return '';
    }
    return `<div class="dscrim" data-a="dcloseAll"></div><aside class="drawer"><div class="drawer-h"><div class="grow" style="min-width:0"><div class="t-xs c3">${esc(t(NODES[d.s].label))}</div><h2 class="ell">${esc(x.title)}</h2>${x.sub ? `<div class="row wrap mt-8" style="gap:6px">${x.sub}</div>` : ''}</div><button class="icon-btn" data-a="dcloseAll">${ic('x', 20)}</button></div><div class="drawer-b" data-scroll="dd:${d.s}:${esc(JSON.stringify(d.p || {}))}">${x.body}</div>${x.foot ? `<div class="drawer-f">${x.foot}</div>` : ''}</aside>`;
  }

  function modalHtml() {
    const m = UI.desk.modal;
    if (!m) return '';
    const p = m.p || {};
    App.F('reason', { text: '' });
    return `<div class="modal-wrap" data-a="dclose"><div class="modal" data-a="stop"><div class="row"><span class="tile t-hold">${ic('edit', 18)}</span><h3 class="grow">${esc(p.title || T('填写原因', 'Enter a reason'))}</h3></div><div class="t-sm c2">${esc(p.hint || T('原因必填，会写入审计日志，并告诉相关的人。', 'Required. Saved to the audit log and shared with the people involved.'))}</div>${App.input('reason.text', { area: true, ph: T('例如：数量和照片对不上，请重新核对', 'e.g. The quantity does not match the photo, please recheck') })}<div class="btn-row"><button class="btn ghost" data-a="dclose">${T('取消', 'Cancel')}</button><button class="btn primary" data-a="d_reasonOk">${T('确认', 'Confirm')}</button></div></div></div>`;
  }

  function render() {
    if (!DS[UI.desk.page]) UI.desk.page = 'overview';
    const page = UI.desk.page;
    let pg;
    try {
      pg = DS[page](UI.desk.p || {});
    } catch (e) {
      console.error(e);
      UI.desk.page = 'overview';
      pg = DS.overview({});
    }
    const unread = S.unread('u1');
    const roleSwitch = page === 'overview' ? `<div class="seg"><button class="on">${ic('monitor', 14)}${T('管理视图', 'Admin view')}</button><button ${nav('partner:home')}>${ic('home', 14)}${T('我的仓', 'My warehouse')}</button></div>` : '';
    return `<div class="desk ${UI.deskSide ? 'side-open' : ''}" data-dev="desk">${sidebar(page)}${UI.deskSide ? '<div class="side-scrim" data-a="dSide"></div>' : ''}
      <div class="dmain"><div class="dtop"><button class="icon-btn m-menu" data-a="dSide" title="${T('菜单', 'Menu')}">${ic('menu', 18)}</button><h1 class="ell">${esc(pg.title || t(NODES[page].label))}</h1>${pg.top || ''}${roleSwitch}<button class="icon-btn filled" ${nav('messages')} title="${T('站内信', 'Messages')}">${ic('bell', 19)}${unread ? `<span class="dot-badge">${unread}</span>` : ''}</button></div>
      <div class="dbody" data-scroll="d:${page}">${pg.body}</div></div>${drawerHtml()}${modalHtml()}${App.toastHost(DEV)}</div>`;
  }

  const PARENT = { warehouse: 'warehouses', inviteForm: 'warehouses', lineDrawer: 'inventory', countReview: 'counts', noticeForm: 'receipts', outboundDetail: 'outbound', taskForm: 'tasks', taskReview: 'tasks', requestReview: 'requests', statementForm: 'settlement', statement: 'settlement', compose: 'messages', fieldForm: 'settingsFields' };
  function sample(id) {
    const db = S.db;
    const first = (list, pred = () => true) => db[list].find(pred);
    const pick = (list, pred) => first(list, pred) || first(list);
    const map = {
      warehouse: () => ({ id: 'w1' }),
      lineDrawer: () => {
        const l = first('lines', (x) => x.qty > 0 && !['shipped', 'disposed'].includes(x.state));
        return l && { id: l.id };
      },
      countReview: () => {
        const c = pick('counts', (x) => x.state === 'flagged');
        return c && { id: c.id };
      },
      outboundDetail: () => {
        const o = pick('orders', (x) => x.state === 'submitted');
        return o && { id: o.id };
      },
      taskReview: () => {
        const x = pick('tasks', (y) => y.state === 'submitted');
        return x && { id: x.id };
      },
      requestReview: () => {
        const r = pick('requests', (x) => x.state === 'submitted');
        return r && { id: r.id };
      },
      statementForm: () => {
        const w = db.warehouses.find((x) => db.stl.some((l) => l.wh === x.id && l.state === 'unsettled'));
        return w && { wh: w.id };
      },
      statement: () => {
        const s = first('statements');
        return s && { id: s.id };
      },
      reason: () => {
        const x = first('tasks', (y) => y.state === 'submitted');
        return x && { title: T('驳回重做', 'Reject'), op: 'rejectTask', args: { id: x.id }, ok: T('已驳回', 'Rejected'), parent: { s: 'taskReview', p: { id: x.id } } };
      },
    };
    if (!map[id]) return {};
    return map[id]() || null;
  }

  function jump(id) {
    const node = NODES[id];
    const p = sample(id);
    if (p === null) {
      App.toast(DEV, T('当前数据里没有可展示的样例记录', 'No sample record in the current data'), true);
      return;
    }
    S.coverScreen('admin', id);
    UI.desk.modal = null;
    if (node.kind === 'page') {
      UI.desk.page = id;
      UI.desk.p = {};
      UI.desk.drawer = null;
    } else if (node.kind === 'drawer') {
      UI.desk.page = PARENT[id] || 'overview';
      UI.desk.drawer = { s: id, p };
    } else {
      const parent = p.parent;
      delete p.parent;
      UI.desk.page = PARENT[parent.s];
      UI.desk.drawer = parent;
      App.dropForm('reason');
      UI.desk.modal = { s: id, p };
    }
    App.persistUI();
  }

  const formOf = (key) => UI.form[key] || {};
  Object.assign(A, {
    d_view: (v) => {
      UI.adminView = v;
      App.persistUI();
    },
    d_reason: (v) => {
      App.dropForm('reason');
      App.F('reason', { text: '' });
      App.dgo('reason', JSON.parse(v));
    },
    d_reasonOk: () => {
      const p = (UI.desk.modal && UI.desk.modal.p) || {};
      const text = String(formOf('reason').text || '').trim();
      if (!text) {
        App.toast(DEV, T('请填写原因', 'Enter a reason'), true);
        return;
      }
      App.act(DEV, p.op, { ...(p.args || {}), [p.key || 'reason']: text }, p.ok || T('已完成', 'Done'), () => {
        App.dropForm('reason');
        UI.desk.modal = null;
        App.persistUI();
      });
      return false;
    },
    d_rowAdd: (key) => {
      UI.form[key].items.push({ pid: S.db.products[0].id, qty: 1 });
    },
    d_rowRm: (v) => {
      const [key, k] = v.split('|');
      UI.form[key].items.splice(Number(k), 1);
    },
    d_taskApprove: (id) => {
      const f = UI.form[`tr-${id}`];
      App.act(DEV, 'approveTask', f ? { id, qty: f.qty } : { id }, T('已通过，合作伙伴会收到通知', 'Approved; partner notified'), () => App.dropForm(`tr-${id}`));
      return false;
    },
    d_tqStep: (v) => {
      const [id, d] = v.split('|');
      const f = UI.form[`tr-${id}`];
      f.qty = Math.max(0, Number(f.qty || 0) + Number(d));
    },
    d_reqApprove: (v) => {
      const [id, from] = v.split('|');
      const f = UI.form[`rq-${id}`];
      App.act(DEV, 'approveRequest', from === 'form' && f ? { id, amount: f.amount } : { id }, T('申请已通过，已生成结算行', 'Approved; settlement line created'), () => App.dropForm(`rq-${id}`));
      return false;
    },
    d_ordComplete: (id) => {
      App.act(DEV, 'completeOrder', { id }, T('工单已完成，库存已扣减', 'Completed; stock deducted'));
      return false;
    },
    d_ordSubmit: (id) => {
      App.act(DEV, 'submitOrder', { id }, T('已提交，货物已占用', 'Submitted; items allocated'));
      return false;
    },
    d_ordDiscard: (id) => {
      App.act(DEV, 'cancelOrder', { id }, T('草稿已丢弃', 'Draft discarded'));
      return false;
    },
    d_cntAccept: (id) => {
      App.act(DEV, 'acceptCount', { id }, T('已接受，库存已按实盘调整', 'Accepted; stock adjusted'));
      return false;
    },
    d_ntcAck: (id) => {
      App.act(DEV, 'acknowledgeNotice', { id }, T('差异已确认', 'Difference acknowledged'));
      return false;
    },
    d_ntcCancel: (id) => {
      App.act(DEV, 'cancelNotice', { id }, T('到货预告已取消', 'Notice cancelled'));
      return false;
    },
    d_ntcSave: () => {
      const f = UI.form.ntc;
      App.act(DEV, 'createNotice', { wh: f.wh, title: String(f.title || '').trim(), items: f.items.map((i) => ({ pid: i.pid, qty: Number(i.qty) || 0 })), eta: Date.parse(f.eta) || Date.now() }, T('到货预告已发布', 'Notice published'), () => {
        App.dropForm('ntc');
        App.dclose(true);
      });
      return false;
    },
    d_lineQty: (v) => {
      const [id, d] = v.split('|');
      const f = UI.form[`dl-${id}`];
      f.qty = Math.max(1, f.qty + Number(d));
    },
    d_lineAct: (v) => {
      const [op, id] = v.split('|');
      const f = UI.form[`dl-${id}`];
      const msg = { hold: T('已暂扣', 'Put on hold'), releaseHold: T('已解除暂扣', 'Hold released') }[op];
      App.act(DEV, op, { line: id, qty: f.qty }, msg, (piece) => {
        App.dropForm(`dl-${id}`);
        if (piece) UI.desk.drawer = { s: 'lineDrawer', p: { id: piece.id } };
      });
      return false;
    },
    d_lineCf: (id) => {
      const f = UI.form[`dl-${id}`];
      const l = S.find('lines', id);
      const changed = Object.entries(f.cf || {}).filter(([k, v]) => String(l.cf[k] ?? '') !== String(v ?? ''));
      if (!changed.length) {
        App.toast(DEV, T('没有改动', 'No changes'));
        return;
      }
      changed.forEach(([field, value]) => App.act(DEV, 'setLineField', { line: id, field, value }, T('字段已保存', 'Fields saved')));
      return false;
    },
    d_userAct: (v) => {
      const [op, id] = v.split('|');
      App.act(DEV, op, { id }, op === 'deactivate' ? T('已停用，所有登录和 AI 授权已移除', 'Deactivated; sessions and AI revoked') : T('已重新启用', 'Reactivated'));
      return false;
    },
    d_sessRevoke: (id) => {
      App.act(DEV, 'revokeSession', { id }, T('已移除该设备的登录', 'Device signed out'));
      return false;
    },
    d_invite: () => {
      const f = UI.form.inv;
      App.act(DEV, 'invite', { ...f, name: String(f.name || '').trim(), username: String(f.username || '').trim() }, T('账号已创建', 'Account created'), () => {
        App.dropForm('inv');
        App.dclose(true);
      });
      return false;
    },
    d_pwReset: (id) => {
      const pw = App.genPassword();
      App.act(DEV, 'resetPassword', { id, password: pw }, T('已设置新密码，对方所有设备已退出登录', 'New password set; all their devices signed out'), () => {
        pwShown = { id, pw };
      });
      return false;
    },
    d_taskSave: () => {
      const f = UI.form.tkf;
      const n = Number(f.amount);
      if (f.rtype !== 'none' && !(n > 0)) {
        App.toast(DEV, T('请填写报酬金额，或选择“无”', 'Enter the reward amount, or choose None'), true);
        return;
      }
      let reward = { type: 'none' };
      if (f.rtype === 'fixed') reward = { type: 'fixed', amount: n, currency: f.currency };
      if (f.rtype === 'piece') reward = { type: 'piece', unit: n, currency: f.currency };
      const ship = f.ship ? { dest: f.dest, items: f.items.filter((i) => Number(i.qty) > 0).map((i) => ({ pid: i.pid, qty: Number(i.qty) })) } : null;
      App.act(DEV, 'createTask', { wh: f.wh, title: String(f.title || '').trim(), desc: f.desc, cat: f.cat, due: (Date.parse(f.due) || Date.now()) + 12 * S.HOUR, reward, doc: f.doc, ship }, T('任务已发布，合作伙伴会收到通知', 'Task published; partner notified'), () => {
        App.dropForm('tkf');
        App.dclose(true);
      });
      return false;
    },
    d_stlIssue: (wh) => {
      const f = UI.form[`sf-${wh}`];
      const lines = Object.keys(f.sel).filter((id) => f.sel[id] && S.find('stl', id) && S.find('stl', id).state === 'unsettled');
      App.act(DEV, 'issueStatement', { wh, lines, note: f.note }, T('结算单已开具，合作伙伴会收到通知', 'Statement issued; partner notified'), (st) => {
        App.dropForm(`sf-${wh}`);
        App.dgo('statement', { id: st.id });
      });
      return false;
    },
    d_stPaid: (id) => {
      const f = formOf(`stp-${id}`);
      App.act(DEV, 'markPaid', { id, method: f.method, ref: f.ref }, T('已标记付款，结算单已锁定', 'Marked paid and locked'), () => App.dropForm(`stp-${id}`));
      return false;
    },
    d_stEdit: (id) => {
      const f = formOf(`ste-${id}`);
      App.act(DEV, 'editPayment', { id, method: f.method, ref: f.ref }, T('已保存并重新锁定', 'Saved and relocked'), () => App.dropForm(`ste-${id}`));
      return false;
    },
    d_stRelock: (id) => {
      App.act(DEV, 'relockRecord', { list: 'statements', id }, T('已重新锁定', 'Relocked'), () => App.dropForm(`ste-${id}`));
      return false;
    },
    d_adjSave: () => {
      const f = UI.form.adj;
      App.act(DEV, 'adjustment', { wh: f.wh, title: String(f.title || '').trim(), amount: f.amount, currency: f.currency }, T('调整项已添加', 'Adjustment added'), () => App.dropForm('adj'));
      return false;
    },
    d_msgOpen: (id) => {
      const m = S.find('messages', id);
      S.ops.openMessage(ctx(), { id });
      S.save();
      const l = m && m.link;
      if (!l) return;
      const go = { task: ['taskReview', { id: l.id }], request: ['requestReview', { id: l.id }], order: ['outboundDetail', { id: l.id }], count: ['countReview', { id: l.id }], field: ['settingsFields'], notice: ['receipts'], statement: ['settlement'] }[l.type];
      if (go) App.dgo(go[0], go[1] || {});
    },
    d_msgAll: () => {
      S.ops.markAllRead(ctx());
      S.save();
      App.toast(DEV, T('已全部标为已读', 'All marked read'));
    },
    d_cmpSend: (key) => {
      const f = UI.form[key];
      App.act(DEV, 'sendMessage', { to: f.to, title: String(f.title || '').trim(), body: f.body }, f.to === 'all' ? T('已广播给全部合作伙伴', 'Broadcast sent') : T('已发送', 'Sent'), () => {
        App.dropForm(key);
        App.dclose(true);
      });
      return false;
    },
    d_fldGlobal: (id) => {
      App.act(DEV, 'globalizeField', { id }, T('已应用到全部仓', 'Applied to all warehouses'));
      return false;
    },
    d_fldLock: (v) => {
      const [id, on] = v.split('|');
      App.act(DEV, 'lockField', { id, lock: on === '1' }, on === '1' ? T('已锁定，合作伙伴不能删除或改名', 'Locked') : T('已解除锁定', 'Unlocked'));
      return false;
    },
    d_fldDel: (id) => {
      if (!window.confirm(T('删除这个全局字段？已填的数据会保留在审计日志里。', 'Delete this global field? Filled values stay in the audit log.'))) return false;
      App.act(DEV, 'deleteField', { id }, T('字段已删除', 'Field deleted'));
      return false;
    },
    d_fldSave: () => {
      const f = UI.form.dfld;
      App.act(DEV, 'createField', { scope: 'global', entity: f.entity, label: String(f.label || '').trim(), labelEn: String(f.labelEn || '').trim(), type: f.type, vis: f.vis, options: String(f.options || '').split(',').map((x) => x.trim()).filter(Boolean) }, T('全局字段已创建', 'Global field created'), () => {
        App.dropForm('dfld');
        App.dclose(true);
      });
      return false;
    },
    d_prodSave: () => {
      const f = UI.form.prod;
      App.act(DEV, 'addProduct', { ...f, sku: String(f.sku || '').trim(), name: String(f.name || '').trim() }, T('产品已添加', 'Product added'), () => App.dropForm('prod'));
      return false;
    },
    d_rateSave: (c) => {
      App.act(DEV, 'setRate', { currency: c, value: formOf('rate')[c] }, T('汇率已保存', 'Rate saved'));
      return false;
    },
    d_fileDue(value, element) {
        UI.form.files.due = element.checked;
      },
    d_fileSelect(value, element) {
        UI.form.files.selected[element.dataset.v] = element.checked;
      },
    d_fileDefaults() {
        App.act(DEV, 'setFileDefaults', formOf('fileRetention'), T('已保存保留期限', 'Retention saved'));
        return false;
      },
    d_fileExpiry(value, element) {
        const expires_at = value ? Date.parse(`${value}T23:59:59`) : null;
        App.act(DEV, 'setFileExpiry', { id: element.dataset.v, expires_at }, T('有效期已更新', 'Expiry updated'));
        return false;
      },
    d_filePermanent(id) {
        App.act(DEV, 'setFileExpiry', { id, expires_at: null }, T('已设为永久保留', 'File made permanent'));
        return false;
      },
    d_filesDelete() {
        const ids = Object.keys(UI.form.files.selected).filter((id) => UI.form.files.selected[id]);
        App.act(DEV, 'deleteFiles', { ids }, T('已删除所选附件', 'Selected files deleted'), () => { UI.form.files.selected = {}; });
        return false;
      },
    d_aiAccess: (v) => {
      const [id, access] = v.split('|');
      App.act(DEV, 'setAIAccess', { id, access }, T('权限已更新', 'Access updated'));
      return false;
    },
    d_aiRevoke: (id) => {
      App.act(DEV, 'revokeAI', { id }, T('已断开 AI 连接', 'AI disconnected'));
      return false;
    },
  });

  window.Admin = { render, sample, jump, DS, DD };
})();
