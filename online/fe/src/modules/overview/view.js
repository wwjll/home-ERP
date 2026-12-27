import { api } from '../../data/api-client';
import { ic } from '../../shared/icons.js';
import { T } from '../../i18n/preferences';
import { admin, avatar, categoryName, date, esc, page, pageName, totals } from '../../shared/fields.js';

// Mapbox's CSP worker must be a same-origin asset under the Vite base.
let overviewMap;
const userKey = 'home-erp:overview-user';
async function loadMapbox() {
  const [{ default: mapboxgl }, { default: workerUrl }] = await Promise.all([
    import('mapbox-gl/dist/mapbox-gl-csp.js'),
    import('mapbox-gl/dist/mapbox-gl-csp-worker.js?url'),
    import('mapbox-gl/dist/mapbox-gl.css'),
  ]);
  mapboxgl.workerUrl = workerUrl;
  return mapboxgl;
}
export function disposeOverview() {
  overviewMap?.remove();
  overviewMap = undefined;
}

async function locate(token, address) {
  const query = new URLSearchParams({ q: address, limit: '1', country: 'ca,us', access_token: token });
  const response = await fetch('https://api.mapbox.com/search/geocode/v6/forward?' + query).catch(() => null);
  const result = response?.ok ? await response.json() : null;
  return result?.features?.[0]?.geometry?.coordinates ?? null;
}
// A destination such as "Vancouver 商业仓 · 1350 E Kent Ave N, …" is looked up by the address after the last " · ".
const destinationAddress = (text) => text.split(' · ').pop().trim();
// ADR-0009: the driving route of one shipment, from the Mapbox Directions API.
async function drive(token, from, to) {
  const query = new URLSearchParams({ geometries: 'geojson', overview: 'full', access_token: token });
  const response = await fetch(`https://api.mapbox.com/directions/v5/mapbox/driving/${from.join(',')};${to.join(',')}?` + query).catch(() => null);
  const result = response?.ok ? await response.json() : null;
  return result?.routes?.[0] ?? null;
}
const units = (items = []) => items.reduce((sum, line) => sum + line.quantity, 0);
// Only completed box snapshots count as past shipments.
function shipments(orders) {
  return orders.flatMap((order) => {
    const destination = order.details?.destination?.trim() ?? '';
    const base = { warehouseId: order.warehouseId, destination };
    return order.details.batches.flatMap((batch) => {
      const done = batch.boxes.filter((box) => box.status === 'completed');
      return done.length ? [{ ...base, id: order.id + '/' + batch.id, title: [order.title, batch.inboundNumber].filter(Boolean).join(' · '),
        at: batch.date ? new Date(batch.date + 'T12:00').getTime() : null, boxes: done.length, units: done.reduce((sum, box) => sum + units(box.items), 0) }] : [];
    });
  }).sort((left, right) => (right.at ?? 0) - (left.at ?? 0));
}
const when = (shipment) => shipment.at ? date(shipment.at) : T('日期未填', 'No date');
const amount = (shipment) => T(`${shipment.units} 件 · ${shipment.boxes} 箱`, `${shipment.units} units · ${shipment.boxes} ${shipment.boxes === 1 ? 'box' : 'boxes'}`);
function duration(seconds) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? T(`约 ${hours} 小时 ${rest} 分`, `about ${hours} h ${rest} min`) : T(`约 ${rest} 分钟`, `about ${rest} min`);
}
const routeText = (route) => `${(route.distance / 1000).toFixed(route.distance < 10000 ? 1 : 0)} km · ${duration(route.duration)}`;
// The Inventory page filtered to one warehouse's available stock, optionally one product.
const stockHref = (warehouseId, code) => '#inventory/' + new URLSearchParams({ warehouse: warehouseId, ...(code ? { code } : {}), status: 'available' });

