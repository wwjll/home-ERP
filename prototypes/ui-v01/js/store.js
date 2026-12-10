(function () {
  const M = window.MACHINES;
  const L = M.L;
  const MIN = 60e3;
  const HOUR = 3600e3;
  const DAY = 86400e3;
  const KEY = 'home-erp-prototype-v2';

  class AppError extends Error {
    constructor(msg) {
      super(msg.en);
      this.msg = msg;
    }
  }

  const clone = (value) => JSON.parse(JSON.stringify(value));
  const now = () => Date.now();
  const same = (text) => ({ zh: text, en: text });
  const demoReference = 'https://example.com/';

  let DB = null;

  function uid(prefix) {
    DB.seq += 1;
    return `${prefix}${DB.seq}`;
  }

  function seed() {
    const t0 = now();
    const db = {
      version: 3,
      seq: 100,
      users: [
        { id: 'u1', name: L('我', 'Me'), username: 'owner', password: 'demo1234', roles: ['admin', 'partner'], wh: 'w2', state: 'active' },
        { id: 'u2', name: L('林家', 'Lin family'), username: 'lin', password: 'demo1234', roles: ['partner'], wh: 'w1', state: 'active' },
        { id: 'u3', name: L('王家', 'Wang family'), username: 'wang', password: 'demo1234', roles: ['partner'], wh: 'w3', state: 'active' },
        { id: 'u4', name: L('刘家', 'Liu family'), username: 'liu', password: 'demo1234', roles: ['partner'], wh: 'w4', state: 'active' },
        { id: 'u5', name: L('赵家', 'Zhao family'), username: 'zhao', password: 'demo1234', roles: ['partner'], wh: 'w5', state: 'active' },
        { id: 'u6', name: L('孙家', 'Sun family'), username: 'sun', password: 'demo1234', roles: ['partner'], wh: 'w6', state: 'invited' },
        { id: 'u7', name: L('周（上海）', 'Zhou (Shanghai)'), username: 'zhou', password: 'demo1234', roles: ['admin'], state: 'active' },
      ],
      warehouses: [
        { id: 'w1', user: 'u2', city: 'Toronto', region: 'ON', cc: 'CA', address: '12 Maple Ave, Toronto ON', hue: 0, last: t0 - 2 * HOUR },
        { id: 'w2', user: 'u1', city: 'Vancouver', region: 'BC', cc: 'CA', address: '88 Cedar St, Vancouver BC', hue: 1, last: t0 - 5 * HOUR },
        { id: 'w3', user: 'u3', city: 'Seattle', region: 'WA', cc: 'US', address: '410 Pine St, Seattle WA', hue: 2, last: t0 - 5 * HOUR },
        { id: 'w4', user: 'u4', city: 'Markham', region: 'ON', cc: 'CA', address: '3 Birch Rd, Markham ON', hue: 3, last: t0 - 3 * HOUR },
        { id: 'w5', user: 'u5', city: 'San Jose', region: 'CA', cc: 'US', address: '77 Oak Ct, San Jose CA', hue: 4, last: t0 - 7 * DAY },
        { id: 'w6', user: 'u6', city: 'Calgary', region: 'AB', cc: 'CA', address: '9 Aspen Way, Calgary AB', hue: 5, last: 0 },
      ],
      products: [
        { id: 'p1', sku: 'CPAP-S11', cat: 'device', brand: 'ResMed', name: L('CPAP 主机 AirSense 11', 'CPAP machine AirSense 11') },
        { id: 'p2', sku: 'MSK-F20M', cat: 'mask', brand: 'ResMed', name: L('全脸面罩 F20 · M 码', 'Full face mask F20 · M') },
        { id: 'p3', sku: 'MSK-N30I', cat: 'mask', brand: 'ResMed', name: L('鼻罩 N30i', 'Nasal mask N30i') },
        { id: 'p4', sku: 'HUM-TANK', cat: 'humidifier', brand: 'ResMed', name: L('加湿器水箱', 'Humidifier water tank') },
        { id: 'p5', sku: 'BAT-PWR', cat: 'battery', brand: 'Medistrom', name: L('呼吸机电池组', 'CPAP battery pack') },
        { id: 'p6', sku: 'NEB-MINI', cat: 'nebulizer', brand: 'Omron', name: L('便携雾化器', 'Portable nebulizer') },
        { id: 'p7', sku: 'TUB-CL', cat: 'accessory', brand: 'ResMed', name: L('加热管路', 'Heated tubing') },
        { id: 'p8', sku: 'FLT-4', cat: 'accessory', brand: 'Generic', name: L('过滤棉（4 片装）', 'Filters (4-pack)') },
      ],
      dests: [
        { id: 'd1', name: L('商业仓 · Toronto', '3PL · Toronto') },
        { id: 'd2', name: L('商业仓 · Seattle', '3PL · Seattle') },
        { id: 'd3', name: L('其他地址（备注里写）', 'Other address (see notes)') },
      ],
      rates: { CNY: 1, USD: 7.1, CAD: 5.15, USDT: 7.08 },
      lines: [],
      receipts: [],
      processing: [],
      notices: [],
      orders: [],
      tasks: [],
      requests: [],
      stl: [],
      statements: [],
      counts: [],
      fields: [],
      messages: [],
      audit: [],
      sessions: [],
      ai: [],
      files: [],
      fileDefaults: { label: 30, evidence: 365 },
      sim: { offline: false },
      outbox: [],
      applied: [],
      cover: { tr: {}, nav: {}, screens: {} },
      unmapped: [],
      trace: [],
    };

    let n = 0;
    const line = (wh, pid, qty, state, extra = {}) => {
      n += 1;
      const rec = { id: `L${n}`, wh, pid, qty, state, settle: 'unsettled', cond: 'opened', created: t0 - (40 - n) * HOUR, receipt: null, task: null, order: null, steps: [], cf: {}, ...extra };
      db.lines.push(rec);
      return rec;
    };
    line('w1', 'p1', 3, 'pending', { cf: { f1: 'Defect' } });
    line('w1', 'p1', 4, 'available');
    line('w1', 'p2', 6, 'pending', { cf: { f1: 'Wrong size' } });
    line('w1', 'p2', 10, 'available');
    line('w1', 'p4', 5, 'available');
    line('w1', 'p6', 1, 'onHold', { cond: 'damaged' });
    line('w1', 'p8', 20, 'available', { cond: 'new' });
    line('w1', 'p5', 2, 'available');
    line('w1', 'p3', 2, 'shipped');
    line('w2', 'p1', 2, 'available');
    line('w2', 'p2', 3, 'available', { task: 't6' });
    line('w2', 'p7', 6, 'available', { cond: 'new' });
    line('w3', 'p1', 5, 'available');
    line('w3', 'p2', 4, 'allocated', { order: 'o1' });
    line('w3', 'p5', 3, 'available', { task: 't4', steps: ['inspect', 'label'] });
    line('w4', 'p2', 8, 'available');
    line('w4', 'p6', 4, 'available');
    line('w4', 'p8', 12, 'pending', { cond: 'new' });
    line('w5', 'p1', 1, 'available');
    line('w5', 'p4', 2, 'pending');

    const doc = (zh, en) => ({ title: L(zh, en), url: demoReference });
    db.tasks = [
      { id: 't1', wh: 'w1', assignee: 'u2', title: L('处理 6 个 F20 面罩退货', 'Process 6 returned F20 masks'), desc: L('检查外观、换滤棉、贴新标签、重新包装。按件计费。', 'Inspect, replace filters, relabel and repackage. Paid per piece.'), cat: 'paid', due: t0 + 3 * DAY, reward: { type: 'piece', unit: 8, currency: 'CNY' }, docs: [doc('面罩处理 SOP', 'Mask processing SOP')], state: 'assigned', created: t0 - DAY, by: 'u7' },
      { id: 't2', wh: 'w1', assignee: 'u2', title: L('发 10 个面罩到 Toronto 商业仓', 'Ship 10 masks to the Toronto 3PL'), desc: L('装 2 箱，每箱 5 个。发出后填物流单号。', 'Two boxes of five. Add the tracking number after shipping.'), cat: 'paid', due: t0 + 5 * DAY, reward: { type: 'fixed', amount: 60, currency: 'CAD' }, docs: [doc('装箱要求', 'Packing rules')], ship: { dest: 'd1', items: [{ pid: 'p2', qty: 10 }] }, state: 'inProgress', created: t0 - 2 * DAY, by: 'u1' },
      { id: 't3', wh: 'w1', assignee: 'u2', title: L('看一下门口包裹的面单', 'Check the label on a parcel at the door'), desc: L('把照片上传到任务附件。', 'Attach a photo to the task.'), cat: 'small', due: t0 + DAY, reward: { type: 'none' }, docs: [], state: 'inProgress', created: t0 - 6 * HOUR, by: 'u7' },
      { id: 't4', wh: 'w3', assignee: 'u3', title: L('处理 3 个电池组', 'Process 3 battery packs'), desc: L('检查电量并更换标签。', 'Check charge and relabel.'), cat: 'paid', due: t0 + DAY, reward: { type: 'piece', unit: 10, currency: 'CNY' }, docs: [], state: 'submitted', submit: { qty: 3, notes: same('都正常，已贴新标签'), link: '', t: t0 - 4 * HOUR }, created: t0 - 3 * DAY, by: 'u1' },
      { id: 't5', wh: 'w4', assignee: 'u4', title: L('整理库存并盘点', 'Tidy up and count stock'), desc: L('按产品分区摆放。', 'Group items by product.'), cat: 'paid', due: t0 - DAY, reward: { type: 'fixed', amount: 100, currency: 'CNY' }, docs: [], state: 'approved', created: t0 - 6 * DAY, by: 'u7' },
      { id: 't6', wh: 'w2', assignee: 'u1', title: L('处理 3 个面罩（我自己的仓）', 'Process 3 masks (my own warehouse)'), desc: L('双重身份示例：管理员自己仓的任务。', 'Dual-role example: a task for the admin’s own warehouse.'), cat: 'paid', due: t0 + 2 * DAY, reward: { type: 'piece', unit: 6, currency: 'CNY' }, docs: [], state: 'submitted', submit: { qty: 3, notes: same('Done'), link: '', t: t0 - 6 * HOUR }, created: t0 - 2 * DAY, by: 'u7' },
      { id: 't7', wh: 'w5', assignee: 'u5', title: L('寄回 1 台主机检测', 'Send back 1 machine for testing'), desc: L('用原包装寄回。', 'Use the original box.'), cat: 'small', due: t0 - 2 * DAY, reward: { type: 'none' }, docs: [], state: 'assigned', created: t0 - 6 * DAY, by: 'u1' },
    ];
    db.requests = [
      { id: 'r1', wh: 'w1', user: 'u2', kind: 'reimb', desc: L('买气泡膜和胶带', 'Bubble wrap and tape'), amount: 45, currency: 'CAD', date: t0 - 2 * DAY, task: null, state: 'submitted', created: t0 - 2 * DAY },
      { id: 'r2', wh: 'w3', user: 'u3', kind: 'claim', desc: L('临时帮忙转运 2 箱（当时没有任务）', 'Forwarded 2 boxes (no task at the time)'), amount: 80, currency: 'CNY', date: t0 - DAY, link: '', task: null, state: 'submitted', created: t0 - DAY },
      { id: 'r3', wh: 'w1', user: 'u2', kind: 'reimb', desc: L('打印标签纸', 'Label paper'), amount: 20, currency: 'USD', approved: 20, date: t0 - 9 * DAY, link: '', task: null, state: 'approved', rlock: 'locked', created: t0 - 9 * DAY },
    ];
    db.stl = [
      { id: 's1', wh: 'w1', src: 'request', ref: 'r3', title: L('报销：打印标签纸', 'Reimbursement: label paper'), amount: 20, currency: 'USD', state: 'unsettled', created: t0 - 8 * DAY },
      { id: 's2', wh: 'w1', src: 'task', ref: 't0', title: L('任务：处理 12 个面罩', 'Task: process 12 masks'), amount: 96, currency: 'CNY', state: 'unsettled', created: t0 - 5 * DAY },
      { id: 's3', wh: 'w4', src: 'task', ref: 't5', title: L('任务：整理库存并盘点', 'Task: tidy up and count stock'), amount: 100, currency: 'CNY', state: 'unsettled', created: t0 - DAY },
      { id: 's4', wh: 'w1', src: 'task', ref: 't00', title: L('任务：转运 3 箱', 'Task: forward 3 boxes'), amount: 150, currency: 'CNY', state: 'settled', statement: 'st1', created: t0 - 14 * DAY },
    ];
    db.statements = [
      { id: 'st1', wh: 'w1', lines: ['s4'], totals: { CNY: 150 }, state: 'paid', rlock: 'locked', paid: { method: 'WeChat Pay', ref: 'WX-2291', t: t0 - 10 * DAY }, created: t0 - 12 * DAY },
    ];
    db.notices = [
      { id: 'n1', wh: 'w1', title: L('Seattle 转运 2 箱', '2 boxes forwarded from Seattle'), items: [{ pid: 'p2', qty: 6 }, { pid: 'p7', qty: 4 }], eta: t0 + DAY, state: 'expected', created: t0 - DAY, by: 'u7' },
    ];
    db.orders = [
      { id: 'o1', wh: 'w3', dest: 'd1', task: null, boxes: [{ items: [{ pid: 'p2', qty: 4 }], size: '40×30×30 cm', weight: '6 kg' }], carrier: 'UPS', tracking: '', state: 'submitted', alloc: ['L14'], created: t0 - 5 * HOUR, submitted: t0 - 5 * HOUR, by: 'u3' },
      { id: 'o2', wh: 'w1', dest: 'd1', task: 't2', boxes: [{ items: [{ pid: 'p2', qty: 5 }], size: '', weight: '' }], carrier: '', tracking: '', state: 'draft', alloc: [], created: t0 - DAY, by: 'u2' },
    ];
    db.counts = [
      { id: 'c1', wh: 'w4', by: 'u4', items: [{ pid: 'p2', expected: 8, actual: 7 }, { pid: 'p6', expected: 4, actual: 4 }, { pid: 'p8', expected: 12, actual: 12 }], state: 'flagged', created: t0 - 3 * HOUR },
    ];
    db.fields = [
      { id: 'f1', scope: 'global', entity: 'stockLine', label: L('退货原因', 'Return reason'), type: 'select', options: ['Defect', 'Wrong size', 'Not needed', 'Unknown'], vis: 'edit', locked: true, state: 'global', by: 'u1' },
      { id: 'f2', scope: 'global', entity: 'receipt', label: L('原订单号', 'Original order #'), type: 'text', vis: 'edit', locked: false, state: 'global', by: 'u1' },
      { id: 'f4', scope: 'global', entity: 'product', label: L('采购成本', 'Unit cost'), type: 'money', vis: 'admin', locked: true, state: 'global', by: 'u1' },
    ];
    const msg = (to, level, title, link, extra = {}) => {
      db.seq += 1;
      db.messages.push({ id: `m${db.seq}`, to, from: 'system', level, title, body: null, link, state: 'unread', t: t0 - (extra.ago || HOUR), ...extra });
    };
    msg('u2', 'action', L('新任务：处理 6 个 F20 面罩退货', 'New task: Process 6 returned F20 masks'), { type: 'task', id: 't1' }, { ago: DAY });
    msg('u2', 'action', L('到货预告：Seattle 转运 2 箱', 'Inbound notice: 2 boxes from Seattle'), { type: 'notice', id: 'n1' }, { ago: DAY });
    msg('u2', 'info', L('结算单已付款 ¥150', 'Statement paid ¥150'), { type: 'statement', id: 'st1' }, { ago: 10 * DAY, state: 'read' });
    msg('u2', 'info', L('通知：本周五起 Toronto 商业仓只收上午送货', 'From Friday the Toronto 3PL accepts deliveries in the morning only'), null, { ago: 3 * HOUR, from: 'u7' });
    ['u1', 'u7'].forEach((to) => {
      msg(to, 'action', L('任务已提交：处理 3 个电池组', 'Task submitted: Process 3 battery packs'), { type: 'task', id: 't4' }, { ago: 4 * HOUR });
      msg(to, 'action', L('报销申请：买气泡膜和胶带', 'Reimbursement: bubble wrap and tape'), { type: 'request', id: 'r1' }, { ago: 2 * DAY });
      msg(to, 'action', L('核销申请：临时帮忙转运 2 箱', 'Work claim: forwarded 2 boxes'), { type: 'request', id: 'r2' }, { ago: DAY });
      msg(to, 'action', L('发货工单待确认：王家 1 箱', 'Outbound order to confirm: Wang, 1 box'), { type: 'order', id: 'o1' }, { ago: 5 * HOUR });
      msg(to, 'action', L('盘点有差异：刘家', 'Stock count difference: Liu'), { type: 'count', id: 'c1' }, { ago: 3 * HOUR });
    });
    msg('u7', 'action', L('任务已提交：处理 3 个面罩（我自己的仓）', 'Task submitted: Process 3 masks (own warehouse)'), { type: 'task', id: 't6' }, { ago: 6 * HOUR });
    db.sessions = [
      { id: 'se1', user: 'u2', device: 'iPhone 15 · Safari（主屏幕应用）', state: 'active', last: t0, current: true },
      { id: 'se2', user: 'u2', device: 'Windows · Edge', state: 'active', last: t0 - 3 * DAY },
      { id: 'se3', user: 'u1', device: 'Windows · Chrome', state: 'active', last: t0, current: true },
      { id: 'se4', user: 'u1', device: 'iPhone · Safari', state: 'active', last: t0 - HOUR },
      { id: 'se5', user: 'u3', device: 'Android · Chrome', state: 'active', last: t0 - 5 * HOUR },
    ];
    db.ai = [
      { id: 'ai1', user: 'u1', client: 'Codex', access: 'readWrite', state: 'active', since: t0 - 20 * DAY, last: t0 - HOUR },
      { id: 'ai2', user: 'u2', client: 'Codex', access: 'readOnly', state: 'active', since: t0 - 6 * DAY, last: t0 - DAY },
    ];
    db.files = sampleFiles(db, t0);
    db.receipts = [
      { id: 'R1', wh: 'w1', type: 'return', items: [{ pid: 'p2', qty: 6 }], cond: 'opened', notes: '', cf: { f2: 'AMZ-113-55' }, by: 'u2', t: t0 - 30 * HOUR },
      { id: 'R2', wh: 'w1', type: 'return', items: [{ pid: 'p1', qty: 3 }], cond: 'opened', notes: '', cf: {}, by: 'u2', t: t0 - 20 * HOUR },
    ];
    const a = (ago, who, entity, rec, action, from, to, note) => db.audit.push({ id: `a${db.audit.length + 1}`, t: t0 - ago, user: who, role: who === 'u7' || who === 'u1' ? 'admin' : who === 'system' ? 'system' : 'partner', channel: who === 'system' ? 'system' : 'web', entity, rec, action, from, to, note: note || null });
    a(30 * HOUR, 'u2', 'receipt', 'R1', 'create', '[*]', null);
    a(30 * HOUR, 'u2', 'stockLine', 'L3', 'receive', '[*]', 'pending');
    a(DAY, 'u7', 'task', 't1', 'create', '[*]', 'assigned');
    a(DAY, 'u7', 'inboundNotice', 'n1', 'create', '[*]', 'expected');
    a(20 * HOUR, 'u2', 'stockLine', 'L1', 'receive', '[*]', 'pending');
    a(5 * HOUR, 'u3', 'outboundOrder', 'o1', 'submit', 'draft', 'submitted');
    a(4 * HOUR, 'u3', 'task', 't4', 'submit', 'inProgress', 'submitted');
    a(3 * HOUR, 'u4', 'stockCount', 'c1', 'submitFlagged', '[*]', 'flagged');
    db.audit.sort((x, y) => y.t - x.t);
    return db;
  }

  function sampleFiles(db, time) {
    const examples = [
      ['outboundOrder', 'orders', 'o2', 'label', 'shipping-label.pdf', 'u2', 29, 30],
      ['outboundOrder', 'orders', 'o1', 'label', 'packing-list.pdf', 'u3', 31, 30],
      ['task', 'tasks', 't3', 'evidence', 'parcel-photo.jpg', 'u2', 1, 365],
      ['request', 'requests', 'r1', 'evidence', 'supplies-receipt.pdf', 'u2', 2, 365],
    ];
    return examples.flatMap(([entity, list, rec, category, name, uploaded_by, age, retention], index) => {
      if (!db[list].some((record) => record.id === rec)) return [];
      const id = 'sample-file-' + (index + 1);
      return [{
        id, entity, rec, category, name, uploaded_by,
        content_type: name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
        size: 112640 + index * 8192,
        storage_key: id,
        uploaded_at: time - age * DAY,
        expires_at: time + (retention - age) * DAY,
        state: age >= retention ? 'expired' : 'stored',
      }];
    });
  }

  function migrateFiles(db) {
    db.files = sampleFiles(db, now());
    db.fileDefaults = { label: 30, evidence: 365 };
    db.sim = { offline: Boolean(db.sim.offline) };
    delete db.mirror;
    db.messages = db.messages.filter((message) => message.link?.type !== 'mirror');
    db.audit = db.audit.filter((entry) => entry.entity !== 'mirrorRun');
    db.trace = db.trace.filter((entry) => entry.machine !== 'mirrorRun' && entry.from !== 'settingsMirror' && entry.to !== 'settingsMirror');
    db.unmapped = db.unmapped.filter((entry) => entry.machine !== 'mirrorRun' && entry.from !== 'settingsMirror' && entry.to !== 'settingsMirror');
    for (const group of Object.values(db.cover)) {
      for (const key of Object.keys(group)) {
        if (/mirrorRun|settingsMirror/.test(key)) delete group[key];
      }
    }
    for (const task of db.tasks) {
      if (task.id === 't3' && task.desc?.en === 'Just post a photo in the Feishu group.') {
        task.desc = L('把照片上传到任务附件。', 'Attach a photo to the task.');
      }
      for (const doc of task.docs || []) {
        if (doc.url === 'https://feishu.example/doc') doc.url = demoReference;
      }
    }
    for (const request of db.requests) {
      if (request.link === 'https://feishu.example/receipt') delete request.link;
    }
    db.version = 3;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(DB));
    } catch (e) {
      return;
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if ([2, 3].includes(parsed.version)) {
          DB = parsed;
          if (parsed.version === 2) {
            migrateFiles(parsed);
            save();
          }
          if (Object.hasOwn(parsed, 'devices')) {
            delete parsed.devices;
            for (const key of Object.keys(parsed.cover.tr)) {
              if (key.startsWith('editLock#')) delete parsed.cover.tr[key];
            }
            parsed.trace = parsed.trace.filter((entry) => entry.machine !== 'editLock');
            parsed.unmapped = parsed.unmapped.filter((entry) => entry.machine !== 'editLock');
            save();
          }
          if (parsed.fields.some((x) => x.id === 'f3' && x.label && x.label.zh === '货架位置')) {
            parsed.fields = parsed.fields.filter((x) => x.id !== 'f3');
            for (const l of parsed.lines) if (l.cf) delete l.cf.f3;
            save();
          }
          if (parsed.users.some((x) => !x.username)) {
            for (const u of parsed.users) {
              if (!u.username) u.username = String(u.email || u.id).split('@')[0];
              if (!u.password) u.password = 'demo1234';
              delete u.email;
            }
            parsed.sessions = parsed.sessions.filter((x) => x.state !== 'codeSent');
            for (const key of Object.keys(parsed.cover.tr)) {
              if (key.startsWith('session#') || key.startsWith('user#')) delete parsed.cover.tr[key];
            }
            save();
          }
          return;
        }
      }
    } catch (e) {
      DB = null;
    }
    DB = seed();
  }

  function reset(keepCoverage) {
    const cover = DB ? DB.cover : null;
    DB = seed();
    if (keepCoverage && cover) DB.cover = cover;
    save();
  }

  const user = (id) => DB.users.find((u) => u.id === id);
  const wh = (id) => DB.warehouses.find((w) => w.id === id);
  const product = (id) => DB.products.find((p) => p.id === id);
  const find = (list, id) => DB[list].find((x) => x.id === id);
  const admins = () => DB.users.filter((u) => u.roles.includes('admin') && u.state === 'active').map((u) => u.id);

  function checkPassword(p) {
    if (String(p || '').length < 8) throw new AppError(L('密码至少 8 位', 'Use at least 8 characters'));
  }

  function signOutAll(userId, device, keep) {
    DB.sessions.filter((s) => s.user === userId && s.state === 'active' && s.id !== keep).forEach((s) => {
      fire({ user: 'system', role: 'system', device }, 'session', s, 'passwordChanged', { silent: true });
      s.current = false;
    });
  }

  function actorAllowed(tr, ctx) {
    const actors = [].concat(tr.actor);
    return actors.includes('any') || actors.includes('system') || actors.includes(ctx.role);
  }

  function can(ctx, machine, rec, event) {
    const m = M.lifecycles[machine];
    const from = (rec && rec[m.field || 'state']) || '[*]';
    const hit = M.findTransition(machine, from, event);
    if (!hit) return { ok: false, why: 'state' };
    if (!actorAllowed(hit.tr, ctx)) return { ok: false, why: 'role', tr: hit.tr };
    return { ok: true, tr: hit.tr };
  }

  function trace(entry) {
    DB.trace.unshift({ t: now(), ...entry });
    if (DB.trace.length > 300) DB.trace.length = 300;
  }

  function fire(ctx, machine, rec, event, opt = {}) {
    const m = M.lifecycles[machine];
    const field = m.field || 'state';
    const from = rec[field] || '[*]';
    const hit = M.findTransition(machine, from, event);
    if (!hit) {
      DB.unmapped.unshift({ t: now(), kind: 'transition', machine, from, event });
      throw new AppError(L(`这个状态下不能这样操作（${machine}.${event}，当前：${from}）`, `Not allowed in this state (${machine}.${event} from ${from})`));
    }
    const tr = hit.tr;
    if (!actorAllowed(tr, ctx)) throw new AppError(L('你的角色不能执行这个操作', 'Your role cannot do this'));
    if (tr.reason && !opt.note && !opt.noReason) throw new AppError(L('请填写原因', 'A reason is required'));
    const to = tr.to === '=' ? from : tr.to;
    rec[field] = to;
    const key = `${machine}#${hit.index}`;
    DB.cover.tr[key] = (DB.cover.tr[key] || 0) + 1;
    trace({ kind: 'tr', machine, rec: rec.id, from, event, to, user: ctx.user, role: ctx.role, device: ctx.device });
    if (!opt.silent) audit(ctx, machine, rec.id, event, { from, to, note: opt.note, self: opt.self });
    return to;
  }

  function audit(ctx, entity, rec, action, info = {}) {
    DB.audit.unshift({
      id: uid('a'),
      t: now(),
      user: ctx.user,
      role: ctx.role,
      channel: ctx.channel || (ctx.role === 'system' && ctx.user === 'system' ? 'system' : 'web'),
      device: ctx.device,
      entity,
      rec,
      action,
      from: info.from || null,
      to: info.to || null,
      changes: info.changes || null,
      note: info.note || null,
      self: info.self || false,
      replay: ctx.replay || false,
    });
  }

  function sameLink(a, b) {
    return a && b && a.type === b.type && a.id === b.id;
  }

  function notify(ctx, to, level, title, link, body) {
    let list = to === 'admins' ? admins() : [].concat(to);
    list = list.filter((id) => id && id !== ctx.user);
    list.forEach((id) => {
      const existing = DB.messages.find((m) => m.to === id && m.state === 'unread' && sameLink(m.link, link) && m.title.en === title.en && now() - m.t < 5 * MIN);
      if (existing) {
        existing.t = now();
        existing.count = (existing.count || 1) + 1;
        return;
      }
      const message = { id: uid('m'), to: id, from: ctx.user, level, title, body: body || null, link: link || null, t: now() };
      fire({ ...ctx, role: 'system' }, 'message', message, 'deliver', { silent: true });
      DB.messages.unshift(message);
    });
  }

  function resolve(ctx, link) {
    DB.messages.filter((m) => m.level === 'action' && m.state !== 'done' && sameLink(m.link, link)).forEach((m) => {
      fire({ ...ctx, role: 'system' }, 'message', m, 'resolve', { silent: true });
    });
  }

  function touch(whId) {
    const w = wh(whId);
    if (w) w.last = now();
  }

  function newLine(ctx, whId, pid, qty, extra = {}) {
    const rec = { id: uid('L'), wh: whId, pid, qty, cond: 'opened', created: now(), receipt: null, task: null, order: null, steps: [], cf: {}, ...extra };
    delete rec.state;
    DB.lines.push(rec);
    fire({ ...ctx, role: 'system' }, 'stockSettlement', rec, 'create', { silent: true });
    return rec;
  }

  function split(ctx, line, qty) {
    if (qty >= line.qty) return line;
    const piece = { ...clone(line), id: uid('L'), qty };
    line.qty -= qty;
    DB.lines.push(piece);
    audit(ctx, 'stockLine', line.id, 'split', { note: `${qty} → ${piece.id}` });
    trace({ kind: 'split', machine: 'stockLine', rec: line.id, note: `${qty} → ${piece.id}`, user: ctx.user, role: ctx.role, device: ctx.device });
    return piece;
  }

  function qty(whId, pid, state) {
    return DB.lines.filter((l) => l.wh === whId && (!pid || l.pid === pid) && (!state || l.state === state)).reduce((sum, l) => sum + l.qty, 0);
  }

  const ON_HAND = ['pending', 'available', 'allocated', 'onHold'];

  function summary(whId, pid) {
    const s = { pending: 0, available: 0, allocated: 0, onHold: 0, shipped: 0, disposed: 0 };
    DB.lines.filter((l) => (!whId || l.wh === whId) && (!pid || l.pid === pid)).forEach((l) => {
      s[l.state] += l.qty;
    });
    s.onHand = ON_HAND.reduce((sum, k) => sum + s[k], 0);
    return s;
  }

  function takeLines(ctx, whId, pid, amount, states, event, apply) {
    let left = amount;
    const pool = DB.lines.filter((l) => l.wh === whId && l.pid === pid && states.includes(l.state) && l.qty > 0).sort((a, b) => a.created - b.created);
    const taken = [];
    for (const l of pool) {
      if (left <= 0) break;
      const piece = split(ctx, l, Math.min(left, l.qty));
      left -= piece.qty;
      fire(ctx, 'stockLine', piece, event, { note: apply && apply.note });
      if (apply && apply.each) apply.each(piece);
      taken.push(piece);
    }
    if (left > 0) throw new AppError(L(`${product(pid).name.zh} 数量不够（还差 ${left}）`, `Not enough ${product(pid).name.en} (short by ${left})`));
    return taken;
  }

  function money(amount, currency) {
    return { amount: Math.round(amount * 100) / 100, currency };
  }

  function toCNY(amount, currency) {
    return amount * (DB.rates[currency] || 1);
  }

  function finalize(ctx, rec) {
    rec.rlock = undefined;
    fire({ ...ctx, role: 'system' }, 'recordLock', rec, 'finalize', { silent: true });
  }

  function createStl(ctx, data) {
    const rec = { id: uid('s'), created: now(), ...data };
    fire({ ...ctx, role: 'system' }, 'settlementLine', rec, 'create', { silent: true });
    DB.stl.unshift(rec);
    audit(ctx, 'settlementLine', rec.id, 'create', { from: '[*]', to: 'unsettled' });
    return rec;
  }

  function ownerOf(whId) {
    const w = wh(whId);
    return w ? w.user : null;
  }

  const FILE_RECORDS = { outboundOrder: 'orders', task: 'tasks', request: 'requests' };
  const FILE_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'image/avif', 'image/bmp', 'image/tiff', 'image/svg+xml']);
  const fileAdmin = (ctx) => ['admin', 'superAdmin'].includes(ctx.role);

  function externalUrl(value) {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch (error) {
      return '';
    }
  }

  function fileRecord(entity, rec) {
    return Object.hasOwn(FILE_RECORDS, entity) ? find(FILE_RECORDS[entity], rec) : null;
  }

  function canViewFiles(ctx, entity, rec) {
    const record = fileRecord(entity, rec);
    if (!record) return false;
    if (fileAdmin(ctx)) return true;
    if (ctx.role !== 'partner') return false;
    if (entity === 'task') return record.assignee === ctx.user;
    if (entity === 'request') return record.user === ctx.user;
    return ownerOf(record.wh) === ctx.user;
  }

  function openFileRecord(entity, rec) {
    const record = fileRecord(entity, rec);
    return record && record.rlock !== 'locked' && !M.lifecycles[entity].states[record.state]?.final;
  }

  function canUploadFile(ctx, entity, rec) {
    return canViewFiles(ctx, entity, rec) && Boolean(openFileRecord(entity, rec));
  }

  function canDeleteFile(ctx, file) {
    return file?.state === 'stored' && (fileAdmin(ctx) || (
      file.uploaded_by === ctx.user && canUploadFile(ctx, file.entity, file.rec)
    ));
  }

  function filesFor(ctx, entity, rec) {
    if (entity == null) return fileAdmin(ctx) ? [...DB.files] : [];
    return canViewFiles(ctx, entity, rec) ? DB.files.filter((file) => file.entity === entity && file.rec === rec) : [];
  }

  function checkFilePermission(allowed) {
    if (!allowed) throw new AppError(L('你无权操作此附件', 'You do not have permission to manage this file'));
  }

  const OPS = {
    receive(ctx, a) {
      const items = (a.items || []).filter((i) => i.qty > 0);
      if (!items.length) throw new AppError(L('请至少添加一个产品', 'Add at least one product'));
      const receipt = { id: uid('R'), wh: a.wh, type: a.type, items: clone(items), cond: a.cond, notes: a.notes || '', extra: a.extra || {}, cf: a.cf || {}, notice: a.notice || null, by: ctx.user, t: now() };
      DB.receipts.unshift(receipt);
      audit(ctx, 'receipt', receipt.id, 'create', { from: '[*]' });
      items.forEach((i) => {
        const l = newLine(ctx, a.wh, i.pid, i.qty, { cond: a.cond, receipt: receipt.id, cf: clone(a.lineCf || {}) });
        fire(ctx, 'stockLine', l, 'receive');
      });
      touch(a.wh);
      return receipt;
    },
    confirmNotice(ctx, a) {
      const n = find('notices', a.id);
      const items = n.items.map((i) => ({ pid: i.pid, qty: Number(a.actual[i.pid] ?? i.qty) }));
      const diffs = items.filter((i, k) => i.qty !== n.items[k].qty);
      fire(ctx, 'inboundNotice', n, diffs.length ? 'confirmWithDiff' : 'confirm', { note: a.notes || null });
      n.actual = items;
      n.confirmed = now();
      OPS.receive(ctx, { wh: n.wh, type: 'transfer', items, cond: a.cond || 'opened', notes: a.notes, notice: n.id });
      resolve(ctx, { type: 'notice', id: n.id });
      if (diffs.length) notify(ctx, 'admins', 'action', L(`到货有差异：${n.title.zh}`, `Inbound difference: ${n.title.en}`), { type: 'notice', id: n.id });
      return n;
    },
    acknowledgeNotice(ctx, a) {
      const n = find('notices', a.id);
      fire(ctx, 'inboundNotice', n, 'acknowledge');
      resolve(ctx, { type: 'notice', id: n.id });
      return n;
    },
    cancelNotice(ctx, a) {
      const n = find('notices', a.id);
      fire(ctx, 'inboundNotice', n, 'cancel');
      resolve(ctx, { type: 'notice', id: n.id });
      notify(ctx, ownerOf(n.wh), 'info', L(`到货预告已取消：${n.title.zh}`, `Inbound notice cancelled: ${n.title.en}`), { type: 'notice', id: n.id });
      return n;
    },
    createNotice(ctx, a) {
      const items = a.items.filter((i) => i.qty > 0);
      if (!a.title) throw new AppError(L('请填写标题', 'Enter a title'));
      if (!items.length) throw new AppError(L('请至少添加一个产品', 'Add at least one product'));
      const n = { id: uid('n'), wh: a.wh, title: same(a.title), items, eta: a.eta, created: now(), by: ctx.user };
      fire(ctx, 'inboundNotice', n, 'create');
      DB.notices.unshift(n);
      notify(ctx, ownerOf(a.wh), 'action', L(`到货预告：${a.title}`, `Inbound notice: ${a.title}`), { type: 'notice', id: n.id });
      return n;
    },
    process(ctx, a) {
      const sel = (a.sel || []).filter((s) => s.qty > 0);
      if (!sel.length) throw new AppError(L('请选择要处理的货', 'Select items to process'));
      if (!a.steps || !a.steps.length) throw new AppError(L('请至少勾选一个处理步骤', 'Tick at least one step'));
      const done = [];
      sel.forEach((s) => {
        const l = find('lines', s.line);
        if (!l || l.state !== 'pending' || l.qty < s.qty) throw new AppError(L('待处理数量已经变化，请刷新后重试', 'Pending quantity changed; reload and retry'));
        const piece = split(ctx, l, s.qty);
        fire(ctx, 'stockLine', piece, 'process');
        piece.task = a.task || null;
        piece.steps = clone(a.steps);
        done.push(piece.id);
      });
      const total = sel.reduce((sum, s) => sum + s.qty, 0);
      const rec = { id: uid('P'), wh: a.wh, lines: done, qty: total, steps: a.steps, task: a.task || null, by: ctx.user, t: now() };
      DB.processing.unshift(rec);
      audit(ctx, 'processing', rec.id, 'create', { note: `${total} pcs${a.task ? ` · ${a.task}` : ''}` });
      touch(a.wh);
      return rec;
    },
    hold(ctx, a) {
      const l = find('lines', a.line);
      const piece = split(ctx, l, a.qty);
      fire(ctx, 'stockLine', piece, 'hold', { note: a.note });
      return piece;
    },
    releaseHold(ctx, a) {
      const l = find('lines', a.line);
      const piece = split(ctx, l, a.qty);
      fire(ctx, 'stockLine', piece, 'releaseHold');
      return piece;
    },
    dispose(ctx, a) {
      if (!a.note) throw new AppError(L('请填写报废原因', 'Enter a reason'));
      const l = find('lines', a.line);
      const piece = split(ctx, l, a.qty);
      fire(ctx, 'stockLine', piece, 'dispose', { note: a.note });
      return piece;
    },
    setLineField(ctx, a) {
      const l = find('lines', a.line);
      const old = l.cf[a.field] ?? '';
      l.cf[a.field] = a.value;
      audit(ctx, 'stockLine', l.id, 'update', { changes: [{ field: a.field, old, new: a.value }] });
      return l;
    },
    saveOrder(ctx, a) {
      let o = a.id ? find('orders', a.id) : null;
      const boxes = clone(a.boxes || []).map((b) => ({ ...b, items: b.items.filter((i) => i.qty > 0) })).filter((b) => b.items.length || b.size || b.weight);
      if (o) {
        fire(ctx, 'outboundOrder', o, 'edit');
      } else {
        o = { id: uid('o'), wh: a.wh, task: a.task || null, alloc: [], created: now(), by: ctx.user };
        fire(ctx, 'outboundOrder', o, a.task ? 'createFromTask' : 'create');
        DB.orders.unshift(o);
      }
      Object.assign(o, { dest: a.dest, boxes, carrier: a.carrier || '', tracking: a.tracking || '', notes: a.notes || '' });
      if (a.submit) OPS.submitOrder(ctx, { id: o.id });
      touch(o.wh);
      return o;
    },
    submitOrder(ctx, a) {
      const o = find('orders', a.id);
      if (!o.dest) throw new AppError(L('请选择目的地', 'Choose a destination'));
      const need = {};
      o.boxes.forEach((b) => b.items.forEach((i) => {
        need[i.pid] = (need[i.pid] || 0) + i.qty;
      }));
      if (!Object.keys(need).length) throw new AppError(L('工单里还没有货', 'The order has no items'));
      Object.entries(need).forEach(([pid, q]) => {
        const have = qty(o.wh, pid, 'available');
        if (have < q) throw new AppError(L(`${product(pid).name.zh} 可用数量不够（需要 ${q}，可用 ${have}）`, `Not enough available ${product(pid).name.en} (need ${q}, have ${have})`));
      });
      fire(ctx, 'outboundOrder', o, 'submit');
      Object.entries(need).forEach(([pid, q]) => {
        takeLines({ ...ctx, role: 'system' }, o.wh, pid, q, ['available'], 'allocate', { each: (piece) => { piece.order = o.id; o.alloc.push(piece.id); } });
      });
      o.submitted = now();
      const owner = user(ownerOf(o.wh));
      notify(ctx, 'admins', 'action', L(`发货工单待确认：${owner.name.zh} ${o.boxes.length} 箱`, `Outbound order to confirm: ${owner.name.en}, ${o.boxes.length} box(es)`), { type: 'order', id: o.id });
      return o;
    },
    releaseOrder(ctx, o) {
      o.alloc.forEach((id) => {
        const l = find('lines', id);
        if (l && l.state === 'allocated') {
          fire({ ...ctx, role: 'system' }, 'stockLine', l, 'release');
          l.order = null;
        }
      });
      o.alloc = [];
    },
    recallOrder(ctx, a) {
      const o = find('orders', a.id);
      fire(ctx, 'outboundOrder', o, 'recall');
      OPS.releaseOrder(ctx, o);
      resolve(ctx, { type: 'order', id: o.id });
      return o;
    },
    cancelOrder(ctx, a) {
      const o = find('orders', a.id);
      const was = o.state;
      fire(ctx, 'outboundOrder', o, was === 'draft' ? 'discard' : 'cancel', { note: a.reason });
      if (was === 'submitted') OPS.releaseOrder(ctx, o);
      resolve(ctx, { type: 'order', id: o.id });
      if (ctx.role === 'admin') notify(ctx, ownerOf(o.wh), 'info', L('发货工单已取消', 'Outbound order cancelled'), { type: 'order', id: o.id }, a.reason);
      return o;
    },
    completeOrder(ctx, a) {
      const o = find('orders', a.id);
      const self = ownerOf(o.wh) === ctx.user;
      fire(ctx, 'outboundOrder', o, 'complete', { self });
      o.alloc.forEach((id) => {
        const l = find('lines', id);
        if (l) fire({ ...ctx, role: 'system' }, 'stockLine', l, 'ship');
      });
      o.completed = now();
      o.selfApproved = self;
      finalize(ctx, o);
      resolve(ctx, { type: 'order', id: o.id });
      notify(ctx, ownerOf(o.wh), 'info', L('发货工单已完成，库存已扣减', 'Outbound order completed; stock deducted'), { type: 'order', id: o.id });
      return o;
    },
    createTask(ctx, a) {
      if (!a.title) throw new AppError(L('请填写任务标题', 'Enter a title'));
      const w = wh(a.wh);
      const reference = externalUrl(a.doc);
      if (a.doc && !reference) throw new AppError(L('请输入有效的外部链接', 'Enter a valid external URL'));
      const t = { id: uid('t'), wh: a.wh, assignee: w.user, title: same(a.title), desc: same(a.desc || ''), cat: a.cat, due: a.due, reward: a.reward, docs: reference ? [{ title: same(reference), url: reference }] : [], ship: a.ship || null, created: now(), by: ctx.user };
      fire(ctx, 'task', t, 'create');
      DB.tasks.unshift(t);
      notify(ctx, w.user, 'action', L(`新任务：${a.title}`, `New task: ${a.title}`), { type: 'task', id: t.id });
      return t;
    },
    startTask(ctx, a) {
      const t = find('tasks', a.id);
      fire(ctx, 'task', t, 'start');
      return t;
    },
    submitTask(ctx, a) {
      const t = find('tasks', a.id);
      const reference = externalUrl(a.link);
      if (a.link && !reference) throw new AppError(L('请输入有效的外部链接', 'Enter a valid external URL'));
      fire(ctx, 'task', t, 'submit');
      t.submit = { qty: Number(a.qty) || 0, notes: same(a.notes || ''), link: reference, t: now() };
      resolve(ctx, { type: 'task', id: t.id });
      notify(ctx, 'admins', 'action', L(`任务已提交：${t.title.zh}`, `Task submitted: ${t.title.en}`), { type: 'task', id: t.id });
      return t;
    },
    approveTask(ctx, a) {
      const t = find('tasks', a.id);
      const self = t.assignee === ctx.user;
      fire(ctx, 'task', t, 'approve', { self, note: self ? 'self-approved' : null });
      t.selfApproved = self;
      t.approvedQty = Number(a.qty ?? (t.submit && t.submit.qty)) || 0;
      let amount = 0;
      if (t.reward.type === 'fixed') amount = Number(t.reward.amount);
      if (t.reward.type === 'piece') amount = Number(t.reward.unit) * t.approvedQty;
      if (amount > 0) createStl(ctx, { wh: t.wh, src: 'task', ref: t.id, title: L(`任务：${t.title.zh}`, `Task: ${t.title.en}`), ...money(amount, t.reward.currency), self });
      resolve(ctx, { type: 'task', id: t.id });
      notify(ctx, t.assignee, 'info', L(`任务已通过：${t.title.zh}`, `Task approved: ${t.title.en}`), { type: 'task', id: t.id });
      return t;
    },
    rejectTask(ctx, a) {
      const t = find('tasks', a.id);
      fire(ctx, 'task', t, 'reject', { note: a.reason });
      t.rejectReason = a.reason;
      resolve(ctx, { type: 'task', id: t.id });
      notify(ctx, t.assignee, 'action', L(`任务被驳回：${t.title.zh}`, `Task rejected: ${t.title.en}`), { type: 'task', id: t.id }, a.reason);
      return t;
    },
    cancelTask(ctx, a) {
      const t = find('tasks', a.id);
      fire(ctx, 'task', t, 'cancel', { note: a.reason });
      resolve(ctx, { type: 'task', id: t.id });
      notify(ctx, t.assignee, 'info', L(`任务已取消：${t.title.zh}`, `Task cancelled: ${t.title.en}`), { type: 'task', id: t.id }, a.reason);
      return t;
    },
    submitRequest(ctx, a) {
      if (!a.desc) throw new AppError(L('请填写说明', 'Enter a description'));
      if (!(Number(a.amount) > 0)) throw new AppError(L('请填写金额', 'Enter an amount'));
      const r = { id: uid('r'), wh: a.wh, user: ctx.user, kind: a.kind, desc: same(a.desc), amount: Number(a.amount), currency: a.currency, date: a.date || now(), link: a.link || '', task: a.task || null, created: now() };
      fire(ctx, 'request', r, 'submit');
      DB.requests.unshift(r);
      const kind = a.kind === 'reimb' ? L('报销申请', 'Reimbursement') : L('核销申请', 'Work claim');
      notify(ctx, 'admins', 'action', L(`${kind.zh}：${a.desc}`, `${kind.en}: ${a.desc}`), { type: 'request', id: r.id });
      return r;
    },
    withdrawRequest(ctx, a) {
      const r = find('requests', a.id);
      fire(ctx, 'request', r, 'withdraw');
      resolve(ctx, { type: 'request', id: r.id });
      return r;
    },
    approveRequest(ctx, a) {
      const r = find('requests', a.id);
      const self = r.user === ctx.user;
      const amount = Number(a.amount ?? r.amount);
      if (!(amount > 0)) throw new AppError(L('金额必须大于 0', 'Amount must be above 0'));
      fire(ctx, 'request', r, 'approve', { self, note: amount !== r.amount ? `amount ${r.amount} → ${amount}` : null });
      r.approved = amount;
      r.selfApproved = self;
      finalize(ctx, r);
      const kind = r.kind === 'reimb' ? L('报销', 'Reimbursement') : L('核销', 'Work claim');
      createStl(ctx, { wh: r.wh, src: 'request', ref: r.id, title: L(`${kind.zh}：${r.desc.zh}`, `${kind.en}: ${r.desc.en}`), ...money(amount, r.currency), self });
      resolve(ctx, { type: 'request', id: r.id });
      notify(ctx, r.user, 'info', L(`申请已通过：${r.desc.zh}`, `Request approved: ${r.desc.en}`), { type: 'request', id: r.id });
      return r;
    },
    rejectRequest(ctx, a) {
      const r = find('requests', a.id);
      fire(ctx, 'request', r, 'reject', { note: a.reason });
      r.rejectReason = a.reason;
      resolve(ctx, { type: 'request', id: r.id });
      notify(ctx, r.user, 'info', L(`申请被驳回：${r.desc.zh}`, `Request rejected: ${r.desc.en}`), { type: 'request', id: r.id }, a.reason);
      return r;
    },
    adjustment(ctx, a) {
      if (!(Number(a.amount) !== 0)) throw new AppError(L('请填写金额', 'Enter an amount'));
      const rec = { id: uid('s'), wh: a.wh, src: 'adjust', ref: null, title: same(a.title || '—'), ...money(Number(a.amount), a.currency), created: now() };
      fire(ctx, 'settlementLine', rec, 'adjust');
      DB.stl.unshift(rec);
      return rec;
    },
    issueStatement(ctx, a) {
      const lines = a.lines.map((id) => find('stl', id));
      if (!lines.length) throw new AppError(L('请勾选要结算的项目', 'Select lines to settle'));
      const totals = {};
      lines.forEach((l) => {
        totals[l.currency] = (totals[l.currency] || 0) + l.amount;
      });
      const st = { id: uid('st'), wh: a.wh, lines: a.lines.slice(), totals, created: now(), by: ctx.user, note: a.note || '' };
      fire(ctx, 'statement', st, 'issue');
      DB.statements.unshift(st);
      lines.forEach((l) => {
        fire({ ...ctx, role: 'system' }, 'settlementLine', l, 'include');
        l.statement = st.id;
      });
      notify(ctx, ownerOf(a.wh), 'info', L('新结算单已开具', 'New statement issued'), { type: 'statement', id: st.id });
      return st;
    },
    markPaid(ctx, a) {
      const st = find('statements', a.id);
      const self = ownerOf(st.wh) === ctx.user;
      fire(ctx, 'statement', st, 'markPaid', { self });
      st.paid = { method: a.method || '—', ref: a.ref || '', t: now() };
      const taskIds = [];
      st.lines.forEach((id) => {
        const l = find('stl', id);
        fire({ ...ctx, role: 'system' }, 'settlementLine', l, 'settle');
        if (l.src === 'task') taskIds.push(l.ref);
      });
      DB.lines.filter((l) => taskIds.includes(l.task) && l.settle === 'unsettled').forEach((l) => {
        fire({ ...ctx, role: 'system' }, 'stockSettlement', l, 'settle');
      });
      finalize(ctx, st);
      notify(ctx, ownerOf(st.wh), 'info', L('结算单已付款', 'Statement marked paid'), { type: 'statement', id: st.id });
      return st;
    },
    voidStatement(ctx, a) {
      const st = find('statements', a.id);
      fire(ctx, 'statement', st, 'void', { note: a.reason });
      st.lines.forEach((id) => {
        const l = find('stl', id);
        fire({ ...ctx, role: 'system' }, 'settlementLine', l, 'exclude');
        l.statement = null;
      });
      notify(ctx, ownerOf(st.wh), 'info', L('结算单已作废', 'Statement voided'), { type: 'statement', id: st.id }, a.reason);
      return st;
    },
    unlockRecord(ctx, a) {
      const rec = find(a.list, a.id);
      fire(ctx, 'recordLock', rec, 'unlock', { note: a.reason });
      return rec;
    },
    relockRecord(ctx, a) {
      const rec = find(a.list, a.id);
      fire(ctx, 'recordLock', rec, 'relock');
      return rec;
    },
    editPayment(ctx, a) {
      const st = find('statements', a.id);
      if (st.rlock !== 'unlocked') throw new AppError(L('记录已锁定，请先解锁', 'Record is locked; unlock it first'));
      const old = clone(st.paid);
      st.paid = { ...st.paid, method: a.method, ref: a.ref };
      audit(ctx, 'statement', st.id, 'update', { changes: [{ field: 'paid', old: `${old.method} ${old.ref}`, new: `${a.method} ${a.ref}` }] });
      fire(ctx, 'recordLock', st, 'relock');
      return st;
    },
    submitCount(ctx, a) {
      const items = a.items.map((i) => ({ pid: i.pid, expected: summary(a.wh, i.pid).onHand, actual: Number(i.actual) }));
      if (!items.length) throw new AppError(L('请至少填写一个实际数量', 'Enter at least one count'));
      const flagged = items.some((i) => i.actual !== i.expected);
      const c = { id: uid('c'), wh: a.wh, by: ctx.user, items, created: now() };
      fire(ctx, 'stockCount', c, flagged ? 'submitFlagged' : 'submitMatched');
      DB.counts.unshift(c);
      DB.counts.filter((x) => x.wh === a.wh && x.state === 'dismissed').forEach((x) => {
        x.redone = true;
      });
      if (flagged) notify(ctx, 'admins', 'action', L(`盘点有差异：${user(ownerOf(a.wh)).name.zh}`, `Stock count difference: ${user(ownerOf(a.wh)).name.en}`), { type: 'count', id: c.id });
      touch(a.wh);
      return c;
    },
    acceptCount(ctx, a) {
      const c = find('counts', a.id);
      fire(ctx, 'stockCount', c, 'accept');
      c.items.forEach((i) => {
        const diff = i.actual - i.expected;
        if (diff < 0) takeLines(ctx, c.wh, i.pid, -diff, ['pending', 'available', 'onHold'], 'writeOff', { note: `count ${c.id}` });
        if (diff > 0) {
          const l = newLine(ctx, c.wh, i.pid, diff, { cond: 'opened' });
          fire(ctx, 'stockLine', l, 'countGain', { note: `count ${c.id}` });
        }
      });
      resolve(ctx, { type: 'count', id: c.id });
      notify(ctx, ownerOf(c.wh), 'info', L('盘点已确认，库存已按实际数量调整', 'Count accepted; stock adjusted'), { type: 'count', id: c.id });
      return c;
    },
    dismissCount(ctx, a) {
      const c = find('counts', a.id);
      fire(ctx, 'stockCount', c, 'dismiss', { note: a.reason });
      c.reason = a.reason;
      resolve(ctx, { type: 'count', id: c.id });
      notify(ctx, ownerOf(c.wh), 'action', L('请重新盘点', 'Please count again'), { type: 'count', id: c.id }, a.reason);
      return c;
    },
    createField(ctx, a) {
      if (!a.label) throw new AppError(L('请填写字段名', 'Enter a field name'));
      const f = { id: uid('f'), scope: a.scope, entity: a.entity, label: a.labelEn ? { zh: a.label, en: a.labelEn } : same(a.label), type: a.type, options: a.options || [], vis: a.vis || 'edit', locked: false, by: ctx.user, created: now() };
      fire(ctx, 'customField', f, a.scope === 'global' ? 'createGlobal' : 'createLocal');
      DB.fields.push(f);
      if (a.scope !== 'global') notify(ctx, 'admins', 'info', L(`合作伙伴新建了字段：${a.label}`, `Partner created a field: ${a.label}`), { type: 'field', id: f.id });
      return f;
    },
    renameField(ctx, a) {
      const f = find('fields', a.id);
      if (f.locked) throw new AppError(L('这个字段已被管理员锁定，不能改名或删除（可以不填）', 'This field is locked by an admin; it cannot be renamed or deleted (it may be left empty)'));
      if (!a.label) throw new AppError(L('请填写字段名', 'Enter a field name'));
      const old = f.label.zh;
      fire(ctx, 'customField', f, 'rename', { note: `${old} → ${a.label}` });
      f.label = same(a.label);
      notify(ctx, 'admins', 'info', L(`合作伙伴修改了字段：${old} → ${a.label}`, `Partner renamed a field: ${old} → ${a.label}`), { type: 'field', id: f.id });
      return f;
    },
    deleteField(ctx, a) {
      const f = find('fields', a.id);
      if (f.state === 'local') {
        if (f.locked) throw new AppError(L('这个字段已被管理员锁定，不能删除（可以不填）', 'This field is locked; it cannot be deleted (it may be left empty)'));
        fire(ctx, 'customField', f, 'delete');
        notify(ctx, 'admins', 'info', L(`合作伙伴删除了字段：${f.label.zh}`, `Partner deleted a field: ${f.label.en}`), { type: 'field', id: f.id });
      } else {
        fire(ctx, 'customField', f, 'deleteGlobal');
      }
      return f;
    },
    globalizeField(ctx, a) {
      const f = find('fields', a.id);
      const ownerWh = f.scope;
      fire(ctx, 'customField', f, 'globalize');
      f.scope = 'global';
      notify(ctx, ownerOf(ownerWh), 'info', L(`你的字段“${f.label.zh}”已应用到所有仓`, `Your field “${f.label.en}” now applies to all warehouses`), { type: 'field', id: f.id });
      return f;
    },
    lockField(ctx, a) {
      const f = find('fields', a.id);
      fire(ctx, 'customField', f, a.lock ? 'lock' : 'unlock');
      f.locked = a.lock;
      const creator = user(f.by);
      const target = f.scope !== 'global' ? ownerOf(f.scope) : creator && !creator.roles.includes('admin') ? creator.id : null;
      if (target) notify(ctx, target, 'info', a.lock ? L(`字段“${f.label.zh}”已被锁定`, `Field “${f.label.en}” was locked`) : L(`字段“${f.label.zh}”已解除锁定`, `Field “${f.label.en}” was unlocked`), { type: 'field', id: f.id });
      return f;
    },
    openMessage(ctx, a) {
      const m = find('messages', a.id);
      if (m && m.state === 'unread') fire(ctx, 'message', m, 'open', { silent: true });
      return m;
    },
    markAllRead(ctx) {
      DB.messages.filter((m) => m.to === ctx.user && m.state === 'unread').forEach((m) => fire(ctx, 'message', m, 'open', { silent: true }));
    },
    sendMessage(ctx, a) {
      if (!a.title) throw new AppError(L('请填写内容', 'Write something'));
      let to = a.to;
      if (to === 'all') to = DB.users.filter((u) => u.roles.includes('partner') && u.state === 'active').map((u) => u.id);
      notify(ctx, to, 'info', same(a.title), null, a.body || '');
      audit(ctx, 'message', '—', 'send', { note: Array.isArray(to) ? `broadcast ×${to.length}` : to });
    },
    invite(ctx, a) {
      const username = String(a.username || '').trim();
      if (!a.name || !username) throw new AppError(L('请填写称呼和用户名', 'Enter an alias and a username'));
      if (DB.users.some((x) => x.username.toLowerCase() === username.toLowerCase())) throw new AppError(L('这个用户名已被使用', 'This username is taken'));
      if (DB.users.some((x) => [x.name.zh, x.name.en].some((n) => n.toLowerCase() === a.name.toLowerCase()))) throw new AppError(L('这个称呼已被使用', 'This alias is taken'));
      checkPassword(a.password);
      const u = { id: uid('u'), name: same(a.name), username, password: a.password, roles: ['partner'], wh: null };
      const w = { id: uid('w'), user: u.id, city: a.city || '—', region: a.region || '', cc: a.cc || 'CA', address: a.address || '', hue: DB.warehouses.length % 8, last: 0 };
      u.wh = w.id;
      fire(ctx, 'user', u, 'invite');
      DB.users.push(u);
      DB.warehouses.push(w);
      audit(ctx, 'warehouse', w.id, 'create', { from: '[*]' });
      return u;
    },
    changePassword(ctx, a) {
      const u = user(ctx.user);
      if (u.password !== a.current) throw new AppError(L('当前密码不对', 'The current password is wrong'));
      checkPassword(a.next);
      u.password = a.next;
      fire(ctx, 'user', u, 'changePassword');
      const cur = DB.sessions.find((s) => s.user === u.id && s.current && s.state === 'active');
      signOutAll(u.id, ctx.device, cur && cur.id);
    },
    resetPassword(ctx, a) {
      const u = user(a.id);
      checkPassword(a.password);
      u.password = a.password;
      fire(ctx, 'user', u, 'resetPassword');
      signOutAll(u.id, ctx.device, null);
    },
    deactivate(ctx, a) {
      const u = user(a.id);
      fire(ctx, 'user', u, 'deactivate');
      DB.sessions.filter((s) => s.user === u.id && s.state === 'active').forEach((s) => fire(ctx, 'session', s, 'revoke'));
      DB.ai.filter((x) => x.user === u.id).forEach((x) => {
        x.state = 'revoked';
      });
      return u;
    },
    reactivate(ctx, a) {
      const u = user(a.id);
      fire(ctx, 'user', u, 'reactivate');
      return u;
    },
    revokeSession(ctx, a) {
      const s = find('sessions', a.id);
      fire(ctx, 'session', s, 'revoke');
      return s;
    },
    revokeAI(ctx, a) {
      const x = find('ai', a.id);
      x.state = 'revoked';
      audit(ctx, 'aiConnection', x.id, 'revoke');
      return x;
    },
    setAIAccess(ctx, a) {
      const x = find('ai', a.id);
      const old = x.access;
      x.access = a.access;
      audit(ctx, 'aiConnection', x.id, 'update', { changes: [{ field: 'access', old, new: a.access }] });
      return x;
    },
    setRate(ctx, a) {
      needUnlocked(ctx);
      if (!(Number(a.value) > 0)) throw new AppError(L('汇率必须大于 0', 'Rate must be above 0'));
      const old = DB.rates[a.currency];
      DB.rates[a.currency] = Number(a.value);
      audit(ctx, 'rate', a.currency, 'update', { changes: [{ field: a.currency, old, new: Number(a.value) }] });
    },
    addProduct(ctx, a) {
      if (!a.sku || !a.name) throw new AppError(L('请填写 SKU 和名称', 'Enter SKU and name'));
      const p = { id: uid('p'), sku: a.sku, cat: a.cat, brand: a.brand || '', name: { zh: a.name, en: a.nameEn || a.name } };
      DB.products.push(p);
      audit(ctx, 'product', p.id, 'create', { from: '[*]' });
      return p;
    },
    uploadFile(ctx, args) {
      const { entity, rec, category, content_type, size } = args;
      const name = String(args.name || '').trim();
      checkFilePermission(canUploadFile(ctx, entity, rec));
      if (DB.sim.offline) throw new AppError(L('联网后再上传附件', 'Connect to upload attachments'));
      if (!Object.hasOwn(DB.fileDefaults, category)) throw new AppError(L('请选择附件类别', 'Choose a file category'));
      if (!name || !FILE_TYPES.has(content_type)) throw new AppError(L('请选择图片或 PDF', 'Choose an image or PDF'));
      if (!Number.isSafeInteger(size) || size <= 0 || size > 10 * 1024 * 1024) {
        throw new AppError(L('附件大小必须在 10 MB 以内', 'File must be at most 10 MB'));
      }
      if (filesFor(ctx, entity, rec).filter((file) => file.state === 'stored').length >= 10) {
        throw new AppError(L('每条记录最多 10 个有效附件', 'A record can have up to 10 stored files'));
      }
      const id = uid('file');
      const uploaded_at = now();
      const file = {
        id, entity, rec, category, name, content_type, size, storage_key: id,
        uploaded_by: ctx.user, uploaded_at, expires_at: uploaded_at + DB.fileDefaults[category] * DAY,
      };
      fire(ctx, 'file', file, 'upload', { note: name });
      DB.files.unshift(file);
      return file;
    },
    deleteFile(ctx, { id }) {
      const file = find('files', id);
      checkFilePermission(canDeleteFile(ctx, file));
      fire(ctx, 'file', file, 'delete', { note: file.name });
      file.deleted_by = ctx.user;
      file.deleted_at = now();
      return file;
    },
    deleteFiles(ctx, { ids }) {
      checkFilePermission(fileAdmin(ctx));
      return [...new Set(ids)].map((id) => OPS.deleteFile(ctx, { id }));
    },
    setFileExpiry(ctx, { id, expires_at }) {
      const file = find('files', id);
      checkFilePermission(fileAdmin(ctx) && file?.state === 'stored');
      if (expires_at !== null && (!Number.isFinite(expires_at) || expires_at <= 0)) {
        throw new AppError(L('请选择有效日期', 'Choose a valid expiry date'));
      }
      fire(ctx, 'file', file, 'changeExpiry', { note: file.name });
      file.expires_at = expires_at;
      return file;
    },
    setFileDefaults(ctx, { label, evidence }) {
      checkFilePermission(fileAdmin(ctx));
      if (![label, evidence].every((days) => Number.isInteger(days) && days > 0 && Number.isFinite(new Date(now() + days * DAY).getTime()))) {
        throw new AppError(L('保留天数必须是有效的正整数', 'Retention days must be valid positive integers'));
      }
      DB.fileDefaults = { label, evidence };
      audit(ctx, 'fileSettings', 'defaults', 'update');
    },
    expireDue(ctx, { time = now() } = {}) {
      checkFilePermission(ctx.role === 'system');
      const due = DB.files.filter((file) => file.state === 'stored' && file.expires_at != null && file.expires_at <= time)
        .sort((left, right) => left.expires_at - right.expires_at).slice(0, 10);
      for (const file of due) fire({ ...ctx, user: 'system', channel: 'system' }, 'file', file, 'expire', { note: file.name });
      return due.length;
    },
  };

  const QUEUEABLE = new Set(['receive', 'confirmNotice', 'process', 'hold', 'releaseHold', 'dispose', 'setLineField', 'saveOrder', 'submitOrder', 'recallOrder', 'cancelOrder', 'startTask', 'submitTask', 'submitRequest', 'withdrawRequest', 'submitCount', 'createField', 'renameField', 'deleteField', 'sendMessage']);

  function tx(fn) {
    const snap = JSON.stringify(DB);
    const before = DB.unmapped.length;
    try {
      return fn();
    } catch (e) {
      const added = DB.unmapped.slice(0, DB.unmapped.length - before);
      DB = JSON.parse(snap);
      DB.unmapped.unshift(...added);
      throw e;
    }
  }

  function run(ctx, op, args, label) {
    if (ctx.device === 'phone' && DB.sim.offline && QUEUEABLE.has(op)) {
      const item = { id: uid('Q'), op, args: clone(args), ctx: { ...ctx }, label, t: now() };
      fire(ctx, 'outbox', item, 'saveOffline', { silent: true });
      DB.outbox.push(item);
      save();
      return { queued: true, item };
    }
    const result = tx(() => OPS[op](ctx, args));
    if (ctx.device === 'phone') fire(ctx, 'outbox', { id: 'online' }, 'save', { silent: true });
    save();
    return { result };
  }

  function sync(ctx) {
    if (DB.sim.offline) throw new AppError(L('仍然没有网络，联网后会自动重试', 'Still offline; will retry when the connection is back'));
    let ok = 0;
    let bad = 0;
    DB.outbox.filter((i) => i.state === 'queued').map((i) => i.id).forEach((id) => {
      const item = DB.outbox.find((x) => x.id === id);
      if (DB.applied.includes(item.id)) {
        fire(ctx, 'outbox', item, 'sync', { silent: true });
        return;
      }
      try {
        tx(() => OPS[item.op]({ ...item.ctx, replay: true }, item.args));
        const live = DB.outbox.find((x) => x.id === id);
        fire(ctx, 'outbox', live, 'sync', { silent: true });
        DB.applied.push(id);
        ok += 1;
      } catch (e) {
        const live = DB.outbox.find((x) => x.id === id);
        fire(ctx, 'outbox', live, 'reject', { silent: true });
        live.reason = e.msg || L(String(e.message), String(e.message));
        bad += 1;
      }
    });
    DB.outbox = DB.outbox.filter((i) => i.state === 'queued' || i.state === 'needsAttention');
    save();
    return { ok, bad };
  }

  function retryItem(ctx, id) {
    const item = DB.outbox.find((x) => x.id === id);
    fire(ctx, 'outbox', item, 'retry', { silent: true });
    item.reason = null;
    return sync(ctx);
  }

  function discardItem(ctx, id) {
    const item = DB.outbox.find((x) => x.id === id);
    fire(ctx, 'outbox', item, 'discard', { silent: true });
    DB.outbox = DB.outbox.filter((x) => x.id !== id);
    save();
  }

  function login(username, password) {
    const u = DB.users.find((x) => x.username.toLowerCase() === String(username || '').trim().toLowerCase());
    if (!u || u.password !== password) throw new AppError(L('用户名或密码不对', 'Wrong username or password'));
    if (u.state === 'deactivated') throw new AppError(L('账号已停用，请联系管理员', 'Account deactivated; contact an admin'));
    const s = { id: uid('se'), user: u.id, device: 'iPhone · Safari（主屏幕应用）', last: now() };
    const ctx = { user: u.id, role: 'any', device: 'phone' };
    fire(ctx, 'session', s, 'login');
    DB.sessions.push(s);
    DB.sessions.filter((x) => x.user === s.user && x.current && x.id !== s.id).forEach((x) => {
      x.current = false;
    });
    s.current = true;
    if (u.state === 'invited') fire({ ...ctx, role: 'system' }, 'user', u, 'firstLogin');
    save();
    return s;
  }

  function logout(userId) {
    const s = DB.sessions.find((x) => x.user === userId && x.current && x.state === 'active');
    if (s) {
      fire({ user: userId, role: 'any', device: 'phone' }, 'session', s, 'logout');
      s.current = false;
    }
    save();
  }

  function coverNav(role, from, to) {
    if (!from || from === to) return;
    const nodes = M.screens[role].nodes;
    const edge = M.findEdge(role, from, to);
    if (edge) {
      const key = `${role}:${from}>${to}`;
      DB.cover.nav[key] = (DB.cover.nav[key] || 0) + 1;
      trace({ kind: 'nav', role, from, to });
      return;
    }
    const free = (id) => nodes[id] && (nodes[id].kind === 'tab' || (role === 'admin' && nodes[id].kind === 'page'));
    if (free(to)) return;
    if (M.findEdge(role, to, from)) return;
    DB.unmapped.unshift({ t: now(), kind: 'nav', role, from, to });
    trace({ kind: 'nav', role, from, to, unmapped: true });
  }

  function coverScreen(role, id) {
    const key = `${role}:${id}`;
    DB.cover.screens[key] = (DB.cover.screens[key] || 0) + 1;
  }

  function inbox(userId) {
    return DB.messages.filter((m) => m.to === userId).sort((a, b) => b.t - a.t);
  }

  function unread(userId) {
    return DB.messages.filter((m) => m.to === userId && m.state === 'unread').length;
  }

  function adminQueue() {
    const q = [];
    DB.tasks.filter((t) => t.state === 'submitted').forEach((t) => q.push({ type: 'task', id: t.id, wh: t.wh, t: (t.submit && t.submit.t) || t.created }));
    DB.requests.filter((r) => r.state === 'submitted').forEach((r) => q.push({ type: 'request', id: r.id, wh: r.wh, t: r.created }));
    DB.orders.filter((o) => o.state === 'submitted').forEach((o) => q.push({ type: 'order', id: o.id, wh: o.wh, t: o.submitted || o.created }));
    DB.counts.filter((c) => c.state === 'flagged').forEach((c) => q.push({ type: 'count', id: c.id, wh: c.wh, t: c.created }));
    DB.notices.filter((n) => n.state === 'discrepancy').forEach((n) => q.push({ type: 'notice', id: n.id, wh: n.wh, t: n.confirmed || n.created }));
    return q.sort((a, b) => b.t - a.t);
  }

  function todosFor(whId) {
    const list = [];
    DB.notices.filter((n) => n.wh === whId && n.state === 'expected').forEach((n) => list.push({ type: 'notice', id: n.id }));
    DB.tasks.filter((t) => t.wh === whId && ['assigned', 'inProgress'].includes(t.state)).forEach((t) => list.push({ type: 'task', id: t.id }));
    DB.counts.filter((c) => c.wh === whId && c.state === 'dismissed' && !c.redone).forEach((c) => list.push({ type: 'count', id: c.id }));
    return list;
  }

  function unsettled(whId) {
    const totals = {};
    DB.stl.filter((l) => l.wh === whId && l.state === 'unsettled').forEach((l) => {
      totals[l.currency] = (totals[l.currency] || 0) + l.amount;
    });
    return totals;
  }

  function totalCNY(totals) {
    return Object.entries(totals).reduce((sum, [c, v]) => sum + toCNY(v, c), 0);
  }

  function history(entity, id) {
    return DB.audit.filter((a) => a.entity === entity && a.rec === id);
  }

  function fieldsFor(entity, whId, role) {
    return DB.fields.filter((f) => f.entity === entity && f.state !== 'deleted' && (f.scope === 'global' || f.scope === whId) && (role === 'admin' || f.vis !== 'admin'));
  }

  function coverage() {
    let trTotal = 0;
    let trHit = 0;
    Object.entries(M.lifecycles).forEach(([name, m]) => {
      m.transitions.forEach((tr, i) => {
        trTotal += 1;
        if (DB.cover.tr[`${name}#${i}`]) trHit += 1;
      });
    });
    let navTotal = 0;
    let navHit = 0;
    let scrTotal = 0;
    let scrHit = 0;
    Object.entries(M.screens).forEach(([role, g]) => {
      g.edges.forEach((e) => {
        navTotal += 1;
        if (DB.cover.nav[`${role}:${e.from}>${e.to}`]) navHit += 1;
      });
      Object.keys(g.nodes).forEach((id) => {
        scrTotal += 1;
        if (DB.cover.screens[`${role}:${id}`]) scrHit += 1;
      });
    });
    return { trTotal, trHit, navTotal, navHit, scrTotal, scrHit };
  }

  load();

  window.Store = {
    get db() {
      return DB;
    },
    AppError,
    L,
    same,
    clone,
    MIN,
    HOUR,
    DAY,
    save,
    reset,
    user,
    wh,
    product,
    find,
    can,
    run,
    sync,
    retryItem,
    discardItem,
    login,
    logout,
    coverNav,
    coverScreen,
    coverage,
    summary,
    qty,
    inbox,
    unread,
    adminQueue,
    todosFor,
    unsettled,
    totalCNY,
    toCNY,
    history,
    fieldsFor,
    ownerOf,
    filesFor,
    canUploadFile,
    canDeleteFile,
    externalUrl,
    recordForFile: fileRecord,
    ops: OPS,
  };
})();
