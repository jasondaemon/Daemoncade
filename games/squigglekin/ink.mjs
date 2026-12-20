export const W = 1000,
  H = 720;
export const palette = [
  "#242133",
  "#ef4747",
  "#ff9235",
  "#fdcf30",
  "#1aaf80",
  "#2866e8",
  "#9240d7",
  "#ffffff",
];
export const sizes = [6, 16, 34];
const max = 5000;
export class Paper {
  constructor() {
    this.lines = [];
    this.count = 0;
  }
  apply(data) {
    if (!Array.isArray(data) || !data.every(Number.isInteger)) return false;
    const [style, ...points] = data;
    if ((style === -2 || style === -3) && !points.length) {
      if (style === -2) this.count -= this.lines.pop()?.length || 0;
      else {
        this.lines = [];
        this.count = 0;
      }
      return true;
    }
    if (
      !points.length ||
      points.length > 120 ||
      points.some((p) => p < 0 || p >= W * H) ||
      style < -1 ||
      style >= palette.length * sizes.length ||
      (!this.lines.length && style === -1) ||
      this.count + points.length + Number(style !== -1) > max
    )
      return false;
    if (style !== -1) {
      this.lines.push([style]);
      this.count++;
    }
    this.lines.at(-1).push(...points);
    this.count += points.length;
    return true;
  }
  draw(ctx) {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, W, H);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const line of this.lines) {
      const tool = line[0],
        color = palette[tool % palette.length],
        width = sizes[Math.floor(tool / palette.length)];
      ctx.strokeStyle = ctx.fillStyle = color;
      ctx.lineWidth = width;
      let x = line[1] % W,
        y = Math.floor(line[1] / W);
      ctx.beginPath();
      ctx.arc(x, y, width / 2, 0, 2 * Math.PI);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let i = 2; i < line.length; i++) {
        const nx = line[i] % W,
          ny = Math.floor(line[i] / W);
        ctx.quadraticCurveTo(x, y, (nx + x) / 2, (ny + y) / 2);
        x = nx;
        y = ny;
      }
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
}
// High bit marks a new stroke. Coordinates are bounded integer pixels.
// A full canvas fits the existing relay frame and can be replayed after a drop.
export function encodePaper(paper, round, index) {
  const data = new Uint8Array(8 + paper.count * 4),
    v = new DataView(data.buffer);
  v.setUint32(0, round);
  v.setUint32(4, index);
  let i = 8;
  for (const line of paper.lines)
    line.forEach((n, j) => {
      v.setUint32(i, j ? n : n + 0x80000000);
      i += 4;
    });
  return data;
}
export function decodePaper(data, round, index) {
  if (data.length < 8 || data.length > 8 + max * 4 || data.length % 4) return null;
  const v = new DataView(data.buffer, data.byteOffset);
  if (v.getUint32(0) !== round || v.getUint32(4) !== index) return null;
  const p = new Paper();
  for (let i = 8; i < data.length; i += 4) {
    const n = v.getUint32(i);
    if (n >= 0x80000000) {
      if (n - 0x80000000 >= palette.length * sizes.length || p.lines.at(-1)?.length === 1) return null;
      p.lines.push([n - 0x80000000]);
    } else {
      if (!p.lines.length || n >= W * H) return null;
      p.lines.at(-1).push(n);
    }
    p.count++;
  }
  return p.lines.at(-1)?.length === 1 ? null : p;
}
