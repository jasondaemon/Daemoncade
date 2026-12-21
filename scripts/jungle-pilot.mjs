import { width } from "../games/jungle-jumper/kingdom.js";
export function steer(s) {
  const i = Math.floor(s.x / width),
    c = s.trail.pattern[i],
    x = s.x - i * width;
  const jumps = {
    p: [8, 18, 28],
    a: [9, 17, 25],
    h: [9.5, 18, 25.5],
    v: [9],
    q: [9],
    d: [9],
    f: [7, 15],
    w: [7, 15, 25],
    t: [15.4, 23],
    m: [23],
    c: [9, 17, 25],
    k: [9, 16, 23],
    r: [13, 25],
    o: [12, 25],
    g: [9, 23],
    i: [9, 23],
    b: [19],
  };
  const press = s.standing && jumps[c]?.some((n) => x >= n && x < n + 0.3);
  const jump = s.swing ? s.x < s.anchor + 3.15 : !!(press || (!s.standing && c !== "u"));
  return { dir: 1, press, jump, action: true };
}
