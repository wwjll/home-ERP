"use strict";

// Local copies of the application icons used by the standalone preview.
const paths = {
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  truck:
    '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  users:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  db: '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13"/><path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>',
  history:
    '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
  warehouse:
    '<path d="M3 9.5 12 4l9 5.5V20H3Z"/><path d="M7 20v-7h10v7"/><path d="M7 16h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevR: '<path d="m9 6 6 6-6 6"/>',
  chevD: '<path d="m6 9 6 6 6-6"/>',
  sliders:
    '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
  logout:
    '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4M6 12h10"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  pencil: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4"/>',
  calendar:
    '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  pin: '<path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z"/><circle cx="12" cy="9" r="2.5"/>',
};

function ic(name, size = 16, stroke = 1.8) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
}

// This standalone prototype uses in-memory example data.
const warehouses = [
  {
    id: "mike",
    name: "Mike.W · Mississauga",
    partner: "Mike.W",
    location: "Ontario, Canada",
    address: "Mississauga, Ontario",
    destination: "Amazon YYZ4 · Brampton",
  },
  {
    id: "lily",
    name: "Lily.C · Richmond",
    partner: "Lily.C",
    location: "British Columbia, Canada",
    address: "Richmond, British Columbia",
    destination: "Amazon YVR4 · Tsawwassen",
  },
];
const products = {
  F5: "面罩",
  "F5A+": "面罩",
  FX: "面罩",
  "N5+": "面罩",
  NT1: "面罩",
  NT2: "面罩",
};
const state = {
  warehouse: "",
  role: "super",
  acting: false,
  tab: "plan",
  batch: "A",
  selected: new Set(),
  search: "",
  filter: "all",
  hidden: new Set(),
  available: {},
  boxes: [],
  batches: [],
  notes: {},
};
const main = document.querySelector("#main");
const dialog = document.querySelector("#dialog");
let toastTimer;
let labelImages = new Map();

function escapeHtml(value) {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ],
  );
}

function seed() {
  state.available = {
    mike: { F5: 12, "F5A+": 31, FX: 0, "N5+": 8, NT1: 2, NT2: 10 },
    lily: { F5: 24, "F5A+": 6, FX: 18, "N5+": 4, NT1: 9, NT2: 12 },
  };
  state.boxes = [
    {
      id: "BX-001",
      warehouse: "mike",
      items: { F5: 30, "F5A+": 10 },
      size: "45 × 40 × 31",
      weight: 8.6,
      status: "plan",
      batch: null,
    },
    {
      id: "BX-002",
      warehouse: "mike",
      items: { FX: 24 },
      size: "45 × 40 × 31",
      weight: 6.2,
      status: "plan",
      batch: null,
    },
    {
      id: "BX-003",
      warehouse: "mike",
      items: { "N5+": 36 },
      size: "50 × 40 × 35",
      weight: 9.4,
      status: "plan",
      batch: null,
    },
    {
      id: "BX-004",
      warehouse: "mike",
      items: { F5: 20 },
      size: "45 × 40 × 31",
      weight: 5.8,
      status: "processing",
      batch: "A",
    },
    {
      id: "BX-005",
      warehouse: "mike",
      items: { "F5A+": 16, FX: 12 },
      size: "45 × 40 × 31",
      weight: 7.1,
      status: "processing",
      batch: "A",
    },
    {
      id: "BX-006",
      warehouse: "mike",
      items: { NT2: 10 },
      size: "40 × 30 × 25",
      weight: 3.2,
      status: "completed",
      batch: "B",
    },
    {
      id: "BX-007",
      warehouse: "lily",
      items: { F5: 18 },
      size: "45 × 40 × 31",
      weight: 5.4,
      status: "plan",
      batch: null,
    },
  ];
  state.batches = [
    {
      id: "A",
      warehouse: "mike",
      name: "批次 A",
      date: "2026-12-11",
      boxIds: ["BX-004", "BX-005"],
      returned: [],
    },
    {
      id: "B",
      warehouse: "mike",
      name: "批次 B",
      date: "2026-12-09",
      boxIds: ["BX-006"],
      returned: [],
    },
  ];
  state.selected.clear();
  state.notes = {};
  labelImages.clear();
}

function currentWarehouse() {
  return warehouses.find((warehouse) => warehouse.id === state.warehouse);
}

function canEdit() {
  return state.role === "partner" || state.acting;
}

function canReview() {
  return state.role !== "partner" && !state.acting;
}

function page() {
  return location.hash === "#orders" ? "orders" : "inventory";
}

function visibleWarehouses() {
  return state.role === "partner" ? warehouses.slice(0, 1) : warehouses;
}