// Measure the actual overlays, including the space reserved for the zoom buttons.
function mapPadding(canvas, panel, side) {
  const bounds = canvas.getBoundingClientRect();
  const left = panel.hidden ? null : panel.getBoundingClientRect();
  const right = side.offsetWidth ? side.getBoundingClientRect() : null;
  if (getComputedStyle(side.querySelector('[data-cards]')).flexDirection === 'row') {
    const top = Math.ceil((left ?? right).bottom - bounds.top) + 32;
    return { top, bottom: 76, left: 36, right: 36 };
  }
  return {
    top: 60, bottom: 76,
    left: left ? Math.ceil(left.right - bounds.left) + 40 : 60,
    right: right ? Math.ceil(bounds.right - right.left) + 40 : 60,
  };
}

// `view.partnerId` limits the map to one partner's home warehouses; drawMap sets `view.apply` once the map is ready.
async function drawMap(root, token, homes, history, stock, view) {
  const element = root.querySelector('[data-map]');
  const note = root.querySelector('[data-map-note]');
  const panel = root.querySelector('[data-map-panel]');
  const card = root.querySelector('[data-map-panel-body]');
  const side = root.querySelector('.ov-side');
  const padding = () => mapPadding(element, panel, side);
  const say = (text) => {
    note.textContent = text;
    note.hidden = false;
  };
  if (!token) return say(T('未配置 MAPBOX_TOKEN，无法显示地图。', 'MAPBOX_TOKEN is not set, so the map is not shown.'));
  const mapboxgl = await loadMapbox().catch(() => null);
  if (!mapboxgl) return say(T('地图组件加载失败。', 'The map could not be loaded.'));
  if (!element.isConnected) return;
  overviewMap?.remove();
  mapboxgl.accessToken = token;
  const isDark = () => document.documentElement.dataset.theme === 'dark';
  const casing = () => isDark() ? '#000' : '#fff';
  const map = new mapboxgl.Map({
    container: element, style: 'mapbox://styles/mapbox/standard',
    // ADR-0009: a plain monochrome basemap; only place names and 3D buildings are kept.
    config: { basemap: { lightPreset: isDark() ? 'night' : 'day', theme: 'monochrome', show3dObjects: true, show3dBuildings: true, show3dTrees: false,
      show3dLandmarks: false, showLandmarkIcons: false, showLandmarkIconLabels: false, showPointOfInterestLabels: false, showTransitLabels: false,
      showRoadLabels: false, showPedestrianRoads: false, showPlaceLabels: true } },
    center: [-98, 50], zoom: 2.4, attributionControl: false,
  });
  overviewMap = map;
  // ADR-0009: the Standard style is lit as day or night to follow the app theme, also when it changes while the map is open.
  const themeWatch = new MutationObserver(() => {
    map.setConfigProperty('basemap', 'lightPreset', isDark() ? 'night' : 'day');
    if (map.getLayer('route-casing')) map.setPaintProperty('route-casing', 'line-color', casing());
  });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  map.on('remove', () => themeWatch.disconnect());
  map.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-left');
  map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');
  const destinations = [...new Set(history.filter((shipment) => shipment.destination).map((shipment) => destinationAddress(shipment.destination)))];
  const [homePoints, destinationPoints] = await Promise.all([
    Promise.all(homes.map((home) => locate(token, home.location))),
    Promise.all(destinations.map((address) => locate(token, address))),
  ]);
  if (overviewMap !== map) return;
  const homeAt = new Map(homes.map((home, index) => [home.id, homePoints[index]]));
  const destinationAt = new Map(destinations.map((address, index) => [address, destinationPoints[index]]));
  const target = (shipment) => shipment.destination ? destinationAt.get(destinationAddress(shipment.destination)) : null;
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#5e6ad2';
  const routes = new Map();
  let openHome;
  let openPin;
  let selected = 0;
  let activeRoute;
  const fitRoute = (coordinates, duration) => {
    const bounds = coordinates.reduce((box, point) => box.extend(point), new mapboxgl.LngLatBounds(coordinates[0], coordinates[0]));
    map.fitBounds(bounds, { padding: padding(), maxZoom: 15, pitch: 45, duration });
  };
  const showRoute = (coordinates, camera = {}) => {
    activeRoute = coordinates;
    const source = map.getSource('route');
    source?.setData({ type: 'FeatureCollection', features: coordinates ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }] : [] });
    if (coordinates) fitRoute(coordinates, 600);
    else map.easeTo({ pitch: 0, padding: padding(), ...camera });
  };
  // The panel at the top left lists the warehouse's available stock and past shipments; a shipment shows its route, units and date.
  const listCard = (home, card) => {
    const available = stock.filter((row) => row.warehouseId === home.id && row.available > 0);
    const products = available.map((row) => `<a class="mp-row mp-stock" href="${esc(stockHref(home.id, row.code))}"><span class="grow"><span class="mp-title">${esc(row.code)}</span>
      <span class="mp-meta ell">${esc(categoryName(row))}</span></span><span class="mp-count">${row.available}</span>${ic('chevR', 14)}</a>`).join('');
    const total = available.reduce((sum, row) => sum + row.available, 0);
    const own = history.filter((shipment) => shipment.warehouseId === home.id);
    const rows = own.map((shipment, index) => {
      const ready = Boolean(target(shipment));
      const missing = shipment.destination ? T('找不到目的地', 'Destination not found') : T('未填目的地', 'No destination');
      return `<button class="mp-row" type="button" data-shipment="${index}"${ready ? '' : ' disabled'}><span class="grow"><span class="mp-title ell">${esc(shipment.title)}</span>
        <span class="mp-meta">${esc(when(shipment))} · ${esc(amount(shipment))}${ready ? '' : ' · ' + esc(missing)}</span></span>${ready ? ic('chevR', 14) : ''}</button>`;
    }).join('');
    card.innerHTML = `<div class="mp-head">${avatar(home.alias, 'sm')}<span class="grow"><b class="ell">${esc(home.name)}</b><span class="mp-meta">${esc(home.location)}</span></span></div>
      <div class="mp-sec"><span class="grow">${T(`可用库存 · ${total} 件`, `Inventory · ${total} available`)}</span>
      ${products ? `<a class="mp-all" href="${esc(stockHref(home.id))}">${T('查看全部', 'View all')}</a>` : ''}</div>
      ${products || `<p class="mp-empty">${T('没有可用库存。', 'No available stock.')}</p>`}
      <div class="mp-sec">${T('已送仓记录', 'Past shipments')}</div>${rows || `<p class="mp-empty">${T('还没有已送仓记录。', 'No shipments yet.')}</p>`}`;
    card.querySelectorAll('[data-shipment]').forEach((button) => button.addEventListener('click', () => detailCard(home, card, own[Number(button.dataset.shipment)])));
  };
  const detailCard = async (home, card, shipment) => {
    const ticket = ++selected;
    const fact = (name, value, extra = '') => `<dt>${name}</dt><dd${extra}>${esc(value)}</dd>`;
    card.innerHTML = `<div class="mp-head"><button class="icon-btn mp-back" type="button" aria-label="${T('返回列表', 'Back to list')}">${ic('chevL', 15)}</button>
      <b class="grow ell">${esc(shipment.title)}</b></div><dl class="mp-facts">${fact(T('送仓时间', 'Shipped'), when(shipment))}${fact(T('数量', 'Quantity'), amount(shipment))}
      ${fact(T('目的地', 'Destination'), shipment.destination)}${fact(T('路线', 'Route'), T('正在生成导航路线…', 'Finding the driving route…'), ' data-route')}</dl>`;
    card.querySelector('.mp-back').addEventListener('click', () => {
      selected++;
      listCard(home, card);
      showRoute(null);
    });
    const from = homeAt.get(home.id);
    const to = target(shipment);
    const key = from.join(',') + ';' + to.join(',');
    if (!routes.has(key)) routes.set(key, drive(token, from, to));
    const route = await routes.get(key);
    if (ticket !== selected) return;
    card.querySelector('[data-route]').textContent = route ? routeText(route) : T('没有找到驾车路线，已画直线。', 'No driving route found; a straight line is shown.');
    showRoute(route ? route.geometry.coordinates : [from, to]);
  };
  const closePanel = () => {
    panel.hidden = true;
    openPin?.classList.remove('on');
    openHome = undefined;
    openPin = undefined;
    selected++;
    showRoute(null);
    view.onPanel?.(null);
  };
  panel.querySelector('[data-map-panel-close]').addEventListener('click', closePanel);
  // A class rather than :hover reveals the thin scrollbar, because Chromium does not repaint it on a parent's hover.
  panel.addEventListener('mouseenter', () => panel.classList.add('mp-scroll-on'));
  panel.addEventListener('mouseleave', () => panel.classList.remove('mp-scroll-on'));
  const pins = [];
  homes.forEach((home) => {
    const point = homeAt.get(home.id);
    if (!point) return;
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'map-pin';
    pin.setAttribute('aria-label', `${home.name} · ${home.location}`);
    pin.innerHTML = avatar(home.alias);
    const focus = (zoom) => {
      const camera = { center: point, zoom };
      if (openHome === home) return map.easeTo({ ...camera, pitch: 0, padding: padding() });
      selected++;
      openPin?.classList.remove('on');
      pin.classList.add('on');
      openHome = home;
      openPin = pin;
      panel.hidden = false;
      panel.scrollTop = 0;
      listCard(home, card);
      showRoute(null, camera);
      view.onPanel?.(home.id);
    };
    pin.addEventListener('click', (event) => {
      event.stopPropagation();
      if (openHome === home) closePanel();
      else focus(map.getZoom());
    });
    new mapboxgl.Marker({ element: pin }).setLngLat(point).addTo(map);
    pins.push({ home, pin, point, focus });
  });
  // A warehouse card centres the map on its warehouse and opens the same panel as the avatar.
  view.openHome = (id) => {
    const found = pins.find(({ home }) => home.id === id);
    if (!found) return false;
    found.focus(Math.max(map.getZoom(), 11));
    return true;
  };
  // Each home warehouse and destination pair of past shipments draws one straight line.
  const pairs = new Map();
  const homeById = new Map(homes.map((home) => [home.id, home]));
  history.forEach((shipment) => {
    const from = homeAt.get(shipment.warehouseId);
    const to = target(shipment);
    if (from && to) pairs.set(shipment.warehouseId + '|' + to.join(','), { partnerId: homeById.get(shipment.warehouseId)?.partnerId, coordinates: [from, to] });
  });
  const lines = [...pairs.values()];
  const shown = (partnerId) => !view.partnerId || partnerId === view.partnerId;
  const lineData = () => ({ type: 'FeatureCollection', features: lines.filter((line) => shown(line.partnerId))
    .map(({ coordinates }) => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } })) });
  const fit = (duration) => {
    const points = [...pins.filter(({ home }) => shown(home.partnerId)).map(({ point }) => point),
      ...lines.filter((line) => shown(line.partnerId)).map(({ coordinates }) => coordinates[1])];
    note.hidden = Boolean(points.length);
    if (!points.length) return say(view.partnerId ? T('这个用户还没有能在地图上显示的家庭仓。', 'This user has no home warehouse that can be shown on the map.')
      : T('还没有能在地图上显示的家庭仓。', 'No home warehouse can be shown on the map yet.'));
    if (points.length > 1) {
      const bounds = points.reduce((box, point) => box.extend(point), new mapboxgl.LngLatBounds(points[0], points[0]));
      map.fitBounds(bounds, { padding: padding(), maxZoom: 12, pitch: 0, duration });
    } else map.easeTo({ center: points[0], zoom: 11, pitch: 0, padding: padding(), duration });
  };
  const draw = () => {
    map.addSource('routes', { type: 'geojson', data: lineData() });
    map.addLayer({ id: 'routes', type: 'line', source: 'routes', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': accent, 'line-width': 2, 'line-opacity': 0.55, 'line-dasharray': [2, 2], 'line-emissive-strength': 1 } });
    map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': casing(), 'line-width': 8, 'line-opacity': 0.6, 'line-emissive-strength': 1 } });
    map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': accent, 'line-width': 4.5, 'line-emissive-strength': 1 } });
    view.apply = () => {
      pins.forEach(({ home, pin }) => { pin.hidden = !shown(home.partnerId); });
      if (openHome && !shown(openHome.partnerId)) closePanel();
      map.getSource('routes')?.setData(lineData());
      if (!openHome) fit(600);
    };
    pins.forEach(({ home, pin }) => { pin.hidden = !shown(home.partnerId); });
    fit(0);
    map.on('resize', () => {
      if (activeRoute) fitRoute(activeRoute, 0);
      else if (openHome) map.setPadding(padding());
      else fit(0);
    });
  };
  if (map.isStyleLoaded()) draw();
  else map.once('load', draw);
}

export async function overview(actor) {
  const [stock, orders, warehouses, people, map] = await Promise.all([api('/inventory'), api('/records?kind=outboundOrder'),
    api('/warehouses'), admin(actor) ? api('/people') : [], api('/map')]);
  const open = (rows) => rows.filter((row) => row.state !== 'completed' &&
    (!row.details?.boxes?.length || row.details.boxes.some(box => box.status !== 'completed')));
  // UI-07: an admin can limit the figures and the map to one partner; the choice is kept for the browser session.
  const partners = people.filter((person) => person.role === 'partner');
  const view = { partnerId: partners.some((person) => person.id === sessionStorage.getItem(userKey)) ? sessionStorage.getItem(userKey) : '' };
  const place = (home) => [home.city, home.region].filter(Boolean).join(', ') || home.name;
  const figures = (home) => {
    const here = (row) => row.warehouseId === home.id;
    return { ...totals(stock.filter(here)), orders: open(orders.filter(here)).length };
  };
  // UI-07: one floating card per visible home warehouse.
  // Each figure links to its page filtered to the warehouse where that page has the filter; the rest of the card opens the map panel.
  const homeCard = (home) => {
    const all = figures(home);
    const bar = ['pending', 'available', 'boxed'].filter((key) => all[key] > 0)
      .map((key) => `<span class="hc-seg hc-${key}" data-grow="${all[key]}"></span>`).join('');
    const inventory = (status) => '#inventory/' + new URLSearchParams({ warehouse: home.id, ...(status ? { status } : {}) });
    const stat = (name, value, href) => `<a class="hc-link" href="${esc(href)}">${esc(name)} <b>${value}</b></a>`;
    return `<div class="hcard" role="button" tabindex="0" data-home="${esc(home.id)}"><span class="hc-head">${avatar(home.alias)}<span class="grow">
      <b class="ell">${esc(home.alias)}</b><span class="hc-sub ell">${esc(place(home))}</span></span></span>
      <span class="hc-main"><a class="hc-link" href="${esc(inventory(''))}"><b>${all.onHand}</b></a><span class="hc-sub">${T('件在库', 'on hand')} · ${T('可用', 'avail.')} ${all.available}</span></span>
      <span class="hc-bar">${bar}</span>
      <span class="hc-stats">${stat(T('待处理', 'Pending'), all.pending, inventory('pending'))}${stat(T('已装箱', 'Boxed'), all.boxed, inventory('boxed'))}</span>
      <a class="hc-foot hc-link" href="${esc('#orders/' + new URLSearchParams({ warehouse: home.id }))}"><span>${T('未完工单', 'Open orders')}</span><b>${all.orders}</b></a></div>`;
  };
  const cards = () => {
    const shown = homes.filter((home) => !view.partnerId || home.partnerId === view.partnerId);
    if (!shown.length) return `<p class="hc-empty">${T('没有家庭仓。', 'No home warehouses.')}</p>`;
    return shown.map(homeCard).join('');
  };
  const drawCards = (root) => {
    const list = root.querySelector('[data-cards]');
    list.innerHTML = cards();
    // The CSP blocks inline style attributes, so each segment's share is set here.
    list.querySelectorAll('[data-grow]').forEach((segment) => { segment.style.flexGrow = segment.dataset.grow; });
    view.onPanel?.(view.openId ?? null);
  };
  const everyone = T('全部用户', 'All users');
  const option = (id, face, text) => `<button class="mm-item${id === view.partnerId ? ' on' : ''}" type="button" role="menuitemradio" aria-checked="${id === view.partnerId}"
    data-ov-user="${esc(id)}">${face}<span class="fm-text">${esc(text)}</span>${ic('check', 14)}</button>`;
  const choice = () => {
    const person = partners.find((entry) => entry.id === view.partnerId);
    return person ? `${avatar(person.alias, 'sm')}<span class="fm-text">${esc(person.alias)}</span>` : `${ic('users', 15)}<span class="fm-text">${everyone}</span>`;
  };
  const userMenu = admin(actor) && partners.length ? `<div class="ov-user"><button class="btn ov-user-btn" type="button" data-ov-user-toggle aria-haspopup="menu" aria-expanded="false"
    aria-label="${T('按用户筛选', 'Filter by user')}"><span class="ov-user-now" data-ov-user-now>${choice()}</span>${ic('chevD', 14)}</button>
    <div class="ov-user-menu" role="menu" hidden><span class="fm-head">${T('按用户筛选', 'Filter by user')}</span>${option('', ic('users', 15), everyone)}<div class="mm-sep"></div>
    ${partners.map((person) => option(person.id, avatar(person.alias, 'sm'), person.alias)).join('')}</div></div>` : '';
  // UI-07: home warehouses are marked with their partner's avatar; past shipments with a destination draw a line to it.
  const aliases = new Map(people.map((person) => [person.id, person.alias]));
  const homes = warehouses.map((home) => ({ ...home, alias: aliases.get(home.partnerId) ?? actor.alias }));
  const history = shipments(orders);
  const mapCard = `<section class="ov-map" aria-label="${T('家庭仓地图', 'Home warehouse map')}"><div class="ov-map-canvas" data-map></div>
    <p class="ov-map-note" data-map-note hidden></p>
    <aside class="ov-panel" data-map-panel hidden><button class="icon-btn ov-panel-close" type="button" data-map-panel-close aria-label="${T('关闭', 'Close')}">${ic('x', 14)}</button>
    <div class="mp" data-map-panel-body></div></aside></section>`;
  const mount = (root) => {
    const list = root.querySelector('[data-cards]');
    view.onPanel = (id) => {
      view.openId = id;
      list.querySelectorAll('[data-home]').forEach((card) => card.classList.toggle('on', card.dataset.home === id));
    };
    list.addEventListener('click', (event) => {
      if (event.target.closest('a')) return;
      const card = event.target.closest('[data-home]');
      if (card && !view.openHome?.(card.dataset.home)) location.hash = stockHref(card.dataset.home);
    });
    list.addEventListener('keydown', (event) => {
      if (!event.target.matches('.hcard') || (event.key !== 'Enter' && event.key !== ' ')) return;
      event.preventDefault();
      event.target.click();
    });
    // A class rather than :hover reveals the thin scrollbar, because Chromium does not repaint it on a parent's hover.
    list.addEventListener('mouseenter', () => list.classList.add('mp-scroll-on'));
    list.addEventListener('mouseleave', () => list.classList.remove('mp-scroll-on'));
    drawCards(root);
    drawMap(root, map.token, homes, history, stock, view);
    const box = root.querySelector('.ov-user');
    if (!box) return;
    const toggle = box.querySelector('[data-ov-user-toggle]');
    const menu = box.querySelector('.ov-user-menu');
    const show = (open) => {
      menu.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', () => show(menu.hidden));
    menu.addEventListener('click', (event) => {
      const item = event.target.closest('[data-ov-user]');
      if (!item) return;
      view.partnerId = item.dataset.ovUser;
      sessionStorage.setItem(userKey, view.partnerId);
      menu.querySelectorAll('[data-ov-user]').forEach((entry) => {
        entry.classList.toggle('on', entry === item);
        entry.setAttribute('aria-checked', String(entry === item));
      });
      box.querySelector('[data-ov-user-now]').innerHTML = choice();
      drawCards(root);
      view.apply?.();
      show(false);
    });
    const outside = (event) => {
      if (!box.isConnected) return ['click', 'keydown'].forEach((type) => document.removeEventListener(type, outside));
      if ((event.type === 'click' && !box.contains(event.target)) || event.key === 'Escape') show(false);
    };
    ['click', 'keydown'].forEach((type) => document.addEventListener(type, outside));
  };
  return page(pageName('overview'), `<div class="ov">${mapCard}<aside class="ov-side">${userMenu}<div class="hcards" data-cards></div></aside></div>`, { mount });
}
