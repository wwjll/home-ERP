import { ic } from '../../shared/icons.js';
import { T, locale } from '../../i18n/preferences';
import { categoryName, esc, pill } from '../../shared/fields.js';

// OUT-06: boxes show as cards or as the packing table; the choice is remembered in this browser.
const viewKey = 'home-erp:box-view';
export const boxView = () => {
  try {
    return localStorage.getItem(viewKey) === 'list' ? 'list' : 'cards';
  } catch {
    return 'cards';
  }
};
export function setBoxView(view) {
  try {
    localStorage.setItem(viewKey, view === 'list' ? 'list' : 'cards');
  } catch {}
}
export const boxViewSwitch = () => {
  const view = boxView();
  const option = (key, icon, text) => `<button type="button" class="${view === key ? 'on' : ''}" data-action="box-view" data-view="${key}"
    aria-pressed="${view === key}">${ic(icon, 13)}${text}</button>`;
  return `<div class="seg" role="group" aria-label="${T('箱子视图', 'Box view')}">${option('cards', 'grid', T('卡片', 'Cards'))}${option('list', 'menu', T('列表', 'List'))}</div>`;
};

// OUT-06: a size reads as three positive numbers in cm (e.g. 54×46×44).
export function boxSides(sizeCm) {
  const sides = (sizeCm ?? '').split(/\s*[×xX*]\s*/).map(Number);
  return sides.length === 3 && sides.every((side) => side > 0) ? sides : null;
}
const boxVolume = (box) => {
  const sides = boxSides(box.sizeCm);
  return sides ? sides[0] * sides[1] * sides[2] / 1e6 : null;
};
const boxUnits = (box) => box.items.reduce((sum, item) => sum + item.quantity, 0);
const boxDimensions = (box) => boxSides(box.sizeCm);
const cubicValue = (value) => value.toLocaleString(locale(), { maximumFractionDigits: 3 });
const cubic = (value) => cubicValue(value) + ' m³';
const kilos = (value) => value.toLocaleString(locale(), { maximumSignificantDigits: 15 });

// Totals for a list of boxes; partial sums name how many boxes they cover.
export function boxTotals(boxes) {
  let units = 0, weight = 0, weighed = 0, volume = 0, measured = 0;
  for (const box of boxes) {
    units += boxUnits(box);
    if (box.weightKg != null) {
      weight += box.weightKg;
      weighed += 1;
    }
    const size = boxVolume(box);
    if (size != null) {
      volume += size;
      measured += 1;
    }
  }
  const partial = (text, count) => !count ? '—' : count === boxes.length ? text : T(`${text}（${count}/${boxes.length} 箱）`, `${text} (${count}/${boxes.length} boxes)`);
  return { units, volume: partial(cubic(volume), measured), weight: partial(kilos(weight), weighed), weightKg: partial(`${kilos(weight)} kg`, weighed) };
}

// OUT-06: the label cell; labels saved before 2026-12-11 hold a filename instead of a file id.
export function boxLabel(box, index, files, labelRec) {
  const file = files.find((entry) => entry.id === box.label) ?? files.find((entry) => entry.name === box.label && entry.state === 'stored');
  const stored = file?.state === 'stored';
  const shown = !file ? esc(box.label || '—') : file.state === 'cleared' ? `<span class="c3">${T('已清理', 'Cleared')}</span>`
    : stored ? `<button type="button" class="box-preview" data-action="preview-label" data-id="${esc(file.id)}" title="${esc(file.name)}" aria-haspopup="dialog">${ic('file', 14)} ${T('预览', 'Preview')}</button>` : '—';
  const del = box.status !== 'returned' && stored && file.canDelete ? `<button type="button" class="icon-btn box-delete" data-action="delete-file" data-id="${esc(file.id)}"
    aria-label="${T('删除箱唛', 'Delete label')}">${ic('x', 15)}</button>` : '';
  const upload = labelRec ? `<label class="btn sm ghost box-upload">${stored ? T('更换', 'Replace') : T('上传', 'Upload')}<input type="file" hidden
    accept="image/*,application/pdf" data-box-label="${esc(box.id ?? String(index))}" data-rec="${esc(labelRec)}"></label>` : '';
  return `<div class="box-label">${upload && shown === '—' ? '' : shown}${upload}${del}</div>`;
}