function boxQuantity(box) {
  return Object.values(box.items).reduce(
    (total, quantity) => total + quantity,
    0,
  );
}

function activeBatchBoxes(batch) {
  return state.boxes.filter(
    (box) => batch.boxIds.includes(box.id) && box.batch === batch.id,
  );
}

function batchComplete(batch) {
  return activeBatchBoxes(batch).every((box) => box.status === "completed");
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3200);
}

function openDialog(title, body) {
  document.querySelector("#account").open = false;
  dialog.innerHTML =
    '<div class="dialog-heading"><h2>' +
    escapeHtml(title) +
    '</h2><button class="close" aria-label="关闭" data-close>×</button></div>' +
    body;
  dialog
    .querySelectorAll("[data-close]")
    .forEach((button) =>
      button.addEventListener("click", () => dialog.close()),
    );
  dialog.showModal();
}

function confirmation(title, copy, buttonText, action, danger = false) {
  openDialog(
    title,
    '<p class="dialog-copy">' +
      copy +
      '</p><div class="dialog-actions"><button class="button" data-close>取消</button><button class="button ' +
      (danger ? "danger" : "primary") +
      '" id="confirm">' +
      buttonText +
      "</button></div>",
  );
  dialog.querySelector("#confirm").addEventListener(
    "click",
    () => {
      action();
      dialog.close();
      render();
    },
    { once: true },
  );
}

function warehouseBar() {
  const warehouse = currentWarehouse();
  return `<label class="switcher">${ic("warehouse", 19)}
    <select id="warehouse" aria-label="选择仓库">
    <option value="" ${warehouse ? "" : "selected"}>选择仓库</option>
    ${visibleWarehouses()
      .map(
        (w) =>
          `<option value="${w.id}" ${w === warehouse ? "selected" : ""}>${w.name}</option>`,
      )
      .join("")}
    </select>${ic("chevD", 15)}</label>`;
}

function emptyWarehouse() {
  return `<section class="choose"><span class="choose-symbol">${ic("warehouse", 32)}</span>
    <h2>选择仓库</h2>
    <div class="options">${visibleWarehouses()
      .map(
        (w) => `<button data-pick="${w.id}">
      <span class="initial">${w.partner[0]}</span>
      <span><b>${w.name}</b><small>${w.location}</small></span>${ic("chevR", 20)}</button>`,
      )
      .join("")}</div>
  </section>`;
}

function status(text, tone = "") {
  if (text === "否") return '<span class="negative">否</span>';
  return `<span class="status ${tone}">${text}</span>`;
}

function header(title, action = "") {
  return `<div class="page-heading"><h1>${title}</h1>${currentWarehouse() ? warehouseBar() : ""}${action}</div>`;
}

function render() {
  const warehouse = currentWarehouse();
  document.title = (page() === "orders" ? "工单" : "库存") + " · Home ERP";
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === page()) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  document.querySelector("#username").textContent =
    document.querySelector("#role").selectedOptions[0].textContent;
  document.querySelector("#avatar").textContent = canEdit()
    ? warehouse?.partner[0] || "M"
    : "W";
  document.querySelector("#admin-nav").innerHTML =
    state.role === "super" && !state.acting
      ? ["审计日志", "数据库表"]
          .map(
            (name, i) =>
              `<button data-info="${name}">${ic(i ? "db" : "history", 17)}${name}<span class="super-badge">超管</span></button>`,
          )
          .join("")
      : "";
  document.querySelector("#acting-banner").innerHTML =
    state.acting && warehouse
      ? `<div class="acting"><div class="wrap">${ic("users", 17)} 正在代为操作 <b>${warehouse.partner}</b><button id="exit-acting">返回我的账号 ${ic("logout", 16)}</button></div></div>`
      : "";
  main.innerHTML = page() === "orders" ? ordersPage() : inventoryPage();
  main.querySelectorAll("[data-draw]").forEach((canvas) => {
    const box = state.boxes.find((item) => item.id === canvas.dataset.draw);
    drawParcel(canvas, box, (Number(box.id.slice(3)) - 1) % 4);
  });
  bindPage();
}
function inventoryRows() {
  const rows = [];
  for (const [code, quantity] of Object.entries(
    state.available[state.warehouse],
  )) {
    if (quantity > 0)
      rows.push({
        id: "available-" + code,
        code,
        quantity,
        available: true,
        boxed: false,
        settled: code === "NT1",
        returns: code === "NT2",
        notes:
          state.notes[state.warehouse + ":available-" + code] ??
          (code === "NT2" ? "翻新批次 · 已完成检测" : "已完成检测，可安排装箱"),
        date: "2026.12.07",
      });
  }
  const boxed = {};
  state.boxes
    .filter(
      (box) =>
        box.warehouse === state.warehouse &&
        ["plan", "processing"].includes(box.status),
    )
    .forEach((box) => {
      for (const [code, quantity] of Object.entries(box.items))
        boxed[code] = (boxed[code] || 0) + quantity;
    });
  for (const [code, quantity] of Object.entries(boxed))
    rows.push({
      id: "boxed-" + code,
      code,
      quantity,
      available: false,
      boxed: true,
      settled: false,
      returns: false,
      notes:
        state.notes[state.warehouse + ":boxed-" + code] ??
        "计划送仓 · 已装箱待发货",
      date: "2026.12.11",
    });
  return rows.sort(
    (left, right) =>
      left.code.localeCompare(right.code) ||
      Number(right.boxed) - Number(left.boxed),
  );
}

