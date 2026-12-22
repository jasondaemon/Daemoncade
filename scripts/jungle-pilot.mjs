import { width } from "../games/jungle-jumper/kingdom.js";
export function steer(s) {
  const i = Math.floor(s.x / width),
    c = s.trail.pattern[i],
    x = s.x - i * width;
  if (s.climbing) return { up: true };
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
  for (const p of s.trail.props) {
    if (p.kind !== "shutter" || p.x - s.x > 2.6 || p.x - s.x < 1.1) continue;
    const phase = (s.t + p.x * 0.31) % p.period;
    if (phase > p.open - 0.67) return { dir: 0 };
  }
  const jumps = {
    A: [22],
    B: [9, 16, 23, 29],
    C: [16],
    D: [6, 25],
    E: [29],
    F: [28],
    G: [8, 15, 22, 29],
    H: [27],
    I: [8, 15, 22, 29],
    J: s.trail.chapter >= 3 ? [8, 26] : [17],
    K: [7, 16, 25],
    L: [18, 25],
    M: [9, 16, 28],
    N: [8, 20],
    O: [14, 20],
    P: [9, 20, 27],
    Q: [9, 27],
    R: s.trail.chapter >= 3 ? [] : [15],
    S: [8, 15, 22],
    T: [16, 27],
    U: [8, 15, 21],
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
  const jump = s.swing ? s.x < s.anchor + 3.15 : !!(press || (!s.standing && c !== "u" && c !== "E"));
  const slide =
    s.swim ||
    (s.standing &&
      !s.slide &&
      s.y === 0 &&
      s.trail.props.some(
        (p) => (p.kind === "bar" || p.kind === "bird") && p.x >= s.x && p.x - s.x <= 6 && !s.out.has(p.x),
      ));
  const shoot =
    !slide &&
    !s.shot &&
    s.trail.targets.some((p) => {
      const d = (s.enemies.get(p.x)?.x ?? p.x) - s.x;
      return d >= 0 && d < 9.8 && !s.out.has(p.x) && !s.stolen.has(p.x);
    });
  return { dir: 1, press, jump, action: true, slide, shoot };
}