// The carton drawing. One scale per page keeps sizes comparable: length → width, height → height, width → depth.
const VIEW_W = 240;
const VIEW_H = 170;
const DEPTH = 0.62;
const PLAIN = [48, 36, 32];
const fitScale = ([length, width, height]) => Math.min((VIEW_W - 16) / (length + width * DEPTH), (VIEW_H - 14) / (height + width * DEPTH * DEPTH));
export const artScale = (boxes) => Math.min(2.25, ...boxes.map((box) => fitScale(boxSides(box.sizeCm) ?? PLAIN)));
export const boxLines = (box, products) => box.items.map((item) => `${products[item.productId]?.code ?? '?'} ×${item.quantity}`);

export function cartonSvg({ sizeCm, lines: codes, done = false, scale = 2.25 }) {
  const sides = boxSides(sizeCm);
  const [length, width, height] = sides ?? PLAIN;
  const s = Math.min(scale, fitScale([length, width, height]));
  const w = length * s, h = height * s, dx = width * s * DEPTH, dy = dx * DEPTH;
  const ox = (VIEW_W - w - dx) / 2, oy = VIEW_H - 8 - h;
  const top = done ? '#8d8a84' : '#c4935f', front = done ? '#77746f' : '#a8794b', side = done ? '#605e5a' : '#87603a', tape = done ? '#9d9a94' : '#d9b07c';
  const pad = Math.max(4, w * 0.06), bar = Math.min(6, h * 0.08);
  const lw = w - pad * 2, lh = h - pad * 2 - bar, ly = oy + pad + bar;
  const fit = (list) => Math.min(15, (lw - 6) / (Math.max(...list.map((text) => text.length)) * 0.74), lh / (list.length * 1.3));
  const all = codes.length ? codes : ['—'];
  const smallest = s < 2 ? 6 : 7.5;
  let lines = all.length > 3 ? all.slice(0, 2).concat(`+${all.length - 2}`) : all.slice();
  if (fit(lines) < smallest && lines.length > 1) lines = [all[0], `+${all.length - 1}`];
  if (fit(lines) < smallest && lines.length > 1) lines = [all[0].split(' ')[0], `+${all.length - 1}`];
  if (fit(lines) < smallest) lines = [all[0].split(' ')[0]];
  const size = Math.max(5.5, fit(lines));
  const middle = ly + lh / 2;
  const ink = sides ? '#2a1d10' : 'currentColor';
  const text = lines.map((line, index) => `<text x="${(ox + w / 2).toFixed(1)}" y="${(middle - (lines.length - 1) * size * 0.62 + index * size * 1.24 + size * 0.36).toFixed(1)}"
    text-anchor="middle" font-size="${size.toFixed(1)}" fill="${ink}">${esc(line)}</text>`).join('');
  const point = (...pairs) => pairs.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const faces = [
    [[ox, oy], [ox + dx, oy - dy], [ox + w + dx, oy - dy], [ox + w, oy]],
    [[ox + w, oy], [ox + w + dx, oy - dy], [ox + w + dx, oy - dy + h], [ox + w, oy + h]],
    [[ox, oy], [ox + w, oy], [ox + w, oy + h], [ox, oy + h]],
  ];
  const fills = [top, side, front];
  const body = sides
    ? faces.map((face, index) => `<polygon points="${point(...face)}" fill="${fills[index]}"/>`).join('') +
      `<polygon points="${point([ox + w * 0.44, oy], [ox + w * 0.44 + dx, oy - dy], [ox + w * 0.56 + dx, oy - dy], [ox + w * 0.56, oy])}" fill="${tape}" opacity=".9"/>
      <rect x="${(ox + w * 0.44).toFixed(1)}" y="${oy.toFixed(1)}" width="${(w * 0.12).toFixed(1)}" height="${Math.min(14, h * 0.14).toFixed(1)}" fill="${tape}" opacity=".9"/>
      <rect x="${(ox + pad).toFixed(1)}" y="${ly.toFixed(1)}" width="${lw.toFixed(1)}" height="${lh.toFixed(1)}" rx="3" fill="#f3e6cf" opacity="${done ? 0.35 : 0.5}"/>`
    : faces.map((face) => `<polygon points="${point(...face)}" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="5 4"/>`).join('');
  const shadow = sides ? `<ellipse cx="${(ox + (w + dx) / 2).toFixed(1)}" cy="${(oy + h + 2).toFixed(1)}" rx="${((w + dx) / 2).toFixed(1)}" ry="4" fill="#000" opacity=".3"/>` : '';
  const r = Math.max(8, Math.min(12, w * 0.08));
  const check = done ? `<g transform="translate(${(ox + w - r * 0.4).toFixed(1)},${(oy + h - r * 0.5).toFixed(1)})"><circle r="${r.toFixed(1)}" fill="#3fb27f"/>
    <path d="M${(-r * 0.45).toFixed(1)} 0 l${(r * 0.33).toFixed(1)} ${(r * 0.33).toFixed(1)} l${(r * 0.62).toFixed(1)} ${(-r * 0.62).toFixed(1)}" stroke="#fff" stroke-width="${(r * 0.22).toFixed(1)}" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>` : '';
  return `<svg viewBox="0 0 ${VIEW_W} ${VIEW_H}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${shadow}${body}<g class="bx-ink">${text}</g>${check}</svg>`;
}