function inventoryPage() {
  let output = header("库存");
  if (!currentWarehouse()) return output + emptyWarehouse();
  const rows = inventoryRows();
  output +=
    '<section class="panel"><div class="section-heading"><h2>库存明细 <span class="count" id="line-count"></span></h2><button class="button small" id="columns">' +
    ic("sliders", 16) +
    "显示列</button></div>";
  output +=
    '<div class="toolbar"><label class="search">' +
    ic("search", 18) +
    '<input id="search" aria-label="搜索产品或备注" placeholder="搜索产品编码或备注" value="' +
    escapeHtml(state.search) +
    '"></label>' +
    [
      ["all", "全部状态"],
      ["available", "可用"],
      ["boxed", "已装箱"],
    ]
      .map(
        ([key, label]) =>
          '<button data-filter="' +
          key +
          '" class="filter-chip ' +
          (state.filter === key ? "selected" : "") +
          '">' +
          label +
          "</button>",
      )
      .join("") +
    "</div>";
  const columns = [
    "产品",
    "数量",
    "可用",
    "已装箱",
    "已结算",
    "多次退货",
    "备注",
    "入库日期",
    "",
  ];
  output +=
    '<div class="table-scroll"><table><thead><tr>' +
    columns
      .map(
        (column, index) =>
          '<th data-column="' +
          index +
          '"' +
          (index === 1 ? ' class="number"' : "") +
          ">" +
          column +
          "</th>",
      )
      .join("") +
    "</tr></thead><tbody>";
  output += rows
    .map(
      (row) =>
        '<tr data-stock-row data-search="' +
        escapeHtml(row.code + " " + row.notes).toLowerCase() +
        '" data-status="' +
        (row.available ? "available" : "boxed") +
        '" data-quantity="' +
        row.quantity +
        '">' +
        [
          '<span class="product-code">' +
            row.code +
            '</span><span class="secondary">' +
            products[row.code] +
            "</span>",
          row.quantity,
          status(row.available ? "是" : "否", row.available ? "green" : ""),
          row.boxed
            ? '<a href="#orders">' + status("是", "blue") + "</a>"
            : status("否"),
          status(row.settled ? "是" : "否", row.settled ? "green" : ""),
          status(row.returns ? "是" : "否", row.returns ? "blue" : ""),
          '<div class="table-note" title="' +
            escapeHtml(row.notes) +
            '">' +
            escapeHtml(row.notes) +
            "</div>",
          '<span class="table-note">' + row.date + "</span>",
          '<button class="link" data-edit-note="' + row.id + '">编辑</button>',
        ]
          .map(
            (cell, index) =>
              '<td data-column="' +
              index +
              '"' +
              (index === 1 ? ' class="number"' : "") +
              ">" +
              cell +
              "</td>",
          )
          .join("") +
        "</tr>",
    )
    .join("");
  output +=
    '</tbody></table></div><div id="no-results" class="empty-state" hidden><h2>没有匹配的库存</h2><p>试试其他产品编码或筛选条件。</p></div><div class="table-footer"><span id="row-summary"></span><span>已装箱货品计入在库数量</span></div></section>';
  return output;
}

function updateInventoryFilters() {
  const rows = [...main.querySelectorAll("[data-stock-row]")];
  const visible = rows.filter((row) => {
    const matches =
      row.dataset.search.includes(state.search.toLowerCase().trim()) &&
      (state.filter === "all" || row.dataset.status === state.filter);
    row.hidden = !matches;
    return matches;
  });
  main.querySelector("#line-count").textContent = visible.length + " 条";
  main.querySelector("#row-summary").innerHTML =
    "显示 " +
    visible.length +
    " / " +
    rows.length +
    " 条 · 共 <strong>" +
    visible.reduce((total, row) => total + Number(row.dataset.quantity), 0) +
    " 件</strong>";
  main.querySelector("#no-results").hidden = visible.length > 0;
  main.querySelectorAll("[data-column]").forEach((cell) => {
    cell.hidden = state.hidden.has(Number(cell.dataset.column));
  });
}

