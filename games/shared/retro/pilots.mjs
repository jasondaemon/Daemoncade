import { clamp, approach, burst, colors, white, rect, sprite, circle } from "./art.mjs";
export function pilots(o, h) {
  return Array.from({ length: ["local", "online"].includes(o.mode) ? 2 : 1 }, (_, i) => ({
    x: ["local", "online"].includes(o.mode) ? 110 + 140 * i : 180,
    y: h - 40,
    id: i,
    inv: 0,
    cool: 0,
    gun: 1,
    missiles: 5,
    bombs: 2,
    reload: 0,
  }));
}
export function fly(p, u, top, bottom) {
  p.x = clamp(u.x < 0 ? p.x + u.dx * 4 : approach(p.x, u.x, 5), 12, 348);
  p.y = clamp(u.y < 0 ? p.y + u.dy * 4 : approach(p.y, u.y, 5), top, bottom);
  if (p.inv > 0) p.inv--;
  if (p.reload > 0) p.reload--;
}
export function hurt(s, p) {
  if (p.inv || s.done) return;
  p.inv = 115;
  p.gun = 1;
  burst(s, p.x, p.y, 3);
  if (--s.lives <= 0) s.done = true;
}
export function scoreHit(s, p, e, points) {
  s.score[p.id] += points;
  burst(s, e.x, e.y, p.id);
}
export function drawPilot(c, p, shape, t, jet = false) {
  const col = colors[p.id];
  if (p.inv) circle(c, p.x, p.y, 17, col + "55");
  if (jet) rect(c, p.x - 2, p.y + 8, 4, 4 + (t % 7), "#ff984c");
  if (p.id) for (const side of [-1, 1]) rect(c, p.x + side * 13 - 1, p.y - 4, 2, 9, white);
  sprite(c, shape, p.x, p.y, [col, white, "#3a3560"]);
}