// Cards for one group of boxes. `options`:
// number(box, index), products (by id), files, labelRec, scale, compact,
// selectable (checkbox when not restoreBlocked), status (show the pill), reasons (restoreBlocked text),
// edit(box) for an editable panel, add for the add-box panel, note for the read-only footer.
export function boxCards(boxes, options) {
  const { number = (_box, index) => index + 1, products, files, labelRec, scale = artScale(boxes), compact = false, selectable = false,
    status = true, reasons = {}, edit, add, note = '' } = options;
  const cards = boxes.map((box, index) => {
    const n = number(box, index);
    const units = boxUnits(box);
    const volume = boxVolume(box);
    const boxStatus = box.status || (typeof status === 'string' ? status : '');
    const done = boxStatus === 'completed';
    const blocked = box.restoreBlocked;
    const pick = selectable && !blocked ? `<label class="box-pick"><input type="checkbox" data-shipment-pick hidden disabled data-units="${units}" value="${esc(box.id)}"
      aria-label="${T(`选择第 ${n} 箱`, `Select box ${n}`)}"></label>` : '';
    const head = `<div class="bx-head">${pick}<span class="bx-no">${T(`箱 ${n}`, `Box ${n}`)}</span>${status && boxStatus ? pill(boxStatus) : ''}
      <span class="grow"></span><button type="button" class="icon-btn bx-toggle" data-action="bx-toggle" aria-expanded="false"
      aria-label="${T(`展开第 ${n} 箱`, `Open box ${n}`)}">${ic('chevD', 15)}</button></div>`;
    const art = `<div class="bx-art" data-art data-size="${esc(box.sizeCm ?? '')}" data-lines="${esc(boxLines(box, products).join('|'))}"
      data-scale="${scale}"${done ? ' data-done' : ''}>${cartonSvg({ sizeCm: box.sizeCm, lines: boxLines(box, products), done, scale })}</div>`;
    const kg = box.weightKg != null ? `${kilos(box.weightKg)} kg` : '—';
    const dimensions = boxDimensions(box);
    const dimensionText = dimensions ? `${T('长', 'L')} ${dimensions[0]} · ${T('宽', 'W')} ${dimensions[1]} · ${T('高', 'H')} ${dimensions[2]}` : '—';
    const stats = compact
      ? `<div class="bx-stats"><span>${T(`<b>${units}</b> 件`, `<b>${units}</b> units`)}</span><span>${kg}</span></div>`
      : `<div class="bx-stats"><span>${T(`<b>${units}</b> 件`, `<b>${units}</b> units`)}</span><span class="bx-dimensions">${esc(dimensionText)}</span>
        <span>${volume != null ? cubic(volume) : '—'}</span><span>${kg}</span></div>`;
    const label = `<div class="bx-label"><span class="c3">${T('箱唛', 'Label')}</span>${boxLabel(box, index, files, labelRec)}</div>`;
    const reason = blocked ? `<div class="bx-reason">${esc(reasons[blocked] ?? '')}</div>` : '';
    const panel = edit?.(box) || readOnly(box, products, compact ? label : '', note);
    const classes = ['bx', done && 'done', box.status === 'returned' && 'returned', blocked && 'blocked', edit && 'editable'].filter(Boolean).join(' ');
    return `<article class="${classes}" data-bx>${head}<div class="bx-main">${art}${stats}${reason || (compact ? '' : label)}</div>
      <div class="bx-more" hidden>${panel}</div></article>`;
  });
  if (add) {
    cards.push(`<article class="bx bx-add" data-bx><button type="button" class="bx-main bx-add-btn" data-action="bx-toggle" aria-expanded="false">
      <span class="bx-plus">${ic('plus', 18)}</span>${T('添加一箱', 'Add box')}</button><div class="bx-more" hidden>${add}</div></article>`);
  }
  return `<div class="bx-grid${compact ? ' compact' : ''}">${cards.join('')}</div>`;
}