function ordersPage() {
  if (!currentWarehouse()) return header("工单") + emptyWarehouse();
  const action = canEdit()
    ? `<button class="button primary" id="new-box">${ic("plus", 17)}新建装箱计划</button>`
    : `<button class="button primary" id="start-acting">${ic("users", 17)}代为操作</button>`;
  const planned = state.boxes.filter(
    (box) => box.warehouse === state.warehouse && box.status === "plan",
  );
  const batches = state.batches.filter(
    (batch) => batch.warehouse === state.warehouse,
  );
  const tabs = [
    ["plan", "发货计划", planned.length],
    [
      "batches",
      "实际送仓",
      batches.filter((batch) => !batchComplete(batch)).length,
    ],
  ];
  return (
    header("工单", action) +
    `
    <div class="tabs" role="tablist" aria-label="工单模块">
    ${tabs.map(([key, name, count]) => `<button role="tab" aria-selected="${state.tab === key}" data-tab="${key}">${name}<span>${count}</span></button>`).join("")}
    </div>` +
    (state.tab === "plan" ? planPanel(planned) : batchesPanel(batches))
  );
}

function totals(boxes) {
  const quantity = boxes.reduce((sum, box) => sum + boxQuantity(box), 0);
  const weight = boxes.reduce((sum, box) => sum + box.weight, 0).toFixed(1);
  return `<b>${boxes.length}</b> 箱 <i></i> <b>${quantity}</b> 件 <i></i> <b>${weight}</b> kg`;
}

function planPanel(planned) {
  const warehouse = currentWarehouse();
  const all = state.boxes.filter(
    (box) => box.warehouse === state.warehouse && box.status !== "released",
  );
  const moved = all.length - planned.length;
  const selected = planned.filter((box) => state.selected.has(box.id));
  const full = selected.length === planned.length;
  return `<section class="plan-head">
    <div><h2>12 月送仓计划</h2>
      <div class="route">${ic("pin", 16)}${warehouse.address.split(",")[0]}<span class="arrow"></span>${warehouse.destination}</div>
    </div>
    <div class="progress"><div>已转送仓 <strong>${moved} <em>/ ${all.length} 箱</em></strong></div>
    <progress max="${all.length || 1}" value="${moved}"></progress></div>
  </section>
  ${
    planned.length
      ? `
    <section class="cards">${planned.map((box) => boxRow(box, false)).join("")}</section>
    <div class="summary">
      ${canEdit() ? `<button id="select-all">${full ? "取消全选" : "全选"}</button>` : ""}
      <span class="totals">${selected.length ? "已选" : "待安排"} ${totals(selected.length ? selected : planned)}</span>
      ${
        canEdit()
          ? `<button class="button primary" id="assign" ${!selected.length ? "disabled" : ""}>安排送仓${ic("truck", 18)}</button>`
          : `<button class="next" data-tab="batches">查看送仓批次 ${ic("chevR", 17)}</button>`
      }
    </div>`
      : `
    <div class="empty-state">当前计划没有待安排的箱子<button class="button" data-tab="batches">查看送仓批次</button></div>`
  }`;
}

function boxRow(box, batchView, returned = false) {
  const selectable = !batchView && canEdit();
  const selected = selectable && state.selected.has(box.id);
  const done = box.status === "completed";
  const items = Object.entries(box.items)
    .map(([code, qty]) => `<span>${code} <em>×</em> ${qty}</span>`)
    .join("");
  let controls = "";
  if (selectable) {
    controls = `<button class="edit" data-edit-box="${box.id}">${ic("pencil", 15)}编辑</button><button data-release="${box.id}">解除</button>`;
  } else if (batchView && !returned) {
    if (!done || canReview())
      controls += `<button data-return="${box.id}">转回计划</button>`;
    if (!done && canReview())
      controls += `<button class="button small" data-complete="${box.id}">${ic("check", 16)}完成</button>`;
  }
  const badge = returned
    ? status("已退回")
    : status(done ? "已完成" : "处理中", done ? "green" : "blue");
  return `<article class="parcel ${selected ? "selected" : ""} ${returned ? "returned" : ""}">
    <div class="art">
      <div class="parcel-head">${selectable ? `<input type="checkbox" data-select-box="${box.id}" aria-label="选择 ${box.id}" ${selected ? "checked" : ""}>` : ""}
      <strong>${box.id}</strong>${batchView ? badge : ""}</div>
      <canvas aria-hidden="true" data-draw="${box.id}"></canvas>
    </div>
    <div class="description">
      <div class="items">${items}</div>
      <div class="measure"><span>${escapeHtml(box.size)} cm</span><i></i><span>${box.weight} kg</span></div>
    </div>
    <div class="parcel-footer">
      <button class="label-button" data-label="${box.id}" aria-label="查看 ${box.id} 箱唛">
        <img src="${labelImage(box)}" alt="">箱唛${ic("search", 14)}
      </button>
      <div class="actions">${controls || (!batchView ? `<b>${boxQuantity(box)} 件</b>` : "")}</div>
    </div>
  </article>`;
}

