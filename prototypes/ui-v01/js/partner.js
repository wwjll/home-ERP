(function () {
  const App = window.App;
  const { UI, S, M, t, T, esc, ic, A } = App;

  const me = () => S.user(UI.persona);
  const myWh = () => me().wh;
  const ctx = () => App.ctxOf('phone');
  const NODES = M.screens.partner.nodes;

  function largeHead(title, extra = '') {
    const unread = S.unread(UI.persona);
    return `<div class="p-head large"><div class="p-title t-title">${esc(title)}</div>${extra}<button class="icon-btn filled" data-a="pgo" data-v="messages" title="${T('站内信', 'Messages')}">${ic('bell', 19)}${unread ? `<span class="dot-badge">${unread}</span>` : ''}</button></div>`;
  }
  function subHead(title, right = '') {
    return `<div class="p-head sub"><button class="back" data-a="pback">${ic('chevL', 22, 2)}${T('返回', 'Back')}</button><div class="p-title ell">${esc(title)}</div><div class="h-right">${right}</div></div>`;
  }
  function sheetHead(title, sub = '') {
    return `<div class="sheet-h"><div><h3>${esc(title)}</h3>${sub ? `<div class="t-sm c2 mt-4">${sub}</div>` : ''}</div><button class="icon-btn" data-a="pclose">${ic('x', 20)}</button></div>`;
  }
  const nav = (s, p) => `data-a="pgo" data-v="${s}${p ? `|${esc(JSON.stringify(p))}` : ''}"`;

  function rewardText(task) {
    const r = task.reward;
    if (r.type === 'none') return T('无报酬', 'No reward');
    if (r.type === 'fixed') return App.fmtMoney(r.amount, r.currency);
    return `${App.fmtMoney(r.unit, r.currency)} ${T('/ 件', '/ piece')}`;
  }
  const catPill = (task) => `<span class="pill nodot ${task.cat === 'paid' ? 'accent' : ''}">${task.cat === 'paid' ? T('有偿任务', 'Paid task') : T('小任务', 'Small task')}</span>`;
  const processedFor = (taskId) => S.db.processing.filter((p) => p.task === taskId).reduce((sum, p) => sum + p.qty, 0);

  function banners() {
    const db = S.db;
    const queued = db.outbox.filter((i) => i.state === 'queued').length;
    const bad = db.outbox.filter((i) => i.state === 'needsAttention').length;
    const list = [];
    if (db.sim.offline) list.push(`<div class="banner info">${ic('cloudOff', 17)}<span class="grow">${T('离线：显示的是断网前加载的数据', 'Offline: showing data loaded before disconnecting')}</span></div>`);
    if (queued) list.push(`<div class="banner warn" data-a="pgo" data-v="outbox" style="cursor:pointer">${ic('refresh', 17)}<span class="grow">${T(`${queued} 条记录未同步`, `${queued} not synced`)}</span><button class="btn sm" data-a="sync">${T('立即同步', 'Sync now')}</button></div>`);
    if (bad) list.push(`<div class="banner bad" data-a="pgo" data-v="outbox" style="cursor:pointer">${ic('alert', 17)}<span class="grow">${T(`${bad} 条同步被拒绝，点击处理`, `${bad} rejected on sync, tap to review`)}</span>${ic('chevR', 18)}</div>`);
    return list.length ? `<div class="p-banners">${list.join('')}</div>` : '';
  }

  function tabbar(active) {
    const tab = (id, icon, label) => {
      const badge = id === 'tasks' ? S.db.tasks.filter((x) => x.wh === myWh() && x.state === 'assigned').length : 0;
      return `<button class="${active === id ? 'on' : ''}" data-a="pgo" data-v="${id}">${ic(icon, 23, active === id ? 2.1 : 1.8)}${label}${badge ? `<span class="tb-badge">${badge}</span>` : ''}</button>`;
    };
    return `<nav class="tabbar">${tab('home', 'home', T('首页', 'Home'))}${tab('inventory', 'box', T('库存', 'Inventory'))}<button class="fab" data-a="pgo" data-v="plus" title="${T('新建', 'New')}">${ic('plus', 26, 2.4)}</button>${tab('tasks', 'tasks', T('任务', 'Tasks'))}${tab('me', 'user', T('我的', 'Me'))}</nav>`;
  }

  const PS = {};

  PS.login = () => {
    const f = App.F('login', () => ({ username: me().username, password: '' }));
    return {
      bare: true,
      body: `<div class="login"><div style="flex:1"></div><span class="logo-xl">${ic('warehouse', 30, 2)}</span><div><div class="t-title">${T('家庭仓', 'Home Warehouse')}</div><div class="c2 mt-8">${T('用管理员给你的用户名和密码登录。', 'Sign in with the username and password from your admin.')}</div></div>
        ${App.field(T('用户名', 'Username'), App.input('login.username', { ph: T('例如：lin', 'e.g. lin'), ac: 'username' }))}
        ${App.field(T('密码', 'Password'), App.input('login.password', { type: 'password', ac: 'current-password' }))}
        <button class="btn primary block" data-a="p_login">${T('登录', 'Sign in')}</button>
        <div class="t-sm c2" style="text-align:center">${T('忘记密码？请管理员给你设置新密码。', 'Forgot your password? Ask an admin to set a new one.')}</div>
        <div class="note-proto">${ic('eye', 14)}<span>${T('原型：所有账号的密码都是 demo1234；换个用户名（如 wang）就能切换身份。', 'Prototype: every password is demo1234; try another username (e.g. wang) to switch user.')}</span></div><div style="flex:1.4"></div></div>`,
      _f: f,
    };
  };
  PS.password = () => {
    const f = App.F('pw', { current: '', next: '', show: false });
    return {
      head: subHead(T('修改密码', 'Change password')),
      body: `<div class="card col"><input type="text" autocomplete="username" value="${esc(me().username)}" hidden>
        ${App.field(T('当前密码', 'Current password'), App.input('pw.current', { type: 'password', ac: 'current-password' }))}
        ${App.field(T('新密码', 'New password'), App.input('pw.next', { type: f.show ? 'text' : 'password', ac: 'new-password' }), T('至少 8 位。不要用在其他网站用过的密码。', 'At least 8 characters. Do not reuse a password from another site.'))}
        <button class="btn soft block" data-a="p_pwGen">${ic('refresh', 16)}${T('生成随机密码', 'Suggest a random password')}</button></div>
        <button class="btn primary block mt-16" data-a="p_pwSave">${T('保存新密码', 'Save new password')}</button>
        <div class="note-proto mt-12">${ic('eye', 13)}<span>${T('保存后其他设备会自动退出登录。正式系统由后端校验密码哈希。', 'Saving signs out your other devices. Production verifies password hashes on the backend.')}</span></div>`,
    };
  };

  PS.home = () => {
    const w = myWh();
    const s = S.summary(w);
    const todos = S.todosFor(w);
    const pend = s.pending;
    const todoHtml = todos.map((x) => {
      if (x.type === 'notice') {
        const n = S.find('notices', x.id);
        return `<button class="todo action" ${nav('inboundConfirm', { id: n.id })}><span class="tile t-allocated lg">${ic('receive', 21)}</span><div class="grow"><div class="bold ell">${T('到货预告', 'Inbound notice')} · ${esc(t(n.title))}</div><div class="t-sm c2">${T('预计', 'ETA')} ${App.fmtAgo(n.eta)} · ${n.items.reduce((a, i) => a + i.qty, 0)} ${T('件', 'pcs')} · ${T('到货后点这里确认', 'Tap to confirm on arrival')}</div></div>${ic('chevR', 18)}</button>`;
      }
      if (x.type === 'count') {
        const c = S.find('counts', x.id);
        return `<button class="todo action" ${nav('countForm')}><span class="tile t-hold lg">${ic('count', 21)}</span><div class="grow"><div class="bold">${T('管理员请你重新盘点', 'Admin asked for a recount')}</div><div class="t-sm c2 ell">“${esc(c.reason || '')}”</div></div>${ic('chevR', 18)}</button>`;
      }
      const task = S.find('tasks', x.id);
      return `<button class="todo ${task.state === 'assigned' ? 'action' : ''}" ${nav('task', { id: task.id })}><span class="tile ${task.state === 'assigned' ? 't-violet' : 't-allocated'} lg">${ic('tasks', 21)}</span><div class="grow"><div class="bold ell">${esc(t(task.title))}</div><div class="t-sm c2">${App.stateLabel('task', task.state)} · ${T('截止', 'Due')} ${App.fmtAgo(task.due)} · ${rewardText(task)}</div></div>${ic('chevR', 18)}</button>`;
    }).join('');
    const mine = new Set([UI.persona]);
    const recent = S.db.audit.filter((a) => mine.has(a.user) && a.action !== 'split').slice(0, 5);
    return {
      tabs: 'home',
      head: largeHead(T('首页', 'Home')),
      body: `<button class="hero" ${nav('inventory')} style="text-align:left;width:100%"><div class="row between"><span class="t-sm" style="opacity:.85">${T('在库', 'On hand')} · ${esc(App.whName(w))}</span>${ic('chevR', 18)}</div><div class="row mt-8" style="align-items:baseline;gap:10px"><span class="big">${s.onHand}</span><span style="opacity:.85">${T('件', 'pcs')} · ${T('可用', 'available')} <b>${s.available}</b></span></div><div class="mt-12">${App.stackBar(s)}</div>
        <div class="hero-stats">${[['pending', T('待处理', 'Pending')], ['available', T('可用', 'Available')], ['allocated', T('已占用', 'Allocated')], ['onHold', T('暂扣', 'On hold')]].map(([k, l]) => `<div><b>${s[k]}</b><span>${l}</span></div>`).join('')}</div></button>
        ${pend ? `<button class="todo" ${nav('processForm')}><span class="tile t-pending lg">${ic('process', 21)}</span><div class="grow"><div class="bold">${T(`${pend} 件待处理`, `${pend} pending items`)}</div><div class="t-sm c2">${T('处理完成后变为可用库存', 'Process them into available stock')}</div></div><span class="btn sm soft">${T('去处理', 'Process')}</span></button>` : ''}
        <div class="sec-h">${T('待办', 'To do')}<span class="c3">${todos.length}</span></div>
        ${todoHtml || `<div class="card tight">${App.empty('check', T('没有待办，休息一下', 'Nothing to do'))}</div>`}
        <div class="sec-h">${T('最近动态', 'Recent activity')}</div>
        <div class="group plain">${recent.length ? recent.map((a) => `<div class="item"><div class="grow"><div class="t-sm bold">${esc(actionText(a))}</div><div class="t-xs c3">${App.fmtAgo(a.t)}${a.replay ? T(' · 离线后同步', ' · synced later') : ''}</div></div></div>`).join('') : `<div class="item c3 t-sm">${T('还没有动态', 'No activity yet')}</div>`}</div>`,
    };
  };

  function actionText(a) {
    const lc = M.lifecycles[a.entity];
    if (lc) {
      const tr = lc.transitions.find((x) => x.event === a.action);
      const name = t(lc.title).split(' · ')[0];
      return `${name}：${tr ? t(tr.label) : a.action}`;
    }
    const map = { receipt: T('新建收货记录', 'Receipt created'), processing: T('处理完成', 'Processing done'), message: T('发送消息', 'Message sent') };
    return map[a.entity] || `${a.entity} · ${a.action}`;
  }

  PS.inventory = () => {
    const w = myWh();
    const f = App.F('inv', { q: '', st: 'all' });
    const s = S.summary(w);
    const q = String(f.q || '').toLowerCase();
    const prods = S.db.products.filter((p) => {
      const ps = S.summary(w, p.id);
      if (!ps.onHand) return false;
      if (f.st !== 'all' && !ps[f.st]) return false;
      return !q || p.sku.toLowerCase().includes(q) || t(p.name).toLowerCase().includes(q) || p.brand.toLowerCase().includes(q);
    });
    const chip = (k, label, n) => `<button class="chip ${f.st === k ? 'on' : ''}" data-a="set" data-v="inv.st=${k}">${label} <span class="n">${n}</span></button>`;
    return {
      tabs: 'inventory',
      head: largeHead(T('库存', 'Inventory'), `<button class="icon-btn filled" ${nav('countForm')} title="${T('盘点', 'Count')}">${ic('count', 19)}</button>`),
      body: `<div class="input-wrap">${ic('search', 18)}${App.input('inv.q', { ph: T('搜索 SKU、名称或品牌', 'Search SKU, name or brand'), live: true })}</div>
        <div class="chips scroll">${chip('all', T('全部', 'All'), s.onHand)}${chip('pending', T('待处理', 'Pending'), s.pending)}${chip('available', T('可用', 'Available'), s.available)}${chip('allocated', T('已占用', 'Allocated'), s.allocated)}${chip('onHold', T('暂扣', 'On hold'), s.onHold)}</div>
        <div class="card tight"><div class="row between"><span class="t-sm c2">${T('在库 = 待处理 + 可用 + 已占用 + 暂扣', 'On hand = pending + available + allocated + on hold')}</span></div><div class="mt-8">${App.stackBar(s, 'thin')}</div><div class="mt-8">${App.legend(s)}</div></div>
        <div class="group">${prods.length ? prods.map((p) => {
          const ps = S.summary(w, p.id);
          return `<button class="item" ${nav('product', { pid: p.id })}>${App.ptile(p.id)}<div class="grow"><div class="bold ell">${esc(t(p.name))}</div><div class="meta">${esc(p.sku)} · ${T('在库', 'On hand')} <b class="t-num">${ps.onHand}</b> · ${T('可用', 'Avail.')} <b class="t-num" style="color:var(--available)">${ps.available}</b>${ps.pending ? ` · <span style="color:var(--pending)">${T('待处理', 'Pending')} ${ps.pending}</span>` : ''}</div><div class="mt-8" style="max-width:220px">${App.stackBar(ps, 'thin')}</div></div><span class="chev">${ic('chevR', 18)}</span></button>`;
        }).join('') : App.empty('search', T('没有符合条件的库存', 'Nothing matches'))}</div>`,
    };
  };

  PS.product = (p) => {
    const w = myWh();
    const prod = S.product(p.pid);
    const ps = S.summary(w, p.pid);
    const f = App.F(`prod-${p.pid}`, { old: false });
    const lines = S.db.lines.filter((l) => l.wh === w && l.pid === p.pid && l.qty > 0);
    const live = lines.filter((l) => !['shipped', 'disposed'].includes(l.state));
    const old = lines.filter((l) => ['shipped', 'disposed'].includes(l.state));
    const order = ['pending', 'available', 'allocated', 'onHold'];
    const lineItem = (l) => `<button class="item" ${nav('line', { id: l.id })}><span class="tile t-${App.TONE_OF('stockLine', l.state)}"><b class="t-num" style="font-size:14px">${l.qty}</b></span><div class="grow"><div class="row gap-6">${App.pill('stockLine', l.state)}${l.settle === 'settled' ? App.pill('stockSettlement', 'settled') : ''}</div><div class="meta">${esc(t(App.COND[l.cond]))} · ${App.fmtAgo(l.created)}${l.task ? ` · ${T('任务', 'Task')} ${esc(l.task)}` : ''}${l.order ? ` · ${T('工单', 'Order')} ${esc(l.order)}` : ''}</div></div><span class="c3 t-mono">${esc(l.id)}</span></button>`;
    return {
      head: subHead(T('产品库存', 'Product stock')),
      body: `<div class="card"><div class="row">${App.ptile(p.pid, true)}<div class="grow"><div class="t-h3">${esc(t(prod.name))}</div><div class="t-sm c2">${esc(prod.sku)} · ${esc(prod.brand)} · ${esc(t(App.CAT[prod.cat].label))}</div></div></div>
        <div class="statgrid mt-16">${order.map((k) => `<div class="stat"><b style="color:var(--${App.TONE_OF('stockLine', k)})">${ps[k]}</b><span>${App.stateLabel('stockLine', k)}</span></div>`).join('')}</div>
        <div class="row between mt-12 t-sm"><span class="c2">${T('在库', 'On hand')} <b class="t-num" style="color:var(--text)">${ps.onHand}</b> · ${T('可用', 'Available')} <b class="t-num" style="color:var(--available)">${ps.available}</b></span><a class="link" data-a="p_doc" data-v="https://example.com/">${ic('link', 14)}${T('规格', 'Specification')}</a></div>
        ${ps.pending ? `<button class="btn soft block mt-12" style="height:46px" ${nav('processForm', { pid: p.pid })}>${ic('process', 18)}${T(`处理待处理的 ${ps.pending} 件`, `Process ${ps.pending} pending`)}</button>` : ''}</div>
        <div class="sec-h">${T('库存行', 'Stock lines')}<span class="c3">${T('部分操作会拆分库存行', 'Partial actions split a line')}</span></div>
        <div class="group">${live.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state)).map(lineItem).join('') || App.empty('box', T('没有在库的货', 'Nothing on hand'))}</div>
        ${old.length ? `<button class="sec-h" data-a="tog" data-v="prod-${p.pid}.old" style="width:100%">${T(`已发出 / 已报废（${old.length}）`, `Shipped / disposed (${old.length})`)}${ic(f.old ? 'chevD' : 'chevR', 16)}</button>${f.old ? `<div class="group">${old.map(lineItem).join('')}</div>` : ''}` : ''}`,
    };
  };

  PS.line = (p) => {
    const l = S.find('lines', p.id);
    if (!l) return sheetHead('—');
    const f = App.F(`line-${l.id}`, () => ({ qty: l.qty, note: '', cf: { ...l.cf } }));
    f.qty = Math.min(f.qty, l.qty);
    const fields = S.fieldsFor('stockLine', l.wh, 'partner');
    const acts = [];
    const b = (ev, label, op, cls, icon) => App.abtn('phone', 'stockLine', l, ev, label, 'p_lineAct', `${op}|${l.id}`, cls, icon);
    acts.push(b('hold', T(`暂扣 ${f.qty} 件`, `Hold ${f.qty}`), 'hold', 'ghost', 'pause'));
    acts.push(b('releaseHold', T(`解除暂扣 ${f.qty} 件`, `Release ${f.qty}`), 'releaseHold', 'ghost', 'refresh'));
    acts.push(b('dispose', T(`报废 ${f.qty} 件`, `Dispose ${f.qty}`), 'dispose', 'danger', 'trash'));
    const canAny = acts.some(Boolean);
    return `${sheetHead(t(S.product(l.pid).name), `<span class="t-mono">${esc(l.id)}</span> · ${App.pill('stockLine', l.state)} ${App.pill('stockSettlement', l.settle)}`)}
      <div class="statgrid"><div class="stat"><b>${l.qty}</b><span>${T('数量', 'Qty')}</span></div><div class="stat"><b style="font-size:14px">${esc(t(App.COND[l.cond]))}</b><span>${T('状况', 'Condition')}</span></div><div class="stat"><b style="font-size:14px">${App.fmtAgo(l.created)}</b><span>${T('收货', 'Received')}</span></div><div class="stat"><b style="font-size:14px">${l.steps.length ? l.steps.map((x) => t(App.STEPS[x]).slice(0, 2)).join('·') : '—'}</b><span>${T('已做步骤', 'Steps')}</span></div></div>
      ${fields.length ? `<div class="sec-h mt-16">${T('自定义字段', 'Custom fields')}</div><div class="card flat col">${fields.map((fd) => `<div class="row"><span class="grow t-sm">${esc(t(fd.label))}${fd.locked ? ` <span class="c3">${ic('lock', 12)}</span>` : ''}${fd.state === 'local' ? ` <span class="pill violet nodot">${T('本仓', 'Mine')}</span>` : ''}</span>${(fd.type === 'select' ? App.input(`line-${l.id}.cf.${fd.id}`, { sm: true, options: [['', '—'], ...fd.options.map((o) => [o, o])] }) : `<div style="width:150px">${App.input(`line-${l.id}.cf.${fd.id}`, { sm: true, ph: '—' })}</div>`)}</div>`).join('')}<button class="btn soft sm" data-a="p_lineCf" data-v="${l.id}">${T('保存字段', 'Save fields')}</button></div>` : ''}
      ${canAny ? `<div class="sec-h mt-16">${T('调整状态', 'Change status')}</div>
        <div class="card flat col">${l.qty > 1 ? `<div class="row between"><span class="t-sm">${T('操作数量（少于全部时会拆分）', 'Quantity (less than all splits the line)')}</span>${App.stepper('p_lineQty', l.id, f.qty, 1, l.qty)}</div>` : ''}
        ${['pending', 'available', 'onHold'].includes(l.state) ? App.input(`line-${l.id}.note`, { ph: T('原因（报废时必填）', 'Reason (required to dispose)') }) : ''}
        <div class="btn-row">${acts.join('')}</div></div>` : ''}
      <button class="item tap mt-12" style="border-radius:14px;background:var(--surface-2)" ${nav('history', { entity: 'stockLine', id: l.id })}><span class="tile t-neutral">${ic('history', 18)}</span><span class="grow bold">${T('变更历史', 'Change history')}</span>${ic('chevR', 18)}</button>`;
  };

  PS.history = (p) => `${sheetHead(T('变更历史', 'Change history'), `<span class="t-mono">${esc(p.entity)} · ${esc(p.id)}</span>`)}${App.historyList(S.history(p.entity, p.id))}<div class="note-proto mt-12">${ic('lock', 13)}<span>${T('审计日志只追加、不能修改或删除（AUD-02）。', 'The audit log is append-only (AUD-02).')}</span></div>`;

  PS.plus = () => {
    const card = (s, icon, tone, title, sub) => `<button class="act-card" ${nav(s)}><span class="tile t-${tone} lg">${ic(icon, 22)}</span><div><div class="bold">${title}</div><div class="t-xs c2 mt-4">${sub}</div></div></button>`;
    return `${sheetHead(T('新建', 'New'))}<div class="act-grid">
      ${card('receiveForm', 'receive', 'allocated', T('收货', 'Receive'), T('退货、转运、新货', 'Returns, transfers, new stock'))}
      ${card('processForm', 'process', 'pending', T('处理', 'Process'), T('待处理 → 可用', 'Pending → available'))}
      ${card('outboundForm', 'truck', 'available', T('发货工单', 'Outbound order'), T('按箱装货发出', 'Pack box by box'))}
      ${card('countForm', 'count', 'violet', T('盘点', 'Stock count'), T('核对实际数量', 'Check real counts'))}</div>
      <button class="act mt-8" ${nav('requestForm')}><span class="tile t-neutral">${ic('wallet', 19)}</span><div class="grow"><div class="bold">${T('报销 / 核销', 'Reimbursement / work claim')}</div><div class="t-xs c2">${T('买了耗材，或做了没有任务的活', 'Bought supplies, or did work without a task')}</div></div>${ic('chevR', 18)}</button>`;
  };

  function recentProducts() {
    const seen = [];
    S.db.receipts.filter((r) => r.wh === myWh()).forEach((r) => r.items.forEach((i) => {
      if (!seen.includes(i.pid)) seen.push(i.pid);
    }));
    return seen.slice(0, 4);
  }

  PS.receiveForm = () => {
    const f = App.F('rcv', () => ({ type: 'return', items: [], cond: 'opened', q: '', more: false, notes: '', channel: '', carrier: '', tracking: '', cf: {} }));
    const q = String(f.q || '').toLowerCase();
    const results = q ? S.db.products.filter((p) => p.sku.toLowerCase().includes(q) || t(p.name).toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)).slice(0, 5) : [];
    const total = f.items.reduce((a, i) => a + i.qty, 0);
    const rfields = S.fieldsFor('receipt', myWh(), 'partner');
    return {
      create: true,
      head: subHead(T('收货', 'Receive')),
      body: `${App.seg('set', [['rcv.type=return', T('退货', 'Return')], ['rcv.type=transfer', T('转运', 'Transfer')], ['rcv.type=newStock', T('新货', 'New stock')]], `rcv.type=${f.type}`, 'block')}
        <div class="card col"><div class="lbl">${T('产品', 'Products')}</div>
          <div class="input-wrap">${ic('search', 18)}${App.input('rcv.q', { ph: T('搜索 SKU、名称或品牌', 'Search SKU, name or brand'), live: true })}</div>
          ${q ? `<div class="group plain" style="box-shadow:none;background:var(--surface-2)">${results.length ? results.map((p) => `<button class="item" data-a="p_rcvAdd" data-v="${p.id}">${App.ptile(p.id)}<div class="grow"><div class="bold ell t-sm">${esc(t(p.name))}</div><div class="meta">${esc(p.sku)}</div></div><span class="ca">${ic('plus', 20, 2.2)}</span></button>`).join('') : `<div class="item c3 t-sm">${T('没有找到', 'No match')}</div>`}</div>` : `<div class="row wrap gap-6"><span class="t-xs c3">${T('最近使用', 'Recent')}</span>${recentProducts().map((pid) => `<button class="chip" data-a="p_rcvAdd" data-v="${pid}">${ic('plus', 14, 2.2)}${esc(t(S.product(pid).name))}</button>`).join('')}</div>`}
          ${f.items.length ? f.items.map((i, k) => `<div class="row" style="padding-top:8px;border-top:1px solid var(--line)">${App.ptile(i.pid)}<div class="grow"><div class="bold t-sm ell">${esc(App.pname(i.pid))}</div><div class="t-xs c3">${esc(S.product(i.pid).sku)}</div></div>${App.stepper('p_rcvStep', k, i.qty, 0)}</div>`).join('') : `<div class="t-sm c3 tc" style="padding:8px 0">${T('还没有添加产品', 'No products yet')}</div>`}
        </div>
        <div class="card col"><div class="lbl">${T('状况', 'Condition')}</div>${App.seg('set', Object.entries(App.COND).map(([k, v]) => [`rcv.cond=${k}`, t(v)]), `rcv.cond=${f.cond}`, 'block')}</div>
        <div class="card col"><button class="row between" data-a="tog" data-v="rcv.more" style="width:100%"><span class="lbl">${T('更多信息（可选）', 'More details (optional)')}</span>${ic(f.more ? 'chevD' : 'chevR', 18)}</button>
          ${f.more ? `${App.field(T('来源渠道', 'Source channel'), App.input('rcv.channel', { ph: 'Amazon / eBay / …' }))}<div class="split">${App.field(T('承运商', 'Carrier'), App.input('rcv.carrier', { ph: 'UPS' }))}${App.field(T('物流单号', 'Tracking #'), App.input('rcv.tracking', { ph: '1Z…' }))}</div>${rfields.map((fd) => App.field(`${t(fd.label)}${fd.locked ? ' 🔒' : ''}`, App.input(`rcv.cf.${fd.id}`, { ph: T('可不填', 'Optional') }))).join('')}${App.field(T('备注', 'Notes'), App.input('rcv.notes', { area: true }))}` : ''}</div>
        <div class="note-proto">${ic('bot', 14)}<span>${T('可选：把包裹照片发给 Codex，它识别后会提出一条收货记录，你确认后才保存（RCV-04）。', 'Optional: send a parcel photo to Codex; it proposes a receipt that you confirm before saving (RCV-04).')}</span></div>`,
      foot: `<div class="sum">${T(`共 ${total} 件 · 保存后状态为“待处理”`, `${total} pcs · saved as “Pending”`)}</div><button class="btn primary block" data-a="p_rcvSave" ${total ? '' : 'disabled'}>${T('保存收货', 'Save receipt')}</button>`,
    };
  };

  PS.inboundConfirm = (p) => {
    const n = S.find('notices', p.id);
    const f = App.F(`nc-${n.id}`, () => ({ actual: Object.fromEntries(n.items.map((i) => [i.pid, i.qty])), notes: '' }));
    const open = n.state === 'expected';
    const diffs = n.items.filter((i) => Number(f.actual[i.pid]) !== i.qty).length;
    return {
      create: open,
      head: subHead(T('确认到货', 'Confirm inbound'), '', open),
      body: `<div class="card"><div class="row"><span class="tile t-allocated lg">${ic('receive', 22)}</span><div class="grow"><div class="t-h3">${esc(t(n.title))}</div><div class="t-sm c2">${T('预计', 'ETA')} ${App.fmtDate(n.eta)} · ${T('发布人', 'By')} ${esc(App.uname(n.by))}</div></div>${App.pill('inboundNotice', n.state)}</div></div>
        <div class="sec-h">${open ? T('实际收到的数量', 'Actual quantities received') : T('收货结果', 'Result')}</div>
        <div class="group">${n.items.map((i) => {
          const act = open ? Number(f.actual[i.pid]) : (n.actual || n.items).find((x) => x.pid === i.pid).qty;
          const diff = act - i.qty;
          return `<div class="item">${App.ptile(i.pid)}<div class="grow"><div class="bold t-sm ell">${esc(App.pname(i.pid))}</div><div class="meta">${T('预告', 'Expected')} ${i.qty}${diff ? ` · <b style="color:var(--hold)">${diff > 0 ? '+' : ''}${diff}</b>` : ` · <span style="color:var(--available)">${T('一致', 'match')}</span>`}</div></div>${open ? App.stepper('p_ncStep', `${n.id}|${i.pid}`, act, 0) : `<b class="t-num">${act}</b>`}</div>`;
        }).join('')}</div>
        ${open ? App.field(T('备注（有差异时说明一下）', 'Notes (explain differences)'), App.input(`nc-${n.id}.notes`, { area: true })) : ''}
        <div class="note-proto">${ic('process', 13)}<span>${T('转运来的货也先算“待处理”，处理完才变成可用库存。', 'Transfers also start as “Pending” and become available after processing.')}</span></div>`,
      foot: open ? `<div class="sum">${diffs ? T(`${diffs} 项有差异，会通知管理员`, `${diffs} difference(s); admins will be notified`) : T('数量一致', 'All quantities match')}</div><button class="btn primary block" data-a="p_ncSave" data-v="${n.id}">${T('确认收货', 'Confirm receipt')}</button>` : null,
    };
  };

  PS.processForm = (p) => {
    const w = myWh();
    const f = App.F('prc', () => {
      const sel = {};
      if (p.pid) S.db.lines.filter((l) => l.wh === w && l.pid === p.pid && l.state === 'pending').forEach((l) => { sel[l.id] = l.qty; });
      return { sel, steps: { inspect: true, accessories: false, label: true, package: true }, task: p.task || '' };
    });
    const pending = S.db.lines.filter((l) => l.wh === w && l.state === 'pending' && l.qty > 0);
    const total = Object.values(f.sel).reduce((a, q) => a + q, 0);
    const tasks = S.db.tasks.filter((x) => x.wh === w && ['assigned', 'inProgress'].includes(x.state));
    return {
      create: true,
      head: subHead(T('处理', 'Process')),
      body: `<div class="sec-h">${T('选择要处理的货', 'Select items')}<span class="c3">${T('可以只处理一部分', 'Partial is fine')}</span></div>
        <div class="group">${pending.length ? pending.map((l) => {
          const on = f.sel[l.id] != null;
          return `<div class="item tap" data-a="p_prcSel" data-v="${l.id}"><span class="check ${on ? 'on' : ''}">${ic('check', 15, 2.6)}</span><div class="grow"><div class="bold t-sm ell">${esc(App.pname(l.pid))}</div><div class="meta">${T('待处理', 'Pending')} ${l.qty} · ${esc(t(App.COND[l.cond]))} · <span class="t-mono">${l.id}</span></div></div>${on ? `<span data-a="stop">${App.stepper('p_prcStep', l.id, f.sel[l.id], 1, l.qty)}</span>` : ''}</div>`;
        }).join('') : App.empty('check', T('没有待处理的货', 'Nothing pending'))}</div>
        <div class="card col"><div class="lbl">${T('完成的步骤', 'Steps done')}</div><div class="chips">${Object.entries(App.STEPS).map(([k, v]) => `<button class="chip toggle ${f.steps[k] ? 'on' : ''}" data-a="tog" data-v="prc.steps.${k}">${f.steps[k] ? ic('check', 14, 2.4) : ''}${esc(t(v))}</button>`).join('')}</div><a class="link t-sm" data-a="p_doc" data-v="https://example.com/">${ic('link', 14)}${T('查看处理 SOP', 'Processing SOP')}</a></div>
        <div class="card col">${App.field(T('关联任务（可选）', 'Link to task (optional)'), App.input('prc.task', { options: [['', T('不关联', 'None')], ...tasks.map((x) => [x.id, t(x.title)])] }), T('按件计费的任务，提交时会自动带出处理数量', 'For per-piece tasks the quantity is prefilled on submit'))}</div>
        <div class="note-proto">${ic('check', 13)}<span>${T('自己标记完成即可，不需要管理员审核（PRC-02）。', 'You mark it done yourself; no admin approval (PRC-02).')}</span></div>`,
      foot: `<div class="sum">${T(`已选 ${total} 件 · 完成后变为“可用”`, `${total} selected · will become “Available”`)}</div><button class="btn primary block" data-a="p_prcSave" ${total ? '' : 'disabled'}>${T('标记处理完成', 'Mark processed')}</button>`,
    };
  };

  function outKey(p) {
    return `out-${p.id || p.task || 'new'}`;
  }
  function outInit(p) {
    if (p.id) {
      const o = S.find('orders', p.id);
      return { dest: o.dest, boxes: S.clone(o.boxes.length ? o.boxes : [{ items: [], size: '', weight: '' }]), carrier: o.carrier, tracking: o.tracking, notes: o.notes || '' };
    }
    if (p.task) {
      const task = S.find('tasks', p.task);
      const items = task.ship ? task.ship.items.map((i) => ({ ...i, qty: Math.min(i.qty, S.qty(myWh(), i.pid, 'available')) })) : [];
      return { dest: task.ship ? task.ship.dest : '', boxes: [{ items, size: '', weight: '' }], carrier: '', tracking: '', notes: '' };
    }
    const first = S.db.products.find((x) => S.qty(myWh(), x.id, 'available') > 0);
    return { dest: '', boxes: [{ items: first ? [{ pid: first.id, qty: 1 }] : [], size: '', weight: '' }], carrier: '', tracking: '', notes: '' };
  }
  function used(f, pid) {
    return f.boxes.reduce((a, b) => a + b.items.filter((i) => i.pid === pid).reduce((x, i) => x + Number(i.qty || 0), 0), 0);
  }

  PS.outboundForm = (p) => {
    const key = outKey(p);
    const f = App.F(key, () => outInit(p));
    const w = myWh();
    const order = p.id ? S.find('orders', p.id) : null;
    const avail = S.db.products.filter((x) => S.qty(w, x.id, 'available') > 0 || used(f, x.id) > 0);
    const total = f.boxes.reduce((a, b) => a + b.items.reduce((x, i) => x + Number(i.qty || 0), 0), 0);
    const over = avail.some((x) => used(f, x.id) > S.qty(w, x.id, 'available'));
    const task = p.task ? S.find('tasks', p.task) : order && order.task ? S.find('tasks', order.task) : null;
    const box = (b, bi) => `<div class="box-card"><div class="box-h"><span class="box-n">${bi + 1}</span><span class="grow bold">${T(`第 ${bi + 1} 箱`, `Box ${bi + 1}`)}</span><span class="t-sm c2">${b.items.reduce((x, i) => x + Number(i.qty || 0), 0)} ${T('件', 'pcs')}</span>${f.boxes.length > 1 ? `<button class="icon-btn" data-a="p_outRmBox" data-v="${key}|${bi}" title="${T('删除这箱', 'Remove box')}">${ic('trash', 17)}</button>` : ''}</div>
      ${b.items.map((i, ii) => {
        const room = S.qty(w, i.pid, 'available') - used(f, i.pid) + Number(i.qty || 0);
        return `<div class="box-line">${App.input(`${key}.boxes.${bi}.items.${ii}.pid`, { sm: true, options: avail.map((x) => [x.id, `${t(x.name)}（${T('可用', 'avail.')} ${S.qty(w, x.id, 'available')}）`]) })}${App.stepper('p_outStep', `${key}|${bi}|${ii}`, Number(i.qty || 0), 1, room)}<button class="icon-btn" data-a="p_outRmItem" data-v="${key}|${bi}|${ii}">${ic('x', 16)}</button></div>`;
      }).join('') || `<div class="t-sm c3" style="padding:6px 0">${T('这箱还是空的', 'This box is empty')}</div>`}
      <div class="row mt-8"><button class="link t-sm" data-a="p_outAddItem" data-v="${key}|${bi}">${ic('plus', 15, 2.2)}${T('添加产品', 'Add product')}</button><span class="grow"></span><div style="width:92px">${App.input(`${key}.boxes.${bi}.size`, { sm: true, ph: T('尺寸', 'Size') })}</div><div style="width:78px">${App.input(`${key}.boxes.${bi}.weight`, { sm: true, ph: T('重量', 'Weight') })}</div></div></div>`;
    return {
      create: !order,
      head: subHead(order ? T('编辑工单草稿', 'Edit draft order') : T('发货工单', 'Outbound order'), '', !order),
      body: `${task ? `<div class="banner info">${ic('tasks', 17)}<span class="grow ell">${T('来自任务：', 'From task: ')}${esc(t(task.title))}</span></div>` : ''}
        <div class="card col">${App.field(T('目的地', 'Destination'), App.input(`${key}.dest`, { options: [['', T('选择目的地', 'Choose…')], ...S.db.dests.map((d) => [d.id, t(d.name)])] }))}</div>
        <div class="card tight"><div class="lbl" style="margin-bottom:8px">${T('可用库存（装箱后剩余）', 'Available (left after packing)')}</div><div class="chips">${avail.map((x) => {
          const left = S.qty(w, x.id, 'available') - used(f, x.id);
          return `<span class="chip" style="${left < 0 ? 'color:var(--hold);box-shadow:inset 0 0 0 1.5px var(--hold)' : ''}">${esc(t(x.name))} <span class="n">${left}</span></span>`;
        }).join('') || `<span class="t-sm c3">${T('没有可用库存', 'Nothing available')}</span>`}</div></div>
        <div class="sec-h">${T('装箱', 'Boxes')}<span class="c3">${T('每箱内容可以不同', 'Each box can differ')}</span></div>
        ${f.boxes.map(box).join('')}
        <div class="row"><button class="btn outline grow" data-a="p_outAddBox" data-v="${key}">${ic('plus', 16, 2.2)}${T('添加一箱', 'Add box')}</button><button class="btn ghost" data-a="p_outCopyBox" data-v="${key}">${ic('copy', 16)}${T('复制上一箱', 'Copy last')}</button></div>
        <div class="card col"><div class="split">${App.field(T('承运商（可选）', 'Carrier (optional)'), App.input(`${key}.carrier`, { ph: 'UPS / Canada Post' }))}${App.field(T('物流单号（可选）', 'Tracking (optional)'), App.input(`${key}.tracking`))}</div>${App.field(T('备注', 'Notes'), App.input(`${key}.notes`, { area: true }))}</div>
        <div class="note-proto">${ic('box', 13)}<span>${T('提交后这些货变为“已占用”：仍算在库，但不再算可用。管理员确认完成后才扣减库存。', 'On submit the items become “Allocated”: still on hand but not available. Stock is deducted when an admin completes the order.')}</span></div>`,
      foot: `<div class="sum">${T(`${f.boxes.length} 箱 · ${total} 件`, `${f.boxes.length} box(es) · ${total} pcs`)}${over ? ` · <b style="color:var(--hold)">${T('超出可用数量', 'exceeds available')}</b>` : ''}</div><div class="row"><button class="btn ghost" style="height:52px;border-radius:16px" data-a="p_outSave" data-v="${key}|draft|${p.id || ''}|${p.task || ''}">${T('存草稿', 'Save draft')}</button><button class="btn primary block grow" data-a="p_outSave" data-v="${key}|submit|${p.id || ''}|${p.task || ''}" ${!total || !f.dest || over ? 'disabled' : ''}>${T('提交工单', 'Submit order')}</button></div>`,
    };
  };

  PS.countForm = () => {
    const w = myWh();
    const f = App.F('cnt', { actual: {} });
    const prods = S.db.products.filter((x) => S.summary(w, x.id).onHand > 0);
    const dismissed = S.db.counts.find((c) => c.wh === w && c.state === 'dismissed' && !c.redone);
    const diffN = prods.filter((x) => f.actual[x.id] !== '' && f.actual[x.id] != null && Number(f.actual[x.id]) !== S.summary(w, x.id).onHand).length;
    const filled = prods.filter((x) => f.actual[x.id] !== '' && f.actual[x.id] != null).length;
    return {
      create: true,
      head: subHead(T('盘点', 'Stock count')),
      body: `${dismissed ? `<div class="banner bad">${ic('alert', 17)}<span class="grow">${T('管理员请你重新盘点：', 'Recount requested: ')}${esc(dismissed.reason || '')}</span></div>` : ''}
        <div class="t-sm c2">${T('数一下家里实际有多少（含待处理、已占用、暂扣），只填你数过的。', 'Count what is physically in the house (incl. pending, allocated, on hold). Fill only what you counted.')}</div>
        <div class="group">${prods.map((x) => {
          const exp = S.summary(w, x.id).onHand;
          const v = f.actual[x.id];
          const has = v !== '' && v != null;
          const d = has ? Number(v) - exp : 0;
          return `<div class="item">${App.ptile(x.id)}<div class="grow"><div class="bold t-sm ell">${esc(t(x.name))}</div><div class="meta">${T('系统在库', 'System on hand')} ${exp}${has ? (d ? ` · <b style="color:var(--hold)">${d > 0 ? '+' : ''}${d}</b>` : ` · <span style="color:var(--available)">✓</span>`) : ''}</div></div>${App.input(`cnt.actual.${x.id}`, { num: true, ph: String(exp), cls: 'num', r: true })}</div>`;
        }).join('')}</div>`,
      foot: `<div class="sum">${T(`已填 ${filled} 项 · ${diffN} 项有差异`, `${filled} counted · ${diffN} difference(s)`)}</div><button class="btn primary block" data-a="p_cntSave" ${filled ? '' : 'disabled'}>${T('提交盘点', 'Submit count')}</button>`,
    };
  };

  PS.tasks = () => {
    const w = myWh();
    const f = App.F('tasks', { tab: 'open' });
    const groups = { open: ['assigned', 'inProgress'], review: ['submitted'], done: ['approved', 'cancelled'] };
    const list = S.db.tasks.filter((x) => x.wh === w && groups[f.tab].includes(x.state));
    const n = (k) => S.db.tasks.filter((x) => x.wh === w && groups[k].includes(x.state)).length;
    return {
      tabs: 'tasks',
      head: largeHead(T('任务', 'Tasks')),
      body: `${App.seg('set', [['tasks.tab=open', `${T('进行中', 'Open')} ${n('open')}`], ['tasks.tab=review', `${T('待审核', 'In review')} ${n('review')}`], ['tasks.tab=done', `${T('已结束', 'Closed')} ${n('done')}`]], `tasks.tab=${f.tab}`, 'block')}
        <div class="group">${list.length ? list.map((x) => `<button class="item" ${nav('task', { id: x.id })}><span class="tile t-${App.TONE_OF('task', x.state)}">${ic('tasks', 18)}</span><div class="grow"><div class="bold ell">${esc(t(x.title))}</div><div class="meta">${T('截止', 'Due')} ${App.fmtAgo(x.due)} · ${rewardText(x)}</div></div><div class="col" style="align-items:flex-end;gap:4px">${App.pill('task', x.state)}${x.selfApproved ? `<span class="self-flag">${T('自审', 'self')}</span>` : ''}</div></button>`).join('') : App.empty('tasks', T('这里没有任务', 'No tasks here'))}</div>
        <div class="note-proto">${ic('users', 13)}<span>${T('任务由管理员指派给你；小任务也可以没有报酬。', 'Tasks are assigned to you by an admin; small tasks may have no reward.')}</span></div>`,
    };
  };

  PS.task = (p) => {
    const x = S.find('tasks', p.id);
    if (!x || x.assignee !== UI.persona) return { head: subHead('—'), body: '' };
    const done = processedFor(x.id);
    const c = ctx();
    const can = (ev) => S.can(c, 'task', x, ev);
    const acts = [];
    if (can('start').ok) acts.push(App.abtn('phone', 'task', x, 'start', T('开始任务', 'Start task'), 'p_taskStart', x.id, 'primary block', 'check'));
    if (x.state === 'inProgress') {
      acts.push(`<button class="btn soft block" style="height:48px" ${nav('processForm', { task: x.id })}>${ic('process', 18)}${T('为这个任务处理货', 'Process items for this task')}</button>`);
      if (x.ship) acts.push(`<button class="btn soft block" style="height:48px" ${nav('outboundForm', { task: x.id })}>${ic('truck', 18)}${T('从此任务生成发货工单', 'Generate outbound order')}</button>`);
      const sub = can('submit');
      acts.push(sub.ok ? `<button class="btn primary block" ${nav('taskSubmit', { id: x.id })}>${ic('send', 17)}${T('提交结果', 'Submit result')}</button>` : '');
    }
    const status = x.state === 'submitted' ? T('已提交，等待管理员审核', 'Submitted; waiting for review') : x.state === 'approved' ? T('已通过，报酬已进入未结算', 'Approved; reward added to unsettled') : x.state === 'cancelled' ? T('任务已取消', 'Task cancelled') : '';
    return {
      head: subHead(T('任务详情', 'Task')),
      body: `<div class="card"><div class="row gap-6">${catPill(x)}${App.pill('task', x.state)}${x.selfApproved ? `<span class="self-flag">${T('自审通过', 'Self-approved')}</span>` : ''}</div><div class="t-h2 mt-12">${esc(t(x.title))}</div><div class="c2 mt-8 t-sm" style="line-height:1.55">${esc(t(x.desc))}</div>
        <div class="divider mt-16"></div><div class="mt-12">${App.kv([[T('截止', 'Due'), `${App.fmtDate(x.due)} <span class="c3">(${App.fmtAgo(x.due)})</span>`], [T('报酬', 'Reward'), `<span class="money">${rewardText(x)}</span>`], x.reward.type === 'piece' ? [T('已关联处理', 'Processed for task'), `${done} ${T('件', 'pcs')}`] : null, [T('发布人', 'Assigned by'), esc(App.uname(x.by))]])}</div></div>
        ${x.rejectReason && x.state === 'inProgress' ? `<div class="banner bad">${ic('alert', 17)}<span class="grow">${T('被驳回：', 'Rejected: ')}${esc(x.rejectReason)}</span></div>` : ''}
        ${x.docs.length ? `<div class="group">${x.docs.map((d) => `<button class="item" data-a="p_doc" data-v="${esc(d.url)}"><span class="tile t-allocated">${ic('file', 18)}</span><div class="grow"><div class="bold t-sm">${esc(t(d.title))}</div><div class="meta">${T('外部链接', 'External link')}</div></div>${ic('link', 16)}</button>`).join('')}</div>` : ''}
        ${x.submit && x.state !== 'inProgress' ? `<div class="card tight"><div class="lbl">${T('提交的结果', 'Submitted result')}</div><div class="t-sm mt-8">${x.reward.type === 'piece' ? `${T('完成数量', 'Quantity')} <b>${x.submit.qty}</b> · ` : ''}${esc(t(x.submit.notes) || '—')}</div></div>` : ''}
        ${status ? `<div class="banner info">${ic('check', 17)}<span class="grow">${status}</span></div>` : ''}
        ${App.attachments('phone', 'task', x.id)}
        ${acts.length ? `<div class="col">${acts.join('')}</div>` : ''}
        <button class="link" style="align-self:center" ${nav('history', { entity: 'task', id: x.id })}>${ic('history', 15)}${T('变更历史', 'History')}</button>`,
    };
  };

  PS.taskSubmit = (p) => {
    const x = S.find('tasks', p.id);
    if (!x || x.assignee !== UI.persona) return sheetHead(T('任务不可用', 'Task unavailable'));
    const pre = processedFor(x.id) || (x.ship ? x.ship.items.reduce((a, i) => a + i.qty, 0) : 0);
    const f = App.F(`ts-${x.id}`, () => ({ qty: pre, notes: '', link: '' }));
    const amount = x.reward.type === 'piece' ? x.reward.unit * Number(f.qty || 0) : x.reward.type === 'fixed' ? x.reward.amount : 0;
    return `${sheetHead(T('提交任务结果', 'Submit result'), esc(t(x.title)))}
      <div class="col">${x.reward.type === 'piece' ? `<div class="card flat"><div class="row between"><div><div class="bold">${T('完成数量', 'Quantity done')}</div><div class="t-xs c2">${T(`已从处理记录带出 ${processedFor(x.id)} 件`, `${processedFor(x.id)} prefilled from processing`)}</div></div>${App.stepper('p_tsStep', x.id, Number(f.qty || 0), 0)}</div></div>` : ''}
      ${App.field(T('说明', 'Notes'), App.input(`ts-${x.id}.notes`, { area: true, ph: T('做了什么、有没有问题', 'What was done, any issues') }))}
      ${App.field(T('外部参考链接（可选）', 'External reference URL (optional)'), App.input(`ts-${x.id}.link`, { type: 'url' }))}
      ${App.attachments('phone', 'task', x.id)}
      ${amount ? `<div class="row between t-sm"><span class="c2">${T('预计报酬（以管理员审核为准）', 'Expected reward (final after review)')}</span><b class="money">${App.fmtMoney(amount, x.reward.currency)}</b></div>` : ''}
      ${App.abtn('phone', 'task', x, 'submit', T('提交', 'Submit'), 'p_taskSubmit', x.id, 'primary block', 'send')}</div>`;
  };

  PS.me = () => {
    const u = me();
    const w = S.wh(u.wh);
    const un = S.unsettled(u.wh);
    const dual = u.roles.includes('admin');
    const orders = S.db.orders.filter((o) => o.wh === u.wh && ['draft', 'submitted'].includes(o.state)).length;
    const reqs = S.db.requests.filter((r) => r.wh === u.wh && r.state === 'submitted').length;
    const unread = S.unread(u.id);
    const row = (s, icon, tone, label, right = '') => `<button class="item" ${nav(s)}><span class="tile t-${tone}">${ic(icon, 18)}</span><span class="grow bold">${label}</span>${right}<span class="chev">${ic('chevR', 18)}</span></button>`;
    const cnt = (n, red) => (n ? `<span class="badge-n ${red ? 'red' : ''}">${n}</span>` : '');
    return {
      tabs: 'me',
      head: largeHead(T('我的', 'Me')),
      body: `<div class="card"><div class="row">${App.avatar(u.wh)}<div class="grow"><div class="t-h3">${esc(t(u.name))}</div><div class="t-sm c2">@${esc(u.username)} · ${esc(w.city)}, ${esc(w.region)}</div></div></div><div class="row gap-6 mt-12"><span class="pill accent nodot">${T('合作伙伴', 'Partner')}</span>${dual ? `<span class="pill violet nodot">${T('管理员', 'Admin')}</span>` : ''}</div></div>
        <button class="card" ${nav('statements')} style="text-align:left;width:100%"><div class="row between"><span class="lbl">${T('未结算', 'Unsettled')}</span>${ic('chevR', 18)}</div><div class="t-title mt-8" style="font-size:26px">${App.fmtTotals(un)}</div><div class="t-sm c2 mt-4">${T('折合约', '≈')} ${App.fmtMoney(Math.round(S.totalCNY(un)), 'CNY')} · ${T('汇率由管理员维护', 'rates kept by admins')}</div></button>
        <div class="group">${row('outboundList', 'truck', 'available', T('发货工单', 'Outbound orders'), cnt(orders))}${row('receipts', 'receive', 'allocated', T('收货记录', 'Receipts'))}${row('requests', 'wallet', 'pending', T('报销 / 核销', 'Requests'), cnt(reqs))}${row('statements', 'receipt', 'available', T('结算单', 'Statements'))}${row('messages', 'bell', 'violet', T('站内信', 'Messages'), cnt(unread, true))}</div>
        <div class="group">${row('fields', 'tag', 'neutral', T('自定义字段', 'Custom fields'))}${row('devices', 'phone', 'neutral', T('登录设备与 AI', 'Devices and AI'))}${row('password', 'lock', 'neutral', T('修改密码', 'Change password'))}</div>
        <div class="card col"><div class="row between"><span class="bold">${T('语言', 'Language')}</span>${App.seg('lang', [['zh', '中文'], ['en', 'English']], UI.lang)}</div><div class="row between"><span class="bold">${T('外观', 'Appearance')}</span>${App.seg('theme', [['system', T('系统', 'System')], ['light', T('浅色', 'Light')], ['dark', T('深色', 'Dark')]], UI.theme)}</div></div>
        ${dual ? `<div class="group"><button class="item" ${nav('admin:overview')}><span class="tile t-violet">${ic('monitor', 18)}</span><div class="grow"><div class="bold">${T('切换到管理视图', 'Switch to admin view')}</div><div class="meta">${T('你同时是管理员', 'You are also an admin')}</div></div>${ic('chevR', 18)}</button></div>` : ''}
        <button class="btn danger block" data-a="p_logout">${ic('logout', 18)}${T('退出登录', 'Log out')}</button>`,
    };
  };

  PS.outboundList = () => {
    const list = S.db.orders.filter((o) => o.wh === myWh());
    return {
      head: subHead(T('发货工单', 'Outbound orders'), `<button class="icon-btn" ${nav('outboundForm')}>${ic('plus', 20, 2.2)}</button>`),
      body: `<div class="group">${list.length ? list.map((o) => {
        const pcs = o.boxes.reduce((a, b) => a + b.items.reduce((x, i) => x + i.qty, 0), 0);
        return `<button class="item" ${nav('outboundOrder', { id: o.id })}><span class="tile t-${App.TONE_OF('outboundOrder', o.state)}">${ic('truck', 18)}</span><div class="grow"><div class="bold ell">${esc(t(S.db.dests.find((d) => d.id === o.dest)?.name || { zh: '未选目的地', en: 'No destination' }))}</div><div class="meta">${o.boxes.length} ${T('箱', 'box(es)')} · ${pcs} ${T('件', 'pcs')} · ${App.fmtAgo(o.created)}</div></div>${App.pill('outboundOrder', o.state)}</button>`;
      }).join('') : App.empty('truck', T('还没有发货工单', 'No outbound orders'))}</div>`,
    };
  };

  PS.outboundOrder = (p) => {
    const o = S.find('orders', p.id);
    if (!o || o.wh !== myWh()) return { head: subHead('—'), body: '' };
    const f = App.F(`ord-${o.id}`, { reason: '' });
    const task = o.task ? S.find('tasks', o.task) : null;
    const c = ctx();
    const acts = [];
    if (o.state === 'draft') {
      const ed = S.can(c, 'outboundOrder', o, 'edit');
      acts.push(ed.ok ? `<button class="btn soft block" style="height:48px" ${nav('outboundForm', { id: o.id })}>${ic('edit', 17)}${T('编辑草稿', 'Edit draft')}</button>` : '');
      acts.push(App.abtn('phone', 'outboundOrder', o, 'submit', T('提交工单', 'Submit order'), 'p_ordSubmit', o.id, 'primary block', 'send'));
      acts.push(App.abtn('phone', 'outboundOrder', o, 'discard', T('丢弃草稿', 'Discard draft'), 'p_ordCancel', o.id, 'danger block', 'trash'));
    }
    if (o.state === 'submitted') {
      acts.push(App.abtn('phone', 'outboundOrder', o, 'recall', T('撤回修改（释放库存）', 'Recall to edit (release stock)'), 'p_ordRecall', o.id, 'soft block', 'refresh'));
      acts.push(App.input(`ord-${o.id}.reason`, { ph: T('取消原因（必填）', 'Cancel reason (required)') }));
      acts.push(App.abtn('phone', 'outboundOrder', o, 'cancel', T('取消工单', 'Cancel order'), 'p_ordCancel', o.id, 'danger block', 'x'));
    }
    return {
      head: subHead(T('工单详情', 'Order')),
      body: `<div class="card"><div class="row"><span class="tile t-${App.TONE_OF('outboundOrder', o.state)} lg">${ic('truck', 22)}</span><div class="grow"><div class="t-h3">${esc(t(S.db.dests.find((d) => d.id === o.dest)?.name || { zh: '未选目的地', en: 'No destination' }))}</div><div class="t-sm c2"><span class="t-mono">${o.id}</span> · ${App.fmtAgo(o.created)}</div></div>${App.pill('outboundOrder', o.state)}</div>
        ${task ? `<button class="item tap mt-12" style="border-radius:12px;background:var(--surface-2);min-height:44px" ${nav('task', { id: task.id })}>${ic('tasks', 16)}<span class="grow t-sm ell">${esc(t(task.title))}</span>${ic('chevR', 16)}</button>` : ''}
        ${o.rlock ? `<div class="lockbox mt-12">${ic('lock', 15)}<span>${T('已完成并锁定，只有管理员可以解锁', 'Completed and locked; only admins can unlock')}</span></div>` : ''}</div>
        ${o.boxes.map((b, bi) => `<div class="box-card"><div class="box-h"><span class="box-n">${bi + 1}</span><span class="grow bold">${T(`第 ${bi + 1} 箱`, `Box ${bi + 1}`)}</span><span class="t-xs c3">${esc([b.size, b.weight].filter(Boolean).join(' · '))}</span></div>${b.items.map((i) => `<div class="box-line"><span class="grow t-sm">${esc(App.pname(i.pid))}</span><b class="t-num">× ${i.qty}</b></div>`).join('')}</div>`).join('') || `<div class="card">${App.empty('box', T('还没有装箱', 'No boxes yet'))}</div>`}
        ${o.carrier || o.tracking ? `<div class="card tight">${App.kv([[T('承运商', 'Carrier'), esc(o.carrier || '—')], [T('物流单号', 'Tracking'), esc(o.tracking || '—')]])}</div>` : ''}
        ${acts.filter(Boolean).length ? `<div class="col">${acts.filter(Boolean).join('')}</div>` : ''}
        ${App.attachments('phone', 'outboundOrder', o.id)}
        <button class="link" style="align-self:center" ${nav('history', { entity: 'outboundOrder', id: o.id })}>${ic('history', 15)}${T('变更历史', 'History')}</button>`,
    };
  };

  PS.receipts = () => {
    const list = S.db.receipts.filter((r) => r.wh === myWh());
    return {
      head: subHead(T('收货记录', 'Receipts')),
      body: `<div class="group">${list.length ? list.map((r) => `<div class="item"><span class="tile t-allocated">${ic('receive', 18)}</span><div class="grow"><div class="bold t-sm ell">${r.items.map((i) => `${App.pname(i.pid)} ×${i.qty}`).join('，')}</div><div class="meta">${esc(t(App.RCV_TYPE[r.type]))} · ${esc(t(App.COND[r.cond]))} · ${App.fmtAgo(r.t)}${r.notice ? ` · ${T('来自到货预告', 'from notice')}` : ''}</div></div><span class="t-mono c3">${r.id}</span></div>`).join('') : App.empty('receive', T('还没有收货记录', 'No receipts yet'))}</div>`,
    };
  };

  PS.requests = () => {
    const list = S.db.requests.filter((r) => r.user === UI.persona);
    return {
      head: subHead(T('报销 / 核销', 'Requests'), `<button class="icon-btn" ${nav('requestForm')}>${ic('plus', 20, 2.2)}</button>`),
      body: `<div class="card tight t-sm c2" style="line-height:1.55"><b style="color:var(--text)">${T('报销', 'Reimbursement')}</b>${T('：自己垫钱买了耗材等。', ': you paid for supplies.')}<br><b style="color:var(--text)">${T('核销', 'Work claim')}</b>${T('：做了活但管理员没来得及发任务，申请报酬。', ': you did work without a task and ask to be paid.')}</div>
        <div class="group">${list.length ? list.map((r) => `<button class="item" ${nav('request', { id: r.id })}><span class="tile t-${App.TONE_OF('request', r.state)}">${ic(r.kind === 'reimb' ? 'receipt' : 'wallet', 18)}</span><div class="grow"><div class="bold ell">${esc(t(r.desc))}</div><div class="meta">${r.kind === 'reimb' ? T('报销', 'Reimbursement') : T('核销', 'Work claim')} · ${App.fmtAgo(r.created)}</div></div><div class="col" style="align-items:flex-end;gap:4px"><b class="money t-sm">${App.fmtMoney(r.approved ?? r.amount, r.currency)}</b>${App.pill('request', r.state)}</div></button>`).join('') : App.empty('wallet', T('还没有申请', 'No requests yet'))}</div>`,
    };
  };

  PS.requestForm = (p) => {
    const f = App.F('req', () => ({ kind: 'reimb', desc: '', amount: '', currency: 'CAD', date: App.isoDay(Date.now()), task: p.task || '' }));
    const tasks = S.db.tasks.filter((x) => x.wh === myWh() && x.state !== 'cancelled');
    return {
      create: true,
      head: subHead(T('新申请', 'New request')),
      body: `${App.seg('set', [['req.kind=reimb', T('报销', 'Reimbursement')], ['req.kind=claim', T('核销', 'Work claim')]], `req.kind=${f.kind}`, 'block')}
        <div class="t-sm c2">${f.kind === 'reimb' ? T('垫付了耗材、运费等费用。', 'You paid for supplies, shipping, etc.') : T('做了活但没有对应任务，申请报酬。', 'You did work without a task and ask to be paid.')}</div>
        <div class="card col">${App.field(T('说明', 'Description'), App.input('req.desc', { ph: f.kind === 'reimb' ? T('例：买气泡膜和胶带', 'e.g. bubble wrap and tape') : T('例：帮忙转运 2 箱', 'e.g. forwarded 2 boxes') }))}
          ${App.field(T('金额', 'Amount'), `<div class="row">${App.input('req.amount', { num: true, ph: '0.00' })}</div>`)}
          ${App.seg('set', ['CNY', 'USD', 'CAD', 'USDT'].map((c) => [`req.currency=${c}`, c]), `req.currency=${f.currency}`, 'block')}
          ${App.field(T('日期', 'Date'), App.input('req.date', { type: 'date' }))}
          ${App.field(T('关联任务（可选）', 'Related task (optional)'), App.input('req.task', { options: [['', T('不关联', 'None')], ...tasks.map((x) => [x.id, t(x.title)])] }))}</div>`,
      foot: `<button class="btn primary block" data-a="p_reqSave">${ic('send', 17)}${T('提交申请', 'Submit')}</button>`,
    };
  };

  PS.request = (p) => {
    const r = S.find('requests', p.id);
    if (!r || r.user !== UI.persona) return sheetHead(T('申请不可用', 'Request unavailable'));
    return `${sheetHead(t(r.desc), `${r.kind === 'reimb' ? T('报销', 'Reimbursement') : T('核销', 'Work claim')} · ${App.pill('request', r.state)}`)}
      <div class="card flat">${App.kv([[T('申请金额', 'Requested'), `<span class="money">${App.fmtMoney(r.amount, r.currency)}</span>`], r.approved != null ? [T('通过金额', 'Approved'), `<span class="money" style="color:var(--available)">${App.fmtMoney(r.approved, r.currency)}</span>`] : null, [T('日期', 'Date'), App.fmtDate(r.date)], r.task ? [T('关联任务', 'Task'), esc(r.task)] : null, r.rejectReason ? [T('驳回原因', 'Reason'), esc(r.rejectReason)] : null])}</div>
      ${r.selfApproved ? `<div class="mt-12"><span class="self-flag">${T('自审通过（双重身份）', 'Self-approved (dual role)')}</span></div>` : ''}
      ${r.state === 'submitted' ? `<div class="mt-16"><div class="mt-8">${App.abtn('phone', 'request', r, 'withdraw', T('撤回申请', 'Withdraw'), 'p_reqWithdraw', r.id, 'danger block', 'x')}</div></div>` : ''}
      ${App.attachments('phone', 'request', r.id)}
      <button class="link mt-12" ${nav('history', { entity: 'request', id: r.id })}>${ic('history', 15)}${T('变更历史', 'History')}</button>`;
  };

  PS.statements = () => {
    const w = myWh();
    const open = S.db.stl.filter((l) => l.wh === w && l.state === 'unsettled');
    const sts = S.db.statements.filter((s) => s.wh === w);
    return {
      head: subHead(T('结算', 'Settlement')),
      body: `<div class="card"><div class="lbl">${T('未结算', 'Unsettled')}</div><div class="t-title mt-8" style="font-size:26px">${App.fmtTotals(S.unsettled(w))}</div><div class="t-sm c2 mt-4">${T('按需结算，没有固定周期', 'Settled on demand; no fixed period')}</div></div>
        <div class="sec-h">${T('未结算明细', 'Unsettled lines')}</div>
        <div class="group plain">${open.length ? open.map((l) => `<div class="item"><div class="grow"><div class="t-sm bold ell">${esc(t(l.title))}</div><div class="meta">${App.fmtAgo(l.created)}${l.self ? ` · <span class="self-flag">${T('自审', 'self')}</span>` : ''}</div></div><b class="money">${App.fmtMoney(l.amount, l.currency)}</b></div>`).join('') : `<div class="item t-sm c3">${T('没有未结算的项目', 'Nothing unsettled')}</div>`}</div>
        <div class="sec-h">${T('结算单', 'Statements')}</div>
        <div class="group">${sts.length ? sts.map((s) => `<button class="item" ${nav('statement', { id: s.id })}><span class="tile t-${App.TONE_OF('statement', s.state)}">${ic('receipt', 18)}</span><div class="grow"><div class="bold money">${App.fmtTotals(s.totals)}</div><div class="meta">${App.fmtDate(s.created)} · ${s.lines.length} ${T('项', 'lines')}</div></div>${App.pill('statement', s.state)}</button>`).join('') : App.empty('receipt', T('还没有结算单', 'No statements yet'))}</div>`,
    };
  };

  PS.statement = (p) => {
    const s = S.find('statements', p.id);
    return {
      head: subHead(T('结算单', 'Statement')),
      body: `<div class="card"><div class="row between"><span class="t-mono c3">${s.id}</span>${App.pill('statement', s.state)}</div><div class="t-title mt-8" style="font-size:28px">${App.fmtTotals(s.totals)}</div><div class="t-sm c2 mt-4">${T('折合约', '≈')} ${App.fmtMoney(Math.round(S.totalCNY(s.totals)), 'CNY')}</div>
        ${s.paid ? `<div class="divider mt-12"></div><div class="mt-12">${App.kv([[T('付款方式', 'Method'), esc(s.paid.method)], [T('参考号', 'Reference'), esc(s.paid.ref || '—')], [T('付款时间', 'Paid'), App.fmtDate(s.paid.t)]])}</div>` : ''}
        ${s.rlock ? `<div class="lockbox mt-12">${ic('lock', 15)}<span>${T('已付款并锁定', 'Paid and locked')}</span></div>` : ''}</div>
        <div class="sec-h">${T('明细', 'Lines')}</div>
        <div class="group plain">${s.lines.map((id) => S.find('stl', id)).map((l) => `<div class="item"><span class="grow t-sm">${esc(t(l.title))}</span><b class="money">${App.fmtMoney(l.amount, l.currency)}</b></div>`).join('')}</div>
        <div class="note-proto">${ic('eye', 13)}<span>${T('只记录金额，不接入真实支付（STL-02）。', 'Amounts are recorded only; no real payment (STL-02).')}</span></div>`,
    };
  };

  function openLink(m) {
    const l = m.link;
    if (!l) return;
    const map = { task: ['task', { id: l.id }], notice: ['inboundConfirm', { id: l.id }], statement: ['statement', { id: l.id }], request: ['request', { id: l.id }], order: ['outboundOrder', { id: l.id }], field: ['fields', {}], count: ['countForm', {}] };
    const target = map[l.type];
    if (target) App.pgo(target[0], target[1]);
  }

  PS.messages = () => {
    const f = App.F('msgs', { tab: 'all' });
    let list = S.inbox(UI.persona);
    if (f.tab === 'action') list = list.filter((m) => m.level === 'action' && m.state !== 'done');
    return {
      head: subHead(T('站内信', 'Messages'), `<button class="icon-btn" data-a="p_msgAll" title="${T('全部已读', 'Mark all read')}">${ic('check', 19)}</button><button class="icon-btn" ${nav('compose')}>${ic('edit', 18)}</button>`),
      body: `${App.seg('set', [['msgs.tab=all', T('全部', 'All')], ['msgs.tab=action', `${T('需处理', 'Action required')} ${S.inbox(UI.persona).filter((m) => m.level === 'action' && m.state !== 'done').length}`]], `msgs.tab=${f.tab}`, 'block')}
        <div class="group">${list.length ? list.map((m) => `<button class="item ${m.state === 'unread' ? 'unread' : ''}" data-a="p_msgOpen" data-v="${m.id}"><span class="tile ${m.level === 'action' && m.state !== 'done' ? '' : 't-neutral'}">${ic(m.level === 'action' ? 'bell' : 'msg', 18)}</span><div class="grow"><div class="bold t-sm" style="line-height:1.35">${esc(t(m.title))}${m.count > 1 ? ` <span class="badge-n">×${m.count}</span>` : ''}</div>${m.body ? `<div class="meta ell">${esc(m.body)}</div>` : ''}<div class="t-xs c3 mt-4">${esc(App.uname(m.from))} · ${App.fmtAgo(m.t)}</div></div>${m.level === 'action' ? (m.state === 'done' ? App.pill('message', 'done') : `<span class="pill accent">${T('需处理', 'Action')}</span>`) : ''}</button>`).join('') : App.empty('bell', T('没有消息', 'No messages'))}</div>
        <div class="note-proto">${ic('bot', 13)}<span>${T('Codex 的定时任务可以通过 MCP 读取未读消息并帮你总结（MSG-07）。', 'A scheduled Codex automation can read unread messages via MCP and summarize them (MSG-07).')}</span></div>`,
    };
  };

  PS.compose = () => {
    App.F('cmp', { title: '', body: '' });
    return `${sheetHead(T('写消息给管理员', 'Message the admins'))}<div class="col">${App.field(T('标题', 'Subject'), App.input('cmp.title', { ph: T('例：门口多了一个包裹', 'e.g. an extra parcel arrived') }))}${App.field(T('内容', 'Message'), App.input('cmp.body', { area: true }))}<button class="btn primary block" data-a="p_cmpSend">${ic('send', 17)}${T('发送', 'Send')}</button></div>`;
  };

  PS.fields = () => {
    const w = myWh();
    const all = S.db.fields.filter((fd) => fd.state !== 'deleted' && fd.vis !== 'admin' && (fd.scope === 'global' || fd.scope === w));
    const ENT = { stockLine: T('库存行', 'Stock line'), receipt: T('收货', 'Receipt'), outboundOrder: T('发货工单', 'Outbound order'), task: T('任务', 'Task'), request: T('申请', 'Request'), product: T('产品', 'Product') };
    const item = (fd) => {
      const mine = fd.state === 'local';
      const fk = `fld-${fd.id}`;
      App.F(fk, () => ({ label: t(fd.label) }));
      return `<div class="item"><span class="tile ${mine ? 't-violet' : 't-allocated'}">${ic(fd.locked ? 'lock' : 'tag', 17)}</span><div class="grow">${mine && !fd.locked ? App.input(`${fk}.label`, { sm: true }) : `<div class="bold t-sm">${esc(t(fd.label))}</div>`}<div class="meta">${ENT[fd.entity]} · ${fd.type}${fd.locked ? ` · ${T('已锁定：不能删，可以不填', 'Locked: cannot delete, may leave empty')}` : ''}</div></div>${mine ? (fd.locked ? '' : `<div class="row gap-4"><button class="btn xs soft" data-a="p_fldRename" data-v="${fd.id}">${T('改名', 'Rename')}</button>${App.abtn('phone', 'customField', fd, 'delete', T('删除', 'Delete'), 'p_fldDelete', fd.id, 'xs danger')}</div>`) : `<span class="pill nodot">${T('全局', 'Global')}</span>`}</div>`;
    };
    const local = all.filter((x) => x.state === 'local');
    return {
      head: subHead(T('自定义字段', 'Custom fields'), `<button class="icon-btn" ${nav('fieldForm')}>${ic('plus', 20, 2.2)}</button>`),
      body: `<div class="card tight t-sm c2" style="line-height:1.55">${T('给记录加自定义字段。你加的字段只对自己仓生效，管理员会收到通知，也可能把它应用到所有仓或锁定。', 'Add custom fields to records. Yours apply only to your warehouse; admins are notified and may apply them to everyone or lock them.')}</div>
        <div class="sec-h">${T('我的字段', 'My fields')}</div>${local.length ? `<div class="group">${local.map(item).join('')}</div>` : `<div class="card tight">${App.empty('tag', T('还没有自己的字段', 'No fields of your own yet'))}</div>`}
        <div class="sec-h">${T('管理员设置的字段', 'Fields from admins')}</div><div class="group">${all.filter((x) => x.state === 'global').map(item).join('')}</div>
        `,
    };
  };

  PS.fieldForm = () => {
    App.F('fld', () => ({ entity: 'stockLine', label: '', type: 'text', options: '' }));
    return `${sheetHead(T('新建字段（仅本仓）', 'New field (my warehouse)'))}<div class="col">
      ${App.field(T('用在', 'Applies to'), App.input('fld.entity', { options: [['stockLine', T('库存行', 'Stock line')], ['receipt', T('收货', 'Receipt')], ['outboundOrder', T('发货工单', 'Outbound order')], ['task', T('任务', 'Task')], ['request', T('申请', 'Request')]] }))}
      ${App.field(T('字段名', 'Name'), App.input('fld.label', { ph: T('例：批次号', 'e.g. Batch #') }))}
      ${App.field(T('类型', 'Type'), App.input('fld.type', { options: [['text', T('文本', 'Text')], ['number', T('数字', 'Number')], ['date', T('日期', 'Date')], ['select', T('单选', 'Single select')], ['checkbox', T('勾选', 'Checkbox')], ['money', T('金额', 'Money')], ['link', T('链接', 'Link')]] }))}
      ${App.getPath(UI.form, 'fld.type') === 'select' ? App.field(T('选项（逗号分隔）', 'Options (comma separated)'), App.input('fld.options')) : ''}
      <button class="btn primary block" data-a="p_fldSave">${T('创建字段', 'Create field')}</button></div>`;
  };

  PS.devices = () => {
    const sessions = S.db.sessions.filter((s) => s.user === UI.persona && s.state === 'active');
    const ai = S.db.ai.filter((x) => x.user === UI.persona && x.state === 'active');
    return {
      head: subHead(T('登录设备与 AI', 'Devices and AI')),
      body: `<div class="sec-h">${T('已登录设备', 'Signed-in devices')}</div>
        <div class="group">${sessions.map((s) => `<div class="item"><span class="tile t-neutral">${ic(s.device.includes('Windows') ? 'monitor' : 'phone', 18)}</span><div class="grow"><div class="bold t-sm">${esc(s.device)}</div><div class="meta">${s.current ? `<span style="color:var(--available)">${T('本机', 'This device')}</span> · ` : ''}${T('最近活动', 'Last active')} ${App.fmtAgo(s.last)}</div></div>${s.current ? '' : `<button class="btn xs danger" data-a="p_sessRevoke" data-v="${s.id}">${T('移除', 'Revoke')}</button>`}</div>`).join('')}</div>
        <div class="sec-h">${T('AI 连接', 'AI connections')}</div>
        <div class="group">${ai.length ? ai.map((x) => `<div class="item"><span class="tile t-violet">${ic('bot', 18)}</span><div class="grow"><div class="bold t-sm">${esc(x.client)}</div><div class="meta">${x.access === 'readOnly' ? T('只读', 'Read only') : T('可读写', 'Read and write')} · ${T('最近使用', 'Last used')} ${App.fmtAgo(x.last)}</div></div><button class="btn xs danger" data-a="p_aiRevoke" data-v="${x.id}">${T('断开', 'Disconnect')}</button></div>`).join('') : `<div class="item t-sm c3">${T('没有 AI 连接', 'No AI connections')}</div>`}</div>
        <div class="card tight t-sm c2" style="line-height:1.55">${ic('bot', 15)} ${T('在 Codex 里连接后可以直接说：“帮我登记 3 个 F20 面罩退货”。涉及钱或删除的操作，Codex 会先让你确认。', 'Once connected, tell Codex: “Log 3 returned F20 masks”. Money or destructive actions always ask you to confirm.')}</div>`,
    };
  };

  PS.outbox = () => {
    const items = S.db.outbox;
    return `${sheetHead(T('待同步 / 需处理', 'Outbox'), T('联网后会自动重试；也可以手动同步', 'Retries automatically when online; or sync now'))}
      <div class="group plain" style="box-shadow:none;background:var(--surface-2)">${items.length ? items.map((i) => `<div class="item"><span class="tile t-${App.TONE_OF('outbox', i.state)}">${ic(i.state === 'queued' ? 'refresh' : 'alert', 17)}</span><div class="grow"><div class="bold t-sm">${esc(i.label || i.op)}</div><div class="meta">${App.stateLabel('outbox', i.state)} · ${App.fmtAgo(i.t)}</div>${i.reason ? `<div class="t-xs mt-4" style="color:var(--hold)">${esc(t(i.reason))}</div>` : ''}</div>${i.state === 'needsAttention' ? `<div class="row gap-4"><button class="btn xs soft" data-a="p_outboxRetry" data-v="${i.id}">${T('重试', 'Retry')}</button><button class="btn xs danger" data-a="p_outboxDiscard" data-v="${i.id}">${T('丢弃', 'Discard')}</button></div>` : ''}</div>`).join('') : `<div class="item t-sm c3">${T('全部已同步', 'All synced')}</div>`}</div>
      ${items.some((i) => i.state === 'queued') ? `<button class="btn primary block mt-16" data-a="sync">${ic('refresh', 17)}${T('立即同步', 'Sync now')}</button>` : ''}
      <div class="note-proto mt-12">${ic('eye', 13)}<span>${T('同步时服务器会重新检查；已经不成立的记录会放到“需处理”（OFF-05），不会重复创建（OFF-06）。', 'The server re-validates on sync; invalid items go to “Needs attention” (OFF-05) and retries never duplicate (OFF-06).')}</span></div>`;
  };

  function render() {
    const loggedIn = App.hasSession(UI.persona);
    if (!loggedIn && UI.phone.stack[UI.phone.stack.length - 1].s !== 'login') {
      UI.phone.stack = [{ s: 'login', p: {} }];
      UI.phone.sheet = null;
    }
    if (loggedIn && UI.phone.stack[0].s === 'login') {
      UI.phone.stack = [{ s: 'home', p: {} }];
    }
    const top = UI.phone.stack[UI.phone.stack.length - 1];
    let page;
    try {
      page = PS[top.s](top.p || {});
    } catch (e) {
      console.error(e);
      UI.phone.stack = [{ s: 'home', p: {} }];
      page = PS.home();
    }
    let sheet = '';
    if (UI.phone.sheet) {
      try {
        sheet = `<div class="scrim" data-a="pclose"><div class="sheet" data-a="stop" data-scroll="ps:${UI.phone.sheet.s}"><div class="grabber"></div>${PS[UI.phone.sheet.s](UI.phone.sheet.p || {})}</div></div>`;
      } catch (e) {
        console.error(e);
        UI.phone.sheet = null;
      }
    }
    const off = S.db.sim.offline;
    return `<div class="screen" data-dev="phone"><div class="statusbar"><span>9:41</span><span class="sb-r">${off ? `<span style="color:var(--hold)">${ic('cloudOff', 16, 2)}</span>` : ic('signal', 16, 2.2)}${ic('battery', 22, 1.6)}</span></div>
      ${page.bare ? '' : page.head}${page.bare ? '' : banners()}
      ${page.bare ? page.body : `<div class="p-body" data-scroll="p:${top.s}:${JSON.stringify(top.p || {})}">${page.body}</div>`}
      ${page.foot ? `<div class="p-foot">${page.foot}</div>` : ''}
      ${page.tabs ? tabbar(page.tabs) : ''}${sheet}${App.toastHost('phone')}</div>`;
  }

  function sample(id) {
    const w = myWh();
    const first = (list, pred) => S.db[list].find(pred);
    const line = first('lines', (l) => l.wh === w && l.qty > 0 && !['shipped', 'disposed'].includes(l.state));
    const task = first('tasks', (x) => x.wh === w);
    const map = {
      product: () => line && { pid: line.pid },
      line: () => line && { id: line.id },
      history: () => line && { entity: 'stockLine', id: line.id },
      task: () => task && { id: task.id },
      taskSubmit: () => {
        const x = first('tasks', (y) => y.wh === w && y.state === 'inProgress');
        return x && { id: x.id };
      },
      outboundOrder: () => {
        const o = first('orders', (x) => x.wh === w);
        return o && { id: o.id };
      },
      inboundConfirm: () => {
        const n = first('notices', (x) => x.wh === w);
        return n && { id: n.id };
      },
      request: () => {
        const r = first('requests', (x) => x.wh === w);
        return r && { id: r.id };
      },
      statement: () => {
        const s = first('statements', (x) => x.wh === w);
        return s && { id: s.id };
      },
    };
    if (!map[id]) return {};
    return map[id]() || null;
  }

  function jump(id) {
    const node = NODES[id];
    const p = sample(id);
    if (p === null) {
      App.toast('phone', T('当前合作伙伴没有可展示的样例记录', 'No sample record for this partner'), true);
      return;
    }
    S.coverScreen('partner', id);
    if (id === 'login') UI.phone.stack = [{ s: 'login', p: {} }];
    else if (node.kind === 'tab') UI.phone.stack = [{ s: id, p: {} }];
    else if (node.kind === 'sheet') {
      const parent = { line: 'product', history: 'product', taskSubmit: 'task', request: 'requests', compose: 'messages', fieldForm: 'fields' }[id];
      UI.phone.stack = [{ s: 'home', p: {} }];
      if (parent) UI.phone.stack.push({ s: parent, p: parent === 'product' ? sample('product') : parent === 'task' ? p : {} });
      UI.phone.sheet = { s: id, p };
    } else UI.phone.stack = [{ s: 'home', p: {} }, { s: id, p }];
    if (node.kind !== 'sheet') UI.phone.sheet = null;
    App.persistUI();
  }

  const done = (msg, after) => (result) => {
    if (after) after(result);
  };

  Object.assign(A, {
    p_doc: (value) => {
      const url = S.externalUrl(value);
      if (url) window.open(url, '_blank', 'noopener,noreferrer');
      return false;
    },
    p_login: () => {
      const f = UI.form.login || {};
      try {
        const s = S.login(f.username, f.password);
        UI.persona = s.user;
        App.dropForm('login');
        App.pgo('home');
        UI.phone.stack = [{ s: 'home', p: {} }];
        App.toast('phone', T('登录成功', 'Signed in'));
      } catch (e) {
        App.toast('phone', t(e.msg), true);
      }
    },
    p_pwGen: () => {
      const f = UI.form.pw;
      f.next = App.genPassword();
      f.show = true;
    },
    p_pwSave: () => {
      const f = UI.form.pw;
      App.act('phone', 'changePassword', { current: f.current, next: f.next }, T('密码已更新，其他设备已退出登录', 'Password updated; other devices signed out'), () => {
        App.dropForm('pw');
        App.pback();
      });
    },
    p_logout: () => {
      S.logout(UI.persona);
      App.pgo('login');
      App.toast('phone', T('已退出登录', 'Logged out'));
    },
    p_rcvAdd: (pid) => {
      const f = UI.form.rcv;
      const ex = f.items.find((i) => i.pid === pid);
      if (ex) ex.qty += 1;
      else f.items.push({ pid, qty: 1 });
      f.q = '';
    },
    p_rcvStep: (v) => {
      const [k, d] = v.split('|');
      const f = UI.form.rcv;
      f.items[k].qty += Number(d);
      if (f.items[k].qty <= 0) f.items.splice(Number(k), 1);
    },
    p_rcvSave: () => {
      const f = UI.form.rcv;
      const n = f.items.reduce((a, i) => a + i.qty, 0);
      App.act('phone', 'receive', { wh: myWh(), type: f.type, items: f.items, cond: f.cond, notes: f.notes, extra: { channel: f.channel, carrier: f.carrier, tracking: f.tracking }, cf: f.cf }, T(`已保存收货 ${n} 件（待处理）`, `Saved ${n} pcs as pending`), () => {
        App.dropForm('rcv');
        App.pback();
      });
      return false;
    },
    p_ncStep: (v) => {
      const [id, pid, d] = v.split('|');
      const f = UI.form[`nc-${id}`];
      f.actual[pid] = Math.max(0, Number(f.actual[pid]) + Number(d));
    },
    p_ncSave: (id) => {
      const f = UI.form[`nc-${id}`];
      App.act('phone', 'confirmNotice', { id, actual: f.actual, notes: f.notes }, T('已确认收货，货物进入“待处理”', 'Confirmed; items are now pending'), () => {
        App.dropForm(`nc-${id}`);
        App.pback();
      });
      return false;
    },
    p_prcSel: (id) => {
      const f = UI.form.prc;
      if (f.sel[id] != null) delete f.sel[id];
      else f.sel[id] = S.find('lines', id).qty;
    },
    p_prcStep: (v) => {
      const [id, d] = v.split('|');
      const f = UI.form.prc;
      const max = S.find('lines', id).qty;
      f.sel[id] = Math.min(max, Math.max(1, f.sel[id] + Number(d)));
    },
    p_prcSave: () => {
      const f = UI.form.prc;
      const sel = Object.entries(f.sel).map(([line, qty]) => ({ line, qty }));
      const steps = Object.keys(f.steps).filter((k) => f.steps[k]);
      const n = sel.reduce((a, s) => a + s.qty, 0);
      App.act('phone', 'process', { wh: myWh(), sel, steps, task: f.task }, T(`${n} 件已处理完成，变为可用`, `${n} pcs processed and available`), () => {
        App.dropForm('prc');
        App.pback();
      });
      return false;
    },
    p_outAddBox: (key) => {
      UI.form[key].boxes.push({ items: [], size: '', weight: '' });
    },
    p_outCopyBox: (key) => {
      const f = UI.form[key];
      const last = f.boxes[f.boxes.length - 1];
      f.boxes.push(S.clone(last));
    },
    p_outRmBox: (v) => {
      const [key, bi] = v.split('|');
      UI.form[key].boxes.splice(Number(bi), 1);
    },
    p_outAddItem: (v) => {
      const [key, bi] = v.split('|');
      const f = UI.form[key];
      const w = myWh();
      const pick = S.db.products.find((x) => S.qty(w, x.id, 'available') - used(f, x.id) > 0);
      if (!pick) {
        App.toast('phone', T('没有剩余的可用库存了', 'No available stock left'), true);
        return;
      }
      f.boxes[bi].items.push({ pid: pick.id, qty: 1 });
    },
    p_outRmItem: (v) => {
      const [key, bi, ii] = v.split('|');
      UI.form[key].boxes[bi].items.splice(Number(ii), 1);
    },
    p_outStep: (v) => {
      const [key, bi, ii, d] = v.split('|');
      const it = UI.form[key].boxes[bi].items[ii];
      it.qty = Math.max(1, Number(it.qty || 0) + Number(d));
    },
    p_outSave: (v) => {
      const [key, mode, id, task] = v.split('|');
      const f = UI.form[key];
      const submit = mode === 'submit';
      App.act('phone', 'saveOrder', { id: id || null, wh: myWh(), task: task || null, dest: f.dest, boxes: f.boxes, carrier: f.carrier, tracking: f.tracking, notes: f.notes, submit }, submit ? T('工单已提交，货物已占用，等待管理员确认', 'Submitted; items allocated, waiting for admin') : T('草稿已保存', 'Draft saved'), (o) => {
        App.dropForm(key);
        if (o) App.preplace('outboundOrder', { id: o.id });
        else App.pback();
      });
      return false;
    },
    p_cntSave: () => {
      const f = UI.form.cnt;
      const items = Object.entries(f.actual).filter(([, v]) => v !== '' && v != null).map(([pid, actual]) => ({ pid, actual }));
      App.act('phone', 'submitCount', { wh: myWh(), items }, T('盘点已提交', 'Count submitted'), () => {
        App.dropForm('cnt');
        App.pback();
      });
      return false;
    },
    p_taskStart: (id) => {
      App.act('phone', 'startTask', { id }, T('任务已开始', 'Task started'));
      return false;
    },
    p_tsStep: (v) => {
      const [id, d] = v.split('|');
      const f = UI.form[`ts-${id}`];
      f.qty = Math.max(0, Number(f.qty || 0) + Number(d));
    },
    p_taskSubmit: (id) => {
      const f = UI.form[`ts-${id}`];
      App.act('phone', 'submitTask', { id, qty: f.qty, notes: f.notes, link: f.link }, T('已提交，等待管理员审核', 'Submitted for review'), () => {
        App.dropForm(`ts-${id}`);
        UI.phone.sheet = null;
      });
      return false;
    },
    p_lineQty: (v) => {
      const [id, d] = v.split('|');
      const f = UI.form[`line-${id}`];
      f.qty = Math.max(1, f.qty + Number(d));
    },
    p_lineAct: (v) => {
      const [op, id] = v.split('|');
      const f = UI.form[`line-${id}`];
      const msg = { hold: T('已暂扣', 'Put on hold'), releaseHold: T('已解除暂扣', 'Hold released'), dispose: T('已报废', 'Disposed') }[op];
      App.act('phone', op, { line: id, qty: f.qty, note: f.note }, msg, (piece) => {
        App.dropForm(`line-${id}`);
        if (piece) UI.phone.sheet = { s: 'line', p: { id: piece.id } };
      });
      return false;
    },
    p_lineCf: (id) => {
      const f = UI.form[`line-${id}`];
      const l = S.find('lines', id);
      const changed = Object.entries(f.cf).filter(([k, v]) => (l.cf[k] ?? '') !== v);
      if (!changed.length) {
        App.toast('phone', T('没有改动', 'No changes'));
        return;
      }
      changed.forEach(([field, value]) => App.act('phone', 'setLineField', { line: id, field, value }, T('字段已保存', 'Fields saved')));
      return false;
    },
    p_ordSubmit: (id) => {
      App.act('phone', 'submitOrder', { id }, T('工单已提交，货物已占用', 'Submitted; items allocated'));
      return false;
    },
    p_ordRecall: (id) => {
      App.act('phone', 'recallOrder', { id }, T('已撤回为草稿，占用已释放', 'Recalled to draft; allocation released'));
      return false;
    },
    p_ordCancel: (id) => {
      const f = UI.form[`ord-${id}`] || {};
      App.act('phone', 'cancelOrder', { id, reason: f.reason }, T('工单已取消', 'Order cancelled'));
      return false;
    },
    p_reqSave: () => {
      const f = UI.form.req;
      App.act('phone', 'submitRequest', { wh: myWh(), kind: f.kind, desc: f.desc, amount: f.amount, currency: f.currency, date: Date.parse(f.date) || Date.now(), task: f.task }, T('申请已提交', 'Request submitted'), (record) => {
        App.dropForm('req');
        App.pback();
        if (record) App.pgo('request', { id: record.id });
      });
      return false;
    },
    p_reqWithdraw: (id) => {
      App.act('phone', 'withdrawRequest', { id }, T('申请已撤回', 'Request withdrawn'), () => {
        UI.phone.sheet = null;
      });
      return false;
    },
    p_msgOpen: (id) => {
      const m = S.find('messages', id);
      S.ops.openMessage(ctx(), { id });
      S.save();
      openLink(m);
    },
    p_msgAll: () => {
      S.ops.markAllRead(ctx());
      S.save();
      App.toast('phone', T('已全部标为已读', 'All marked read'));
    },
    p_cmpSend: () => {
      const f = UI.form.cmp;
      App.act('phone', 'sendMessage', { to: 'admins', title: f.title, body: f.body }, T('已发送给管理员', 'Sent to admins'), () => {
        App.dropForm('cmp');
        UI.phone.sheet = null;
      });
      return false;
    },
    p_fldSave: () => {
      const f = UI.form.fld;
      App.act('phone', 'createField', { scope: myWh(), entity: f.entity, label: f.label, type: f.type, options: String(f.options || '').split(',').map((x) => x.trim()).filter(Boolean) }, T('字段已创建，管理员会收到通知', 'Field created; admins notified'), () => {
        App.dropForm('fld');
        UI.phone.sheet = null;
      });
      return false;
    },
    p_fldRename: (id) => {
      const f = UI.form[`fld-${id}`];
      App.act('phone', 'renameField', { id, label: f.label }, T('已改名，管理员会收到通知', 'Renamed; admins notified'));
      return false;
    },
    p_fldDelete: (id) => {
      App.act('phone', 'deleteField', { id }, T('字段已删除', 'Field deleted'));
      return false;
    },
    p_sessRevoke: (id) => {
      App.act('phone', 'revokeSession', { id }, T('已移除该设备的登录', 'Device signed out'));
      return false;
    },
    p_aiRevoke: (id) => {
      App.act('phone', 'revokeAI', { id }, T('已断开 AI 连接', 'AI disconnected'));
      return false;
    },
    p_outboxRetry: (id) => {
      try {
        const r = S.retryItem(ctx(), id);
        App.toast('phone', r.bad ? T('仍然不通过', 'Still rejected') : T('已同步', 'Synced'), r.bad > 0);
      } catch (e) {
        App.toast('phone', t(e.msg), true);
      }
    },
    p_outboxDiscard: (id) => {
      S.discardItem(ctx(), id);
      App.toast('phone', T('已丢弃', 'Discarded'));
    },
  });
  App.A.persona = (v) => {
    UI.persona = v;
    UI.phone.stack = [{ s: App.hasSession(v) ? 'home' : 'login', p: {} }];
    UI.phone.sheet = null;
    UI.form = {};
    App.persistUI();
  };

  window.Partner = { render, sample, jump, PS };
})();