// The read-only side of an opened card, grouped as in the inventory list: the contents joined by an accent line,
// then size and weight in one column (the volume follows the size it is worked out from; the weight is entered by hand).
function readOnly(box, products, label, note) {
  const rows = box.items.map((item) => {
    const product = products[item.productId];
    return `<div class="bx-row"><span class="bx-code mono">${esc(product?.code ?? '?')}</span><span class="bx-cat">${esc(product ? categoryName(product) : '')}</span>
      <span class="bx-qty"><i>×</i>${item.quantity}</span></div>`;
  }).join('');
  const count = box.items.length;
  const volume = boxVolume(box);
  const dimensions = boxDimensions(box);
  const measure = (name, value, kind = '') => `<div class="bx-measure${kind ? ` ${kind}` : ''}"><span>${name}</span><b>${value}</b></div>`;
  const measures = [
    measure(T('长（cm）', 'Length (cm)'), dimensions?.[0] ?? '—'),
    measure(T('宽（cm）', 'Width (cm)'), dimensions?.[1] ?? '—'),
    measure(T('高（cm）', 'Height (cm)'), dimensions?.[2] ?? '—'),
    measure(`${T('体积（m³）', 'Volume (m³)')}<em>${T('自动计算', 'auto')}</em>`, volume != null ? cubicValue(volume) : '—', 'derived'),
    measure(T('重量（kg）', 'Weight (kg)'), box.weightKg != null ? kilos(box.weightKg) : '—', 'weighed'),
  ].join('');
  const section = (title, aside = '') => `<div class="bx-sec"><span>${title}</span>${aside}</div>`;
  const productCount = T(`<b>${count}</b> 个产品`, `<b>${count}</b> ${count === 1 ? 'product' : 'products'}`);
  const notice = note ? `<span class="bx-note">${ic('info', 13)}${esc(note)}</span>` : '';
  return `<div class="bx-detail"><div class="bx-group bx-tree">${section(T('箱内产品', 'Contents'), `<span class="bx-sec-aside">${productCount}</span>`)}<div class="bx-list">${rows}</div></div>
    <div class="bx-group">${section(T('尺寸与重量', 'Size & weight'))}<div class="bx-list">${measures}</div></div>${label}
    <div class="bx-foot">${notice}<span class="grow"></span><button type="button" class="btn sm" data-action="bx-toggle">${T('收起', 'Close')}</button></div></div>`;
}