function batchesPanel(batches) {
  if (!batches.length)
    return '<div class="empty-state">还没有送仓批次<button class="button" data-tab="plan">查看发货计划</button></div>';
  const batch = batches.find((item) => item.id === state.batch) || batches[0];
  state.batch = batch.id;
  const boxes = activeBatchBoxes(batch);
  const completed = boxes.filter((box) => box.status === "completed").length;
  const returned = batch.returned.map((id) =>
    state.boxes.find((box) => box.id === id),
  );
  return `
    <div class="batch-list">${batches
      .map(
        (
          item,
        ) => `<button class="batch-option ${item === batch ? "active" : ""}" data-batch="${item.id}">${escapeHtml(item.name)}
      ${batchComplete(item) ? status("已完成", "green") : status("处理中", "blue")}</button>`,
      )
      .join("")}</div>
    <section class="batch-head">
      <div class="route">${ic("calendar", 16)}${batch.date}<i></i>${currentWarehouse().destination}</div>
      <div class="totals">完成 <b>${completed}</b> 箱 <i></i> 处理中 <b>${boxes.length - completed}</b> 箱 <i></i> 退回 <b>${returned.length}</b> 箱</div>
    </section>
    <section class="cards">${boxes.map((box) => boxRow(box, true)).join("")}${returned.map((box) => boxRow(box, true, true)).join("")}</section>
    ${state.acting ? '<div class="summary"><button class="button" id="review-as-self">返回账号审核</button></div>' : ""}`;
}
function labelImage(box) {
  if (labelImages.has(box.id)) return labelImages.get(box.id);
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 520;
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, 400, 520);
  context.fillStyle = "#1a211b";
  context.font = "bold 23px sans-serif";
  context.fillText("HOME ERP / SAMPLE", 28, 45);
  context.fillRect(24, 63, 352, 2);
  context.font = "13px sans-serif";
  context.fillText("SHIP TO", 28, 96);
  context.font = "bold 22px sans-serif";
  context.fillText(
    "AMAZON " + (box.warehouse === "mike" ? "YYZ4" : "YVR4"),
    28,
    130,
  );
  context.font = "16px sans-serif";
  context.fillText("CANADA", 28, 162);
  context.fillRect(24, 188, 352, 2);
  context.font = "bold 38px sans-serif";
  context.fillText(box.id, 28, 249);
  context.font = "16px sans-serif";
  context.fillText(
    boxQuantity(box) + " UNITS  /  " + box.weight + " KG",
    28,
    283,
  );
  for (let index = 0; index < 76; index += 1) {
    const width = index % 3 === 0 ? 3 : 1;
    context.fillRect(29 + index * 4.4, 329, width, 81);
  }
  context.font = "14px monospace";
  context.fillText("DEMO  " + box.id + "  2026", 55, 440);
  context.font = "11px sans-serif";
  context.fillText("PROTOTYPE SAMPLE — NOT A SHIPPING LABEL", 28, 487);
  const url = canvas.toDataURL("image/png");
  labelImages.set(box.id, url);
  return url;
}

function openLabel(id) {
  const box = state.boxes.find((item) => item.id === id);
  openDialog(
    id + " · 箱唛",
    '<img class="preview-image" src="' +
      labelImage(box) +
      '" alt="' +
      id +
      ' 箱唛放大图">' +
      (canEdit() && box.status === "plan"
        ? '<label class="upload-field">更换箱唛图片<input type="file" id="label-file" accept="image/*"></label><p class="dialog-copy">此原型仅在本页内存预览图片，刷新后恢复示例。</p>'
        : ""),
  );
  dialog
    .querySelector("#label-file")
    ?.addEventListener("change", async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) {
        showToast("请选择 10 MB 以内的图片");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        labelImages.set(id, reader.result);
        box.customLabel = true;
        dialog.querySelector(".preview-image").src = reader.result;
        render();
        showToast("箱唛预览已更新");
      };
      reader.readAsDataURL(file);
    });
}

