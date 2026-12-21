import { width } from "../games/jungle-jumper/kingdom.js";
export function steer(s) {
  const i = Math.floor(s.x / width),
    c = s.trail.pattern[i],
    x = s.x - i * width;
  if (s.climbing) return { dir: 0 };
  if (
    s.standing &&
    s.trail.props.some((p) => p.kind === "ladder" && p.base === s.y && Math.abs(p.x - s.x) < 1)
  )
    return { up: true };
  const switchback = c === "j" || c === "y" || c === "e";
  if (switchback && x < 13 && s.y >= 3.49 && s.y < 7 && (s.standing || s.vx < 0)) {
    const press = s.standing && x <= 8.9 && x > 8.4;
    return { dir: -1, press, jump: press || !s.standing, action: true };
  }
  if ((c === "z" || c === "e") && s.standing && s.y > 4 && x >= 11 && x < 24) {
    const phase = (s.t * 1.65 + i * width + 16) % (2 * Math.PI);
    const go = s.raft ? -Math.cos(phase) > 0.82 : phase > 5.7 && phase < 6;
    return { dir: go ? 1 : 0, press: go, jump: go };
  }
  const jumps = {
    n: [11, 19, 27],
    j: [12, 20, 27],
    y: [12, 20, 27],
    z: [27],
    e: [27],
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
