// Integer pixel art in game coordinates. Sprites are rasterized once per palette.
export const clamp = (n, a, b) => Math.min(b, Math.max(a, n)),
  tau = Math.PI * 2;
export const approach = (x, y, s) => x + clamp(y - x, -s, s);
export const hit = (a, b, r) => Math.hypot(a.x - b.x, a.y - b.y) < r;
export const colors = ["#56f5df", "#ff89b9"],
  yellow = "#ffda75",
  white = "#fff5da";
export function seed(n) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function rect(c, x, y, w, h, col) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
export function circle(c, x, y, r, col) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = col;
  c.fill();
}
export function line(c, x, y, X, Y, col, size = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.strokeStyle = col;
  c.lineWidth = size;
  c.stroke();
}
export function text(c, str, x, y, size = 11, col = white, align = "center") {
  c.font = "bold " + size + "px ui-monospace,Menlo,monospace";
  c.textAlign = align;
  c.fillStyle = col;
  c.fillText(str, x, y);
}
export function gradient(c, w, h, ...colors) {
  const g = c.createLinearGradient(0, 0, 0, h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  rect(c, 0, 0, w, h, g);
}
export function stars(c, w, h, count = 100, offset = 0) {
  const rand = seed(99);
  for (let i = 0; i < count; i++) {
    const x = rand() * w,
      y = (rand() * h + offset * (1 + (i % 3))) % h;
    rect(c, x, y, 1 + (i % 2), 1, i % 4 ? "#a8c2ff88" : "#ffe9c7");
    if (i % 17 === 0) {
      rect(c, x - 1, y, 4, 1, "#fff8");
      rect(c, x, y - 2, 1, 5, "#fff8");
    }
  }
}
export function ridge(c, w, h, y, amp, col, phase = 0) {
  for (let x = 0; x < w; x += 3) {
    const top =
      y + amp * (Math.sin(x * 0.041 + phase) + 0.43 * Math.sin(x * 0.12) + 0.15 * Math.sin(x * 0.29));
    rect(c, x, top, 3, h - top, col);
  }
}
export function sun(c, x, y, r, a, b) {
  for (let i = -r; i < r; i += 2) {
    const l = Math.sqrt(r * r - i * i);
    if (i > 0 && i % 6 === 0) continue;
    rect(c, x - l, y + i, 2 * l, 2, i < 0 ? a : b);
  }
}
const cache = new Map();
export function sprite(c, shape, x, y, palette, size = 2, flip = false) {
  const key = shape + palette.join();
  let img = cache.get(key);
  if (!img) {
    const rows = shape.split("/");
    img = document.createElement("canvas");
    img.width = Math.max(...rows.map((r) => r.length));
    img.height = rows.length;
    const ctx = img.getContext("2d");
    rows.forEach((r, j) =>
      [...r].forEach((v, i) => {
        if (v !== ".") rect(ctx, i, j, 1, 1, palette[Number(v)] || white);
      }),
    );
    cache.set(key, img);
  }
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(flip ? -size : size, size);
  c.drawImage(img, -img.width / 2, -img.height / 2);
  c.restore();
}
export function backdrop(draw) {
  let img;
  return (c) => {
    if (!img) {
      img = document.createElement("canvas");
      img.width = c.canvas.width;
      img.height = c.canvas.height;
      const ctx = img.getContext("2d");
      ctx.scale(2, 2);
      ctx.imageSmoothingEnabled = false;
      draw(ctx);
    }
    c.drawImage(img, 0, 0, img.width / 2, img.height / 2);
  };
}
export function burst(s, x, y, tone = 0) {
  if (s.fx.length >= 10) s.fx.shift();
  s.fx.push({ x, y, tone, at: s.age });
}
const tones = [...colors, yellow, "#ff755a"];
export function sparks(c, s) {
  for (const { x, y, tone, at } of s.fx) {
    const t = s.age - at;
    if (t > 24) continue;
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        d = (1 + (i % 3)) * t * 0.65;
      rect(
        c,
        x + Math.cos(a) * d,
        y + Math.sin(a) * d + t * t * 0.017,
        4 - t / 7,
        4 - t / 7,
        i % 3 ? tones[tone] : white,
      );
    }
  }
}