function startActing() {
  state.acting = true;
  render();
  showToast("已切换为 " + currentWarehouse().partner + " 的操作视角");
}

function exitActing() {
  state.acting = false;
  state.selected.clear();
  render();
  showToast("已返回管理员账号");
}

function assignBatch() {
  const selected = state.boxes.filter(
    (box) =>
      state.selected.has(box.id) &&
      box.status === "plan" &&
      box.warehouse === state.warehouse,
  );
  if (!selected.length || !canEdit()) return;
  const nextId = String(state.batches.length + 1);
  const nextName = "批次 " + String.fromCharCode(65 + state.batches.length);
  openDialog(
    "安排实际送仓",
    '<div class="notice">已选择 ' +
      selected.length +
      " 箱，共 " +
      selected.reduce((total, box) => total + boxQuantity(box), 0) +
      ' 件。</div><form id="batch-form"><label class="form-field">批次名称<input name="name" value="' +
      nextName +
      '" maxlength="40" required></label><label class="form-field">计划送仓日期<input name="date" type="date" value="2026-12-11" required></label><div class="dialog-actions"><button class="button" type="button" data-close>取消</button><button class="button primary" type="submit">创建送仓批次</button></div></form>',
  );
  dialog.querySelector("#batch-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const values = new FormData(event.target);
    const name = values.get("name").trim();
    if (!name) return;
    state.batches.push({
      id: nextId,
      warehouse: state.warehouse,
      name,
      date: values.get("date"),
      boxIds: selected.map((box) => box.id),
      returned: [],
    });
    selected.forEach((box) => {
      box.status = "processing";
      box.batch = nextId;
    });
    state.selected.clear();
    state.batch = nextId;
    state.tab = "batches";
    dialog.close();
    render();
    showToast("已安排 " + selected.length + " 箱送仓");
  });
}

function releaseBox(id) {
  if (!canEdit()) return;
  const box = state.boxes.find((item) => item.id === id);
  confirmation(
    "解除 " + id + " 的装箱",
    "这会拆除该箱，并将 <strong>" +
      boxQuantity(box) +
      " 件货品</strong>释放为可用库存。<br>确认已经拆箱，并准备让这些货品重新参与装箱？",
    "确认解除装箱",
    () => {
      if (box.status !== "plan") return;
      for (const [code, quantity] of Object.entries(box.items))
        state.available[box.warehouse][code] += quantity;
      box.status = "released";
      state.selected.delete(id);
      showToast("已解除装箱，货品恢复为可用库存");
    },
    true,
  );
}

function completeBox(id) {
  if (!canReview()) return;
  const box = state.boxes.find((item) => item.id === id);
  confirmation(
    "确认 " + id + " 已完成送仓",
    "确认后，该箱的 <strong>" +
      boxQuantity(box) +
      " 件货品</strong>将从在库数量中扣减。",
    "确认完成",
    () => {
      if (box.status !== "processing") return;
      box.status = "completed";
      showToast("已完成送仓，在库数量已更新");
    },
  );
}

function returnBox(id) {
  const box = state.boxes.find((item) => item.id === id);
  if (box.status === "completed" && !canReview()) return;
  if (box.status !== "completed" && !canEdit() && !canReview()) return;
  const completed = box.status === "completed";
  confirmation(
    "将 " + id + " 转回发货计划",
    completed
      ? "此箱已完成送仓。转回后会恢复 <strong>" +
          boxQuantity(box) +
          " 件已装箱库存</strong>。<br>请确认货物确实仍在家庭仓，准备重新安排发货。"
      : "该箱将回到发货计划，继续保持已装箱状态，等待重新安排送仓。",
    "确认转回计划",
    () => {
      const batch = state.batches.find((item) => item.id === box.batch);
      if (!batch || !["processing", "completed"].includes(box.status)) return;
      batch.returned.push(box.id);
      box.status = "plan";
      box.batch = null;
      showToast("已转回计划，可重新安排送仓");
    },
  );
}

