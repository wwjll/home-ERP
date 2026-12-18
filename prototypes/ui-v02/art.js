// Draw each parcel from its dimensions. Thin tape, seams and label markings
// are painted in face coordinates, so they follow the perspective of the box.
function drawParcel(canvas, box, variant) {
  const ctx = canvas.getContext("2d");
  const width = 400,
    height = 198;
  canvas.width = width * 3;
  canvas.height = height * 3;
  ctx.scale(3, 3);
  const colors = [
    [
      "#e6e2ff",
      "#bcb2fa",
      "#a094e2",
      "#7465bc",
      "#6254a8",
      "#463686",
      "#9e8aff",
    ],
    [
      "#d4eaff",
      "#91bdf4",
      "#81abe1",
      "#5185c3",
      "#456fa8",
      "#2d477a",
      "#68b5ff",
    ],
    [
      "#d2f3e9",
      "#98d6cb",
      "#75b6ac",
      "#4d918b",
      "#3d786f",
      "#265651",
      "#58d9bf",
    ],
    [
      "#ffe7cb",
      "#eab78c",
      "#d9a678",
      "#b8774d",
      "#a96743",
      "#7a452c",
      "#f2ad75",
    ],
  ][variant % 4];
  const [a, b, c, d, e, f, tint] = colors;
  const sizes = box.size.match(/[0-9.]+/g)?.map(Number);
  const [length, depth, h] =
    sizes?.length === 3 && sizes.every((n) => n > 0 && Number.isFinite(n))
      ? sizes
      : [45, 40, 31];
  const scale = Math.min(
    178 / (length + depth),
    149 / ((length + depth) * 0.46 + h * 1.17),
  );
  const left = length * scale,
    right = depth * scale,
    rise = h * scale * 1.17;
  const x = 200 + (left - right) / 2,
    y = (height + (left + right) * 0.46 - rise) / 2 - 5;
  const glow = ctx.createRadialGradient(200, 116, 5, 200, 116, 173);
  glow.addColorStop(0, tint + "2e");
  glow.addColorStop(1, tint + "00");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(200, y + rise - 31);
  ctx.scale(1, 0.34);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 127);
  shade.addColorStop(0, "#030514a8");
  shade.addColorStop(0.6, "#09091e68");
  shade.addColorStop(1, "#09091e00");
  ctx.fillStyle = shade;
  ctx.fillRect(-140, -140, 280, 280);
  ctx.restore();

  function surface(
    originX,
    originY,
    xx,
    xy,
    yx,
    yy,
    faceWidth,
    faceHeight,
    start,
    end,
    paint,
  ) {
    ctx.save();
    ctx.transform(xx, xy, yx, yy, originX, originY);
    const gradient = ctx.createLinearGradient(
      0,
      0,
      faceWidth * 0.8,
      faceHeight,
    );
    gradient.addColorStop(0, start);
    gradient.addColorStop(1, end);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, faceWidth, faceHeight);
    ctx.beginPath();
    ctx.rect(0, 0, faceWidth, faceHeight);
    ctx.clip();
    paint(faceWidth, faceHeight);
    ctx.strokeStyle = "#ffffff55";
    ctx.lineWidth = 1.4;
    ctx.strokeRect(0, 0, faceWidth, faceHeight);
    ctx.restore();
  }
  function tape(w, height) {
    const mid = w / 2;
    ctx.fillStyle = "#f6f4ff8c";
    ctx.fillRect(mid - 9, 0, 18, height);
    ctx.fillStyle = "#ffffff79";
    ctx.fillRect(mid - 8, 0, 1, height);
    ctx.fillStyle = "#29234349";
    ctx.fillRect(mid, 0, 0.8, height);
  }
  function barcode(px, py, w) {
    ctx.fillStyle = "#f3f2fc";
    ctx.fillRect(px, py, w, 21);
    ctx.fillStyle = "#292741";
    let pos = px + 3;
    for (let i = 1; pos < px + w - 3; i++) {
      const bar = i % 3 === 0 ? 1.6 : 0.7;
      ctx.fillRect(pos, py + 3, bar, 10);
      pos += bar + (i % 4 === 0 ? 1.6 : 0.8);
    }
    ctx.fillRect(px + 3, py + 16, w * 0.65, 1.2);
  }
  surface(
    x - left,
    y - left * 0.46,
    1,
    0.46,
    0,
    1,
    left,
    rise,
    c,
    d,
    (w, h) => {
      tape(w, Math.min(21, h * 0.3));
      ctx.fillStyle = "#241d553e";
      ctx.fillRect(0, h - 3, w, 1);
      ctx.fillStyle = "#29224e81";
      ctx.font = "bold 8px Inter, sans-serif";
      ctx.fillText(box.id, 8, h - 10);
      ctx.fillStyle = "#ffffff30";
      ctx.fillRect(w - 2, 0, 1, h);
      ctx.fillStyle = "#20194d85";
      for (const dx of [0, 6]) {
        const start = w - 18 + dx;
        ctx.fillRect(start, h - 16, 1.6, 8);
        ctx.beginPath();
        ctx.moveTo(start - 2, h - 15);
        ctx.lineTo(start + 0.8, h - 20);
        ctx.lineTo(start + 3.6, h - 15);
        ctx.fill();
      }
      ctx.fillRect(w - 20, h - 7, 12, 1.25);
    },
  );
  surface(x, y, 1, -0.46, 0, 1, right, rise, e, f, (w, h) => {
    ctx.fillStyle = "#1e184730";
    ctx.fillRect(0, h - 3, w, 1);
    barcode(9, 11, Math.min(36, w * 0.55));
    ctx.fillStyle = "#f4f1ff5c";
    ctx.fillRect(10, 36, 17, 1.2);
    ctx.fillRect(10, 39, 10, 1.2);
    ctx.fillStyle = "#ffffff1a";
    ctx.fillRect(0, 0, 1, h);
  });
  surface(
    x - left,
    y - left * 0.46,
    1,
    0.46,
    1,
    -0.46,
    left,
    right,
    a,
    b,
    (w, h) => {
      tape(w, h);
      ctx.fillStyle = "#61549145";
      ctx.fillRect(0, 1, w, 0.65);
      ctx.fillStyle = "#ffffff4f";
      ctx.fillRect(0, h - 1, w, 1);
      ctx.fillStyle = "#34255c35";
      ctx.fillRect(0, h * 0.5, w, 0.45);
      ctx.fillStyle = "#ffffff90";
      ctx.fillRect(w - 24, h - 29, 17, 21);
      ctx.fillStyle = "#2d225459";
      ctx.fillRect(w - 21, h - 15, 11, 3);
      ctx.fillRect(w - 21, h - 19, 8, 1);
      ctx.fillRect(w - 21, h - 23, 10, 1);
    },
  );
}
