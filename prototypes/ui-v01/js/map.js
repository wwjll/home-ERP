(function () {
  const App = window.App;
  const { UI, S, M, t, T, esc, ic, A } = App;
  const L = M.L;
  const COLOR = { partner: 'var(--violet)', admin: 'var(--allocated)', system: 'var(--neutral)', any: 'var(--available)', mixed: 'var(--accent)', cross: 'var(--pending)' };
  const KIND = { tab: L('标签页', 'Tab'), page: L('页面', 'Page'), sheet: L('底部弹层', 'Sheet'), drawer: L('侧边抽屉', 'Drawer'), modal: L('弹窗', 'Modal'), external: L('跨端', 'Cross-app') };

  function current() {
    let [kind, id] = String(UI.map.sel || 'screens:partner').split(':');
    if ((kind === 'screens' && !M.screens[id]) || (kind === 'life' && !M.lifecycles[id]) || !['screens', 'life'].includes(kind)) {
      kind = 'screens';
      id = 'partner';
    }
    return { kind, id, key: `${kind}:${id}` };
  }

  const navHits = (role) => {
    const g = M.screens[role];
    return [g.edges.filter((e) => S.db.cover.nav[`${role}:${e.from}>${e.to}`]).length, g.edges.length];
  };
  const lifeHits = (name) => {
    const m = M.lifecycles[name];
    return [m.transitions.filter((_, i) => S.db.cover.tr[`${name}#${i}`]).length, m.transitions.length];
  };
  const pct = ([hit, total]) => (total ? Math.round((hit / total) * 100) : 0);

  function records(name) {
    const db = S.db;
    const lists = { stockLine: db.lines, stockSettlement: db.lines, inboundNotice: db.notices, stockCount: db.counts, outboundOrder: db.orders, task: db.tasks, request: db.requests, settlementLine: db.stl, statement: db.statements, customField: db.fields, message: db.messages, recordLock: [...db.orders, ...db.requests, ...db.statements], outbox: db.outbox, file: db.files, session: db.sessions, user: db.users };
    return lists[name] || [];
  }
  function liveCounts(name) {
    const field = M.lifecycles[name].field || 'state';
    const out = {};
    records(name).forEach((r) => {
      const s = r[field];
      if (s) out[s] = (out[s] || 0) + 1;
    });
    return out;
  }

  const stateName = (name, s) => (s === '[*]' ? T('（新建）', '(new)') : s === '=' ? T('（不变）', '(same)') : App.stateLabel(name, s));
  const actorPills = (actor) => [].concat(actor).map((a) => `<span class="pill nodot" style="color:${COLOR[a]};background:var(--surface-2)">${esc(t(M.ACTORS[a]))}</span>`).join(' ');
  const hitsCell = (n) => (n ? `<b style="color:var(--available)">✓ ${n}</b>` : '<span class="c3">—</span>');

  function screenGraph(role) {
    const g = M.screens[role];
    const nodes = Object.entries(g.nodes).map(([id, n]) => ({ id, label: t(n.label), kind: n.kind, req: n.req, hits: S.db.cover.screens[`${role}:${id}`] || 0 }));
    const seen = {};
    const edges = g.edges.map((e) => {
      if (e.cross && !seen[e.to]) {
        seen[e.to] = true;
        nodes.push({ id: e.to, label: e.to.startsWith('admin') ? T('管理员端 · 总览', 'Admin app · overview') : T('合作伙伴端 · 首页', 'Partner app · home'), kind: 'external', hits: 0 });
      }
      const key = `${e.from}>${e.to}`;
      return { key, from: e.from, to: e.to, label: typeof e.label === 'string' ? e.label : t(e.label), hidden: !!e.hidden, cross: !!e.cross, color: e.cross ? 'cross' : role, hits: S.db.cover.nav[`${role}:${key}`] || 0 };
    });
    return { nodes, edges, initial: g.initial };
  }

  function lifeGraph(name) {
    const m = M.lifecycles[name];
    const live = liveCounts(name);
    const nodes = [{ id: '[*]', label: '', kind: 'start' }, ...Object.entries(m.states).map(([id, s]) => ({ id, label: t(s.label), kind: 'state', tone: s.tone, final: s.final, count: live[id] || 0 }))];
    const pairs = {};
    const edges = [];
    m.transitions.forEach((tr, i) => {
      M.fromList(tr).forEach((from) => {
        const to = tr.to === '=' ? from : tr.to;
        const key = `${from}>${to}`;
        if (!pairs[key]) {
          pairs[key] = { key, from, to, items: [], hits: 0 };
          edges.push(pairs[key]);
        }
        const hits = S.db.cover.tr[`${name}#${i}`] || 0;
        pairs[key].items.push({ tr, i, hits });
        pairs[key].hits += hits;
      });
    });
    edges.forEach((e) => {
      const actors = [...new Set(e.items.flatMap((x) => [].concat(x.tr.actor)))];
      e.color = actors.length === 1 ? actors[0] : 'mixed';
      e.label = e.items.map((x) => `${t(x.tr.label)}`).join(' / ');
    });
    return { nodes, edges, initial: '[*]' };
  }

  function layout(graph, opt) {
    const { nodes, edges } = graph;
    const ids = new Set(nodes.map((n) => n.id));
    const vis = edges.filter((e) => !e.hidden && ids.has(e.from) && ids.has(e.to));
    const col = {};
    if (opt.colOf) {
      nodes.forEach((n) => {
        col[n.id] = opt.colOf(n);
      });
    } else {
      const out = {};
      vis.forEach((e) => {
        (out[e.from] = out[e.from] || []).push(e.to);
      });
      const bfs = (seed) => {
        const q = [seed];
        while (q.length) {
          const id = q.shift();
          (out[id] || []).forEach((to) => {
            if (col[to] == null) {
              col[to] = col[id] + 1;
              q.push(to);
            }
          });
        }
      };
      col[graph.initial] = 0;
      bfs(graph.initial);
      nodes.forEach((n) => {
        if (col[n.id] == null) {
          col[n.id] = opt.seedCol ? opt.seedCol(n, col) : 1;
          bfs(n.id);
        }
      });
    }
    const cols = [];
    nodes.forEach((n) => {
      (cols[col[n.id]] = cols[col[n.id]] || []).push(n.id);
    });
    for (let c = 0; c < cols.length; c += 1) cols[c] = cols[c] || [];
    const rowOf = {};
    cols.forEach((list) => list.forEach((id, r) => {
      rowOf[id] = r;
    }));
    for (let pass = 0; pass < 3; pass += 1) {
      for (let c = 1; c < cols.length; c += 1) {
        const bary = {};
        cols[c].forEach((id) => {
          const ps = vis.filter((e) => e.to === id && col[e.from] < c).map((e) => rowOf[e.from] + (cols[col[e.from]].length < cols[c].length ? (cols[c].length - cols[col[e.from]].length) / 2 : 0));
          bary[id] = ps.length ? ps.reduce((a, b) => a + b, 0) / ps.length : rowOf[id];
        });
        cols[c].sort((a, b) => bary[a] - bary[b]);
        cols[c].forEach((id, r) => {
          rowOf[id] = r;
        });
      }
    }
    const tallest = Math.max(...cols.map((list) => list.length));
    const pos = {};
    cols.forEach((list, c) => {
      const offset = ((tallest - list.length) * (opt.NH + opt.GY)) / 2;
      list.forEach((id, r) => {
        pos[id] = { x: c * (opt.NW + opt.GX), y: offset + r * (opt.NH + opt.GY), col: c, row: r };
      });
    });
    return { pos, ...opt };
  }

  const mid = (p) => ({ x: (p[0].x + 3 * p[1].x + 3 * p[2].x + p[3].x) / 8, y: (p[0].y + 3 * p[1].y + 3 * p[2].y + p[3].y) / 8 });
  const dOf = (p) => `M${p[0].x} ${p[0].y} C${p[1].x} ${p[1].y} ${p[2].x} ${p[2].y} ${p[3].x} ${p[3].y}`;
  const P = (x, y) => ({ x, y });

  function curve(a, b, NW, NH, self) {
    if (self) {
      const x = a.x + NW - 30;
      return [P(x, a.y), P(x - 6, a.y - 44), P(x + 34, a.y - 44), P(x + 26, a.y)];
    }
    if (b.col > a.col) {
      const x1 = a.x + NW;
      const y1 = a.y + NH / 2;
      const x2 = b.x;
      const y2 = b.y + NH / 2;
      const dx = (x2 - x1) * 0.5;
      return [P(x1, y1), P(x1 + dx, y1), P(x2 - dx, y2), P(x2, y2)];
    }
    if (b.col === a.col) {
      const x1 = a.x + NW;
      const y1 = a.y + NH / 2;
      const y2 = b.y + NH / 2;
      const bulge = 30 + Math.min(6, Math.abs(b.row - a.row)) * 9;
      return [P(x1, y1), P(x1 + bulge, y1), P(x1 + bulge, y2), P(x1, y2)];
    }
    const x1 = a.x + NW / 2;
    const x2 = b.x + NW / 2;
    const lift = 46 + (a.col - b.col) * 16;
    const top = Math.min(a.y, b.y) - lift;
    return [P(x1, a.y), P(x1, top), P(x2, top), P(x2, b.y)];
  }

  function fit(s, px, size) {
    let w = 0;
    let out = '';
    for (const ch of String(s)) {
      const cw = /[\u2E80-\uFFFF]/.test(ch) ? size : size * 0.58;
      if (w + cw > px) return `${out}…`;
      w += cw;
      out += ch;
    }
    return out;
  }

  function screenNode(n, p, lay, focus) {
    const { NW, NH } = lay;
    const st = { tab: ['var(--accent-soft)', 'var(--accent)', ''], page: ['var(--surface)', 'var(--line-2)', ''], sheet: ['var(--surface-2)', 'var(--text-3)', '4 3'], drawer: ['var(--surface-2)', 'var(--text-3)', '4 3'], modal: ['var(--pending-bg)', 'var(--pending)', '4 3'], external: ['var(--bg)', 'var(--pending)', '6 4'] }[n.kind];
    const on = focus && focus.kind === 'node' && focus.id === n.id;
    const dot = n.kind === 'external' ? '' : n.hits ? `<circle cx="${p.x + NW - 13}" cy="${p.y + 15}" r="4.5" style="fill:var(--available)"/>` : `<circle cx="${p.x + NW - 13}" cy="${p.y + 15}" r="4" style="fill:none;stroke:var(--text-3);stroke-width:1.2"/>`;
    return `<g class="gnode" data-a="m_node" data-v="${esc(n.id)}"><rect x="${p.x}" y="${p.y}" width="${NW}" height="${NH}" rx="12" style="fill:${st[0]};stroke:${on ? 'var(--accent)' : st[1]};stroke-width:${on ? 2.6 : 1.2}" ${st[2] ? `stroke-dasharray="${st[2]}"` : ''}/><text x="${p.x + 12}" y="${p.y + 20}" font-size="12.5" font-weight="650" style="fill:var(--text)">${esc(fit(n.label, NW - 36, 12.5))}</text><text x="${p.x + 12}" y="${p.y + 36}" font-size="10.5" style="fill:var(--text-3);font-family:var(--mono)">${esc(fit(`${t(KIND[n.kind])} · ${n.id}`, NW - 22, 10.5))}</text>${dot}<title>${esc(`${n.label} (${n.id})${n.req ? ` · ${n.req}` : ''} · ${T('访问', 'visits')} ${n.hits}`)}</title></g>`;
  }

  function stateNode(n, p, lay, focus) {
    const { NW, NH } = lay;
    if (n.kind === 'start') return `<g class="gnode" data-a="m_node" data-v="[*]"><circle cx="${p.x + NW - 12}" cy="${p.y + NH / 2}" r="9" style="fill:var(--text)"/><text x="${p.x + NW - 28}" y="${p.y + NH / 2 + 4}" text-anchor="end" font-size="11.5" style="fill:var(--text-3)">${T('新建', 'start')}</text></g>`;
    const bg = n.tone === 'accent' ? 'var(--accent-soft)' : `var(--${n.tone}-bg)`;
    const fg = n.tone === 'accent' ? 'var(--accent)' : `var(--${n.tone})`;
    const on = focus && focus.kind === 'node' && focus.id === n.id;
    return `<g class="gnode" data-a="m_node" data-v="${esc(n.id)}"><rect x="${p.x}" y="${p.y}" width="${NW}" height="${NH}" rx="16" style="fill:${bg};stroke:${on ? 'var(--text)' : fg};stroke-width:${on ? 2.6 : 1.3}"/>${n.final ? `<rect x="${p.x + 4}" y="${p.y + 4}" width="${NW - 8}" height="${NH - 8}" rx="12" style="fill:none;stroke:${fg};stroke-width:1;opacity:.55"/>` : ''}<text x="${p.x + 14}" y="${p.y + 23}" font-size="13.5" font-weight="700" style="fill:${fg}">${esc(fit(n.label, NW - 60, 13.5))}</text><text x="${p.x + 14}" y="${p.y + 40}" font-size="10.5" style="fill:var(--text-3);font-family:var(--mono)">${esc(n.id)}</text><text x="${p.x + NW - 14}" y="${p.y + 26}" text-anchor="end" font-size="18" font-weight="750" style="fill:${fg}">${n.count}</text><text x="${p.x + NW - 14}" y="${p.y + 40}" text-anchor="end" font-size="9.5" style="fill:var(--text-3)">${T('条记录', 'records')}</text><title>${esc(`${n.label} · ${n.count}`)}</title></g>`;
  }

  function drawSvg(graph, lay, cur, focus) {
    const { pos, NW, NH } = lay;
    let minX = 0;
    let minY = 0;
    let maxX = 0;
    let maxY = 0;
    Object.values(pos).forEach((p) => {
      maxX = Math.max(maxX, p.x + NW);
      maxY = Math.max(maxY, p.y + NH);
    });
    const life = cur.kind === 'life';
    const touch = (e) => focus && ((focus.kind === 'edge' && focus.id === e.key) || (focus.kind === 'node' && (focus.id === e.from || focus.id === e.to)));
    const edgeHtml = graph.edges.filter((e) => !e.hidden && pos[e.from] && pos[e.to]).map((e) => {
      const pts = curve(pos[e.from], pos[e.to], NW, NH, e.from === e.to);
      pts.forEach((p) => {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
      });
      const color = COLOR[e.color] || 'var(--accent)';
      const on = e.hits > 0;
      const hot = touch(e);
      const dim = focus && !hot;
      const m = mid(pts);
      const showLabel = life || hot;
      const label = showLabel ? `<text x="${m.x}" y="${m.y - 4}" text-anchor="middle" font-size="11" font-weight="600" style="fill:${color};stroke:var(--bg-2);stroke-width:4px;paint-order:stroke">${esc(fit(e.label, life ? 210 : 150, 11))}</text>` : '';
      return `<g class="gedge" data-a="m_edge" data-v="${esc(e.key)}" style="opacity:${dim ? 0.22 : 1}"><path d="${dOf(pts)}" fill="none" style="stroke:transparent;stroke-width:12px"/><path d="${dOf(pts)}" fill="none" marker-end="url(#mk-${e.color})" style="stroke:${color};stroke-width:${hot ? 2.8 : on ? 2 : 1.4}px;opacity:${on || hot ? 1 : 0.6}" ${on ? '' : 'stroke-dasharray="5 4"'}/>${label}<title>${esc(`${e.label} · ${T('走过', 'hits')} ${e.hits}`)}</title></g>`;
    }).join('');
    const nodeHtml = graph.nodes.filter((n) => pos[n.id]).map((n) => (life ? stateNode(n, pos[n.id], lay, focus) : screenNode(n, pos[n.id], lay, focus))).join('');
    const pad = 34;
    const x0 = minX - pad;
    const y0 = minY - pad - 10;
    const w = maxX - minX + pad * 2 + (life ? 60 : 30);
    const h = maxY - minY + pad * 2 + 10;
    const defs = `<defs>${Object.entries(COLOR).map(([k, c]) => `<marker id="mk-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" style="fill:${c}"/></marker>`).join('')}</defs>`;
    const size = UI.map.fit === false ? `width="${w}" height="${h}" style="display:block;margin:0 auto"` : `width="100%" style="display:block;margin:0 auto;height:auto;max-width:${w}px;aspect-ratio:${w}/${h}"`;
    return `<svg ${size} viewBox="${x0} ${y0} ${w} ${h}">${defs}<g>${edgeHtml}</g><g>${nodeHtml}</g></svg>`;
  }

  function side(cur) {
    const item = (key, icon, label, p) => `<button class="nav ${cur.key === key ? 'on' : ''}" data-a="m_sel" data-v="${key}"><span class="row" style="gap:8px;min-width:0">${ic(icon, 16)}<span class="ell">${esc(label)}</span></span><span class="pct">${p}%</span></button>`;
    const c = M.counts();
    const groups = Object.entries(M.groups).map(([g, label]) => {
      const list = Object.entries(M.lifecycles).filter(([, m]) => m.group === g);
      return `<div class="side-sec">${esc(t(label))}</div>${list.map(([name, m]) => item(`life:${name}`, 'route', t(m.title), pct(lifeHits(name)))).join('')}`;
    }).join('');
    return `<aside class="map-side"><button class="nav" data-a="view" data-v="desk">${ic('monitor', 16)}${T('返回管理员界面', 'Back to admin')}</button><div class="side-sec" style="padding-top:2px">${T('界面跳转', 'Screen flows')}</div>${item('screens:partner', 'phone', t(M.screens.partner.title), pct(navHits('partner')))}${item('screens:admin', 'monitor', t(M.screens.admin.title), pct(navHits('admin')))}${groups}
      <div class="note-proto" style="padding:16px 10px 4px">${ic('map', 14)}<span>${T(`共 ${c.machines} 个生命周期、${c.transitions} 种状态变化、${c.nodes} 个界面、${c.edges} 条跳转。`, `${c.machines} lifecycles, ${c.transitions} transitions, ${c.nodes} screens, ${c.edges} navigations.`)}</span></div></aside>`;
  }

  function head(cur) {
    const cov = S.coverage();
    const life = cur.kind === 'life';
    const m = life ? M.lifecycles[cur.id] : null;
    const title = life ? t(m.title) : t(M.screens[cur.id].title);
    const summary = life ? t(m.summary || '') || T('圆角块 = 状态（右边数字是当前演示数据里有多少条记录在这个状态）；箭头 = 允许的状态变化。', 'Box = state (number = records currently in it); arrow = an allowed change.') : T('方块 = 一个界面，箭头 = 一次跳转。绿点表示已经打开过。点任一方块可以直接在原型里打开它。', 'Box = a screen, arrow = a navigation. Green dot = visited. Click a box to open it in the prototype.');
    const legend = life
      ? ['partner', 'admin', 'system', 'any', 'mixed'].map((k) => `<span class="row" style="gap:5px"><i style="width:16px;height:3px;border-radius:2px;background:${COLOR[k]}"></i>${k === 'mixed' ? T('多个角色', 'Several roles') : esc(t(M.ACTORS[k]))}</span>`).join('')
      : ['tab', 'page', cur.id === 'admin' ? 'drawer' : 'sheet', cur.id === 'admin' ? 'modal' : 'external'].map((k) => `<span class="pill nodot">${esc(t(KIND[k]))}</span>`).join('');
    const stat = (label, hit, total) => `<span class="pill nodot" style="background:var(--surface-2)">${esc(label)} <b class="t-num">${hit}/${total}</b></span>`;
    return `<div class="map-head"><div class="grow" style="min-width:0"><div class="row wrap" style="gap:8px"><b style="font-size:18px">${esc(title)}</b>${life ? `<span class="t-mono t-xs c3">${esc(cur.id)} · ${esc(m.req)}</span>` : ''}</div><div class="t-sm c2 mt-4">${esc(summary)}</div><div class="row wrap mt-8 t-xs c2" style="gap:12px">${legend}<span class="row" style="gap:5px"><i style="width:16px;border-top:2px dashed var(--text-3)"></i>${T('虚线 = 还没走过', 'Dashed = not exercised yet')}</span></div></div>
      <div class="col" style="gap:6px;align-items:flex-end">${stat(T('状态变化', 'Transitions'), cov.trHit, cov.trTotal)}${stat(T('界面跳转', 'Navigations'), cov.navHit, cov.navTotal)}${stat(T('界面', 'Screens'), cov.scrHit, cov.scrTotal)}</div></div>`;
  }

  function table(cur, graph) {
    if (cur.kind === 'screens') {
      const nodes = M.screens[cur.id].nodes;
      const label = (id) => (nodes[id] ? t(nodes[id].label) : id);
      return `<table class="tbl"><thead><tr><th>${T('从', 'From')}</th><th>${T('到', 'To')}</th><th>${T('触发', 'Trigger')}</th><th>${T('备注', 'Notes')}</th><th class="num">${T('走过', 'Hits')}</th></tr></thead><tbody>${graph.edges.map((e) => `<tr class="tap ${UI.map.focus && UI.map.focus.id === e.key ? 'sel' : ''}" data-a="m_edge" data-v="${esc(e.key)}"><td>${esc(label(e.from))} <span class="t-mono c3">${esc(e.from)}</span></td><td>${esc(label(e.to))} <span class="t-mono c3">${esc(e.to)}</span></td><td>${esc(e.label)}</td><td class="c3">${e.hidden ? T('次要入口（图中不画）', 'Secondary (not drawn)') : ''}${e.cross ? T('跨端切换', 'Cross-app switch') : ''}</td><td class="num">${hitsCell(e.hits)}</td></tr>`).join('')}</tbody></table>`;
    }
    const m = M.lifecycles[cur.id];
    return `<table class="tbl"><thead><tr><th>#</th><th>${T('从', 'From')}</th><th>${T('事件', 'Event')}</th><th>${T('到', 'To')}</th><th>${T('谁可以', 'Who')}</th><th>${T('原因', 'Reason')}</th><th>${T('说明', 'Label')}</th><th>${T('需求', 'Req')}</th><th>${T('界面', 'UI')}</th><th class="num">${T('走过', 'Hits')}</th></tr></thead><tbody>${m.transitions.map((tr, i) => {
      const froms = M.fromList(tr);
      const key = `${froms[0]}>${tr.to === '=' ? froms[0] : tr.to}`;
      const hits = S.db.cover.tr[`${cur.id}#${i}`] || 0;
      return `<tr class="tap ${UI.map.focus && UI.map.focus.id === key ? 'sel' : ''}" data-a="m_edge" data-v="${esc(key)}"><td class="c3">${i + 1}</td><td>${froms.map((s) => esc(stateName(cur.id, s))).join(' / ')}</td><td class="t-mono">${esc(tr.event)}</td><td>${esc(stateName(cur.id, tr.to))}</td><td>${actorPills(tr.actor)}</td><td>${tr.reason ? T('必填', 'required') : ''}</td><td>${esc(t(tr.label))}${tr.guard ? `<div class="t-xs c3">${T('条件：', 'Guard: ')}${esc(t(tr.guard))}</div>` : ''}${tr.note ? `<div class="t-xs c3">${esc(t(tr.note))}</div>` : ''}</td><td class="t-mono c3">${esc(tr.req || '')}</td><td>${tr.ui ? `<button class="link t-mono" data-a="m_open" data-v="${esc(tr.ui)}">${esc(tr.ui)}</button>` : '<span class="c3">—</span>'}</td><td class="num">${hitsCell(hits)}</td></tr>`;
    }).join('')}</tbody></table>`;
  }

  function trRow(name, x) {
    const tr = x.tr;
    return `<div class="trace-item"><div class="row between"><b>${esc(t(tr.label))}</b>${hitsCell(x.hits)}</div><div class="t-xs c2 mt-4"><span class="t-mono">${esc(tr.event)}</span> · ${M.fromList(tr).map((s) => esc(stateName(name, s))).join(' / ')} → ${esc(stateName(name, tr.to))}</div><div class="row wrap mt-4" style="gap:4px">${actorPills(tr.actor)}${tr.reason ? `<span class="pill nodot hold">${T('需填原因', 'Reason')}</span>` : ''}</div>${tr.req ? `<div class="t-xs c3 mt-4 t-mono">${esc(tr.req)}</div>` : ''}${tr.ui ? `<button class="btn xs soft mt-4" data-a="m_open" data-v="${esc(tr.ui)}">${ic('eye', 13)}${T('在原型里打开', 'Open in prototype')} · ${esc(tr.ui)}</button>` : ''}</div>`;
  }

  function details(cur, graph, focus) {
    if (!focus) return `<div class="note-proto">${ic('map', 14)}<span>${T('点图里的方块或箭头查看详情；点下面表格的“界面”可以直接跳到原型对应位置。', 'Click a box or arrow for details; click a UI link in the table to jump into the prototype.')}</span></div>`;
    const close = `<button class="icon-btn" data-a="m_clear" style="width:28px;height:28px">${ic('x', 15)}</button>`;
    if (cur.kind === 'screens') {
      const nodes = M.screens[cur.id].nodes;
      const label = (id) => (nodes[id] ? t(nodes[id].label) : id);
      if (focus.kind === 'node') {
        const n = graph.nodes.find((x) => x.id === focus.id);
        if (!n) return '';
        const out = graph.edges.filter((e) => e.from === n.id);
        const inc = graph.edges.filter((e) => e.to === n.id);
        const list = (arr, dir) => arr.map((e) => `<div class="row between t-xs" style="padding:3px 0"><span class="ell">${dir} ${esc(label(dir === '→' ? e.to : e.from))} <span class="c3">· ${esc(e.label)}</span></span>${hitsCell(e.hits)}</div>`).join('') || `<div class="t-xs c3">—</div>`;
        return `<div class="card tight"><div class="row between"><b>${esc(n.label)}</b>${close}</div><div class="t-xs c3 t-mono">${esc(t(KIND[n.kind]))} · ${esc(n.id)}${n.req ? ` · ${esc(n.req)}` : ''}</div><div class="t-xs c2 mt-4">${T('打开过', 'Visited')} ${n.hits} ${T('次', 'times')}</div><div class="sec-h" style="padding:10px 0 2px">${T('可以去', 'Goes to')}</div>${list(out, '→')}<div class="sec-h" style="padding:10px 0 2px">${T('从这里来', 'Comes from')}</div>${list(inc, '←')}${n.kind !== 'external' ? `<button class="btn sm primary block mt-8" data-a="m_open" data-v="${cur.id}.${esc(n.id)}">${ic('eye', 15)}${T('在原型里打开', 'Open in prototype')}</button>` : ''}</div>`;
      }
      const e = graph.edges.find((x) => x.key === focus.id);
      if (!e) return '';
      return `<div class="card tight"><div class="row between"><b>${esc(e.label)}</b>${close}</div><div class="t-sm mt-4">${esc(label(e.from))} → ${esc(label(e.to))}</div><div class="t-xs c2 mt-4">${T('走过', 'Exercised')} ${e.hits} ${T('次', 'times')}${e.hidden ? ` · ${T('次要入口', 'secondary')}` : ''}${e.cross ? ` · ${T('跨端', 'cross-app')}` : ''}</div><button class="btn sm soft block mt-8" data-a="m_open" data-v="${cur.id}.${esc(e.from)}">${ic('eye', 15)}${T('打开起点界面去试', 'Open the start screen')}</button></div>`;
    }
    const name = cur.id;
    if (focus.kind === 'node') {
      const n = graph.nodes.find((x) => x.id === focus.id);
      if (!n) return '';
      const outs = M.lifecycles[name].transitions.map((tr, i) => ({ tr, i, hits: S.db.cover.tr[`${name}#${i}`] || 0 })).filter((x) => M.fromList(x.tr).includes(n.id));
      const recs = records(name).filter((r) => r[M.lifecycles[name].field || 'state'] === n.id).slice(0, 8);
      const start = n.kind === 'start';
      const headline = start ? `<b>${T('新建记录', 'Record creation')}</b>` : `<span>${App.pill(name, n.id)}</span>`;
      const info = start ? T('记录从这里诞生，下面是所有创建方式。', 'Where records are born; every way to create one.') : `${n.final ? T('终态', 'Final state') : T('中间状态', 'Intermediate state')} · ${T('当前', 'now')} ${n.count || 0} ${T('条记录', 'records')}`;
      return `<div class="card tight"><div class="row between">${headline}${close}</div><div class="t-xs c2 mt-4">${info}</div>${!start && recs.length ? `<div class="row wrap mt-4" style="gap:4px">${recs.map((r) => `<span class="t-mono t-xs pill nodot">${esc(r.id)}</span>`).join('')}</div>` : ''}<div class="sec-h" style="padding:10px 0 4px">${T('从这里可以', 'From here')}</div><div class="col" style="gap:6px;align-items:stretch">${outs.map((x) => trRow(name, x)).join('') || `<div class="t-xs c3">${T('终态，没有后续变化', 'Final, no further changes')}</div>`}</div></div>`;
    }
    const e = graph.edges.find((x) => x.key === focus.id);
    if (!e) return '';
    return `<div class="card tight"><div class="row between"><b>${esc(stateName(name, e.from))} → ${esc(stateName(name, e.to))}</b>${close}</div><div class="col mt-8" style="gap:6px;align-items:stretch">${e.items.map((x) => trRow(name, x)).join('')}</div></div>`;
  }

  function traceItem(x) {
    if (x.kind === 'nav') return `<div class="trace-item ${x.unmapped ? 'bad' : ''}">${ic('route', 12)} <b>${x.role === 'partner' ? T('手机', 'Phone') : T('电脑', 'Desk')}</b> <span class="t-mono">${esc(x.from)} → ${esc(x.to)}</span>${x.unmapped ? `<div class="t-xs">${T('这条跳转不在地图里', 'This navigation is not in the map')}</div>` : ''}<div class="t-xs c3">${App.fmtAgo(x.t)}</div></div>`;
    if (x.kind === 'split') return `<div class="trace-item">✂ <span class="t-mono">${esc(x.rec)}</span> ${T('拆分', 'split')} ${esc(x.note)}<div class="t-xs c3">${App.fmtAgo(x.t)}</div></div>`;
    const m = M.lifecycles[x.machine];
    return `<div class="trace-item" data-a="m_sel" data-v="life:${esc(x.machine)}" style="cursor:pointer"><span class="t-mono">${esc(x.machine)}.${esc(x.event)}</span> <span class="c3 t-mono">${esc(x.rec)}</span><div>${esc(stateName(x.machine, x.from))} → ${m ? esc(stateName(x.machine, x.to)) : esc(x.to)}</div><div class="t-xs c3">${esc(App.uname(x.user))} · ${esc(x.role)} · ${esc(x.device || '')} · ${App.fmtAgo(x.t)}</div></div>`;
  }

  function sidePanel(cur, graph) {
    const focus = UI.map.focus;
    const bad = S.db.unmapped;
    const badHtml = bad.length ? bad.slice(0, 15).map((x) => `<div class="trace-item bad">${x.kind === 'nav' ? `${ic('route', 12)} <span class="t-mono">${esc(x.role)}: ${esc(x.from)} → ${esc(x.to)}</span>` : `<span class="t-mono">${esc(x.machine)}.${esc(x.event)}</span> ${T('在状态', 'from')} <span class="t-mono">${esc(x.from)}</span>`}<div class="t-xs">${App.fmtAgo(x.t)}</div></div>`).join('') : `<div class="t-xs c3">${T('目前所有操作都在地图里 ✓', 'Everything so far is in the map ✓')}</div>`;
    const trace = S.db.trace.slice(0, 40);
    return `<aside class="map-trace">${details(cur, graph, focus)}
      <div><div class="sec-h" style="padding:0 0 6px">${T('地图外的操作', 'Not in the map')}<span class="badge-n ${bad.length ? 'red' : ''}">${bad.length}</span></div><div class="col" style="gap:6px;align-items:stretch">${badHtml}</div></div>
      <div><div class="sec-h" style="padding:0 0 6px">${T('操作轨迹', 'Trace')}<button data-a="resetCoverage">${T('清空覆盖记录', 'Reset coverage')}</button></div><div class="col" style="gap:6px;align-items:stretch">${trace.length ? trace.map(traceItem).join('') : `<div class="t-xs c3">${T('还没有操作。切到“合作伙伴”或“管理员”点点看。', 'Nothing yet. Switch to Partner or Admin and try things.')}</div>`}</div></div></aside>`;
  }

  function render() {
    const cur = current();
    const graph = cur.kind === 'screens' ? screenGraph(cur.id) : lifeGraph(cur.id);
    let opt;
    if (cur.kind === 'life') opt = { NW: 156, NH: 52, GX: 150, GY: 46 };
    else if (cur.id === 'admin') opt = { NW: 172, NH: 46, GX: 96, GY: 12, colOf: (n) => ({ page: 0, drawer: 1, modal: 2, external: 2 }[n.kind] ?? 1) };
    else opt = { NW: 172, NH: 46, GX: 70, GY: 12, seedCol: (n, col) => (n.kind === 'tab' ? col.home ?? 1 : 1) };
    const lay = layout(graph, opt);
    const focus = UI.map.focus && UI.map.focus.sel === cur.key ? UI.map.focus : null;
    if (!focus) UI.map.focus = null;
    const fit = UI.map.fit !== false;
    const zoom = `<div class="map-zoom seg">${[[true, T('适应窗口', 'Fit')], [false, T('实际大小', '100%')]].map(([v, l]) => `<button class="${fit === v ? 'on' : ''}" data-a="m_fit" data-v="${v ? 1 : 0}">${l}</button>`).join('')}</div>`;
    return `<div class="mapv">${side(cur)}<div class="map-main">${head(cur)}<div class="map-stage">${zoom}<div class="map-canvas ${fit ? 'fit' : ''}" data-scroll="map:${cur.key}">${drawSvg(graph, lay, cur, focus)}</div></div><div class="map-table" data-scroll="mapt:${cur.key}">${table(cur, graph)}</div></div>${sidePanel(cur, graph)}</div>`;
  }

  Object.assign(A, {
    m_fit: (v) => {
      UI.map.fit = v === '1' || v === 1 || v === true;
      App.persistUI();
    },
    m_sel: (v) => {
      UI.map.sel = v;
      UI.map.focus = null;
      if (UI.view !== 'map') UI.view = 'map';
      App.persistUI();
    },
    m_node: (id) => {
      const cur = current();
      UI.map.focus = UI.map.focus && UI.map.focus.kind === 'node' && UI.map.focus.id === id ? null : { kind: 'node', id, sel: cur.key };
      App.persistUI();
    },
    m_edge: (key) => {
      const cur = current();
      UI.map.focus = { kind: 'edge', id: key, sel: cur.key };
      App.persistUI();
    },
    m_clear: () => {
      UI.map.focus = null;
      App.persistUI();
    },
    m_open: (v) => {
      const [role, id] = String(v).split('.');
      if (!M.screens[role] || !M.screens[role].nodes[id]) {
        App.toast(role === 'admin' ? 'desk' : 'phone', T('这个界面不存在', 'Unknown screen'), true);
        return;
      }
      if (role === 'admin' && id === 'systemFlows') {
        App.dgo(id);
        return;
      }
      if (role === 'partner') {
        UI.view = 'phone';
        window.Partner.jump(id);
      } else {
        UI.view = 'desk';
        window.Admin.jump(id);
      }
      App.persistUI();
    },
  });

  window.MapView = { render, layout, screenGraph, lifeGraph };
})();