function editBox(id) {
  if (!canEdit()) return;
  const box = state.boxes.find((item) => item.id === id);
  openDialog(
    "编辑 " + id,
    '<form id="edit-box-form"><label class="form-field">尺寸（cm）<input name="size" maxlength="40" value="' +
      escapeHtml(box.size) +
      '" required></label><label class="form-field">重量（kg）<input name="weight" type="number" min="0.1" max="1000" step="0.1" value="' +
      box.weight +
      '" required></label><div class="dialog-actions"><button type="button" class="button" data-close>取消</button><button class="button primary">保存</button></div></form>',
  );
  dialog.querySelector("#edit-box-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    box.size = data.get("size").trim();
    box.weight = Number(data.get("weight"));
    if (!box.customLabel) labelImages.delete(box.id);
    dialog.close();
    render();
    showToast("装箱信息已更新");
  });
}

function newBox() {
  if (!canEdit()) return;
  const codes = Object.entries(state.available[state.warehouse]).filter(
    ([, quantity]) => quantity > 0,
  );
  if (!codes.length) {
    showToast("当前仓库没有可用库存");
    return;
  }
  openDialog(
    "新建装箱计划",
    '<form id="new-box-form"><label class="form-field">产品<select name="code">' +
      codes
        .map(
          ([code, quantity]) =>
            '<option value="' +
            code +
            '">' +
            code +
            " · 可用 " +
            quantity +
            " 件</option>",
        )
        .join("") +
      '</select></label><div class="form-grid"><label class="form-field">装箱数量<input name="quantity" type="number" value="1" min="1" step="1" required></label><label class="form-field">重量（kg）<input name="weight" type="number" value="1" min="0.1" max="1000" step="0.1" required></label></div><label class="form-field">尺寸（cm）<input name="size" value="45 × 40 × 31" maxlength="40" required></label><p class="dialog-copy">保存后，货品转为已装箱并加入发货计划。</p><p id="form-error" role="alert" style="color:var(--danger)"></p><div class="dialog-actions"><button class="button" type="button" data-close>取消</button><button class="button primary">保存计划</button></div></form>',
  );
  dialog.querySelector("#new-box-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const code = data.get("code");
    const quantity = Number(data.get("quantity"));
    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > state.available[state.warehouse][code]
    ) {
      dialog.querySelector("#form-error").textContent =
        "装箱数量超过可用库存，请调整。";
      return;
    }
    const id = "BX-" + String(state.boxes.length + 1).padStart(3, "0");
    state.available[state.warehouse][code] -= quantity;
    state.boxes.push({
      id,
      warehouse: state.warehouse,
      items: { [code]: quantity },
      size: data.get("size").trim(),
      weight: Number(data.get("weight")),
      status: "plan",
      batch: null,
    });
    state.tab = "plan";
    dialog.close();
    render();
    showToast("计划已保存，库存已装箱");
  });
}

function editNote(id) {
  const row = inventoryRows().find((item) => item.id === id);
  openDialog(
    "编辑库存备注 · " + row.code,
    '<form id="note-form"><label class="form-field">备注<textarea name="notes" maxlength="300">' +
      escapeHtml(row.notes) +
      '</textarea></label><div class="dialog-actions"><button class="button" type="button" data-close>取消</button><button class="button primary">保存备注</button></div></form>',
  );
  dialog.querySelector("#note-form").addEventListener("submit", (event) => {
    event.preventDefault();
    state.notes[state.warehouse + ":" + id] = new FormData(event.target).get(
      "notes",
    );
    dialog.close();
    render();
    showToast("备注已保存");
  });
}

function columnDialog() {
  const columns = ["可用", "已装箱", "已结算", "多次退货", "备注", "入库日期"];
  openDialog(
    "显示列",
    columns
      .map(
        (name, index) =>
          '<label class="check-field"><input type="checkbox" data-column-toggle="' +
          (index + 2) +
          '"' +
          (!state.hidden.has(index + 2) ? " checked" : "") +
          ">" +
          name +
          "</label>",
      )
      .join("") +
      '<div class="dialog-actions"><button class="button primary" data-close>完成</button></div>',
  );
  dialog.querySelectorAll("[data-column-toggle]").forEach((input) =>
    input.addEventListener("change", () => {
      const index = Number(input.dataset.columnToggle);
      if (input.checked) state.hidden.delete(index);
      else state.hidden.add(index);
      updateInventoryFilters();
    }),
  );
}

function bindPage() {
  main.querySelectorAll("[data-pick]").forEach((button) =>
    button.addEventListener("click", () => {
      state.warehouse = button.dataset.pick;
      state.search = "";
      state.filter = "all";
      render();
    }),
  );
  main.querySelectorAll("[data-select-box]").forEach((input) => {
    const card = input.closest(".parcel");
    card.addEventListener("click", (event) => {
      if (!event.target.closest("button,input")) input.click();
    });
  });
  main.querySelector("#warehouse")?.addEventListener("change", (event) => {
    state.warehouse = event.target.value;
    state.acting = false;
    state.selected.clear();
    state.search = "";
    state.filter = "all";
    render();
  });
  document.querySelector("#exit-acting")?.addEventListener("click", exitActing);
  main.querySelector("#start-acting")?.addEventListener("click", startActing);
  main.querySelector("#review-as-self")?.addEventListener("click", exitActing);
  main.querySelector("#new-box")?.addEventListener("click", newBox);
  main.querySelector("#assign")?.addEventListener("click", assignBatch);
  main.querySelector("#columns")?.addEventListener("click", columnDialog);
  main.querySelector("#select-all")?.addEventListener("click", () => {
    const planned = state.boxes.filter(
      (box) => box.warehouse === state.warehouse && box.status === "plan",
    );
    const allSelected = planned.every((box) => state.selected.has(box.id));
    state.selected = new Set(allSelected ? [] : planned.map((box) => box.id));
    render();
  });
  main.querySelectorAll("[data-select-box]").forEach((input) =>
    input.addEventListener("change", () => {
      if (input.checked) state.selected.add(input.dataset.selectBox);
      else state.selected.delete(input.dataset.selectBox);
      render();
    }),
  );
  main.querySelectorAll("[data-tab]").forEach((button) =>
    button.addEventListener("click", () => {
      state.tab = button.dataset.tab;
      state.selected.clear();
      render();
    }),
  );
  main.querySelectorAll("[data-batch]").forEach((button) =>
    button.addEventListener("click", () => {
      state.batch = button.dataset.batch;
      render();
    }),
  );
  main.querySelectorAll("[data-filter]").forEach((button) =>
    button.addEventListener("click", () => {
      state.filter = button.dataset.filter;
      main
        .querySelectorAll("[data-filter]")
        .forEach((item) =>
          item.classList.toggle(
            "selected",
            item.dataset.filter === state.filter,
          ),
        );
      updateInventoryFilters();
    }),
  );
  main.querySelector("#search")?.addEventListener("input", (event) => {
    state.search = event.target.value;
    updateInventoryFilters();
  });
  for (const [attribute, handler] of [
    ["label", openLabel],
    ["release", releaseBox],
    ["return", returnBox],
    ["complete", completeBox],
    ["edit-box", editBox],
    ["edit-note", editNote],
  ]) {
    main
      .querySelectorAll("[data-" + attribute + "]")
      .forEach((button) =>
        button.addEventListener("click", () =>
          handler(button.getAttribute("data-" + attribute)),
        ),
      );
  }
  document.querySelectorAll("[data-info]").forEach((button) =>
    button.addEventListener("click", () => {
      openDialog(
        button.dataset.info + " · 超管",
        '<p class="dialog-copy">这里展示超级管理员专属入口的标记样式。本轮可交互的样板为「库存」和「工单」。</p><div class="dialog-actions"><button class="button primary" data-close>知道了</button></div>',
      );
    }),
  );
  if (page() === "inventory" && currentWarehouse()) updateInventoryFilters();
}

document.querySelector("#role").addEventListener("change", (event) => {
  state.role = event.target.value;
  document.querySelector("#account").open = false;
  state.acting = false;
  state.selected.clear();
  if (state.role === "partner" && state.warehouse === "lily")
    state.warehouse = "";
  render();
});
document.querySelector("#theme").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector("#theme").innerHTML = ic(dark ? "sun" : "moon", 19);
  document
    .querySelector("#theme")
    .setAttribute("aria-label", dark ? "切换浅色主题" : "切换深色主题");
});
document.querySelector("#reset").addEventListener("click", () => {
  confirmation(
    "重置示例数据",
    "清除本次预览中的编辑和上传图片，恢复最初的示例数据。",
    "重置",
    () => {
      seed();
      state.tab = "plan";
      state.batch = "A";
      state.search = "";
      state.filter = "all";
      state.hidden.clear();
      state.acting = false;
      showToast("示例数据已重置");
    },
  );
});
window.addEventListener("hashchange", () => {
  state.selected.clear();
  if (page() === "orders" && !state.warehouse) state.warehouse = "mike";
  render();
  window.scrollTo(0, 0);
});
document
  .querySelectorAll("[data-icon]")
  .forEach((icon) => (icon.outerHTML = ic(icon.dataset.icon, 19)));
const account = document.querySelector("#account");
document.addEventListener("click", (event) => {
  if (!account.contains(event.target)) account.open = false;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") account.open = false;
});
seed();
if (page() === "orders") state.warehouse = "mike";
render();
