// World units are metres. Rendering, controls and audio never advance the course.
export const STEP = 1 / 120,
  FINISH = 164,
  SHRINE = 125,
  VINE = 36;
export const camps = [2, 26, 44, 80, 104, 124];
export const ground = [
  [-14, 9, 0],
  [11, 19.5, 0],
  [21.5, 26, 1],
  [26, 31, 0],
  [41, 50, 0],
  [53, 62, 0],
  [64, 71, 1],
  [76, 86, 0],
  // The lower route passes under the same stretch of trail.
  [49, 56, -5],
  [58, 65, -5],
  [66, 71, -4],
  [71, 73.8, -2.4],
  [73.8, 76, -1],
  [94, 101, 0],
  [101, 109, 1],
  [111, 121, 1],
  [121, 130, 0],
  [132, 138, 0.3],
  [141, 147, 0.7],
  [149, 155, 0],
  [158, 179, 0],
];
export const bridge = [
  [86, 89, 0],
  [89, 92, 0],
  [92, 94, 0],
];
export const snakes = [15.7, 57.6, 96, 115];
export const items = [];
function trail(y, xs) {
  for (const x of xs) items.push({ x, y: y + 0.8 });
}
trail(0, [5, 6, 7, 12, 13]);
trail(1, [22, 23, 24]);
trail(0, [28, 29, 43, 44, 47, 48, 54, 58, 59, 78, 79, 83, 88, 90, 92, 99]);
trail(-5, [51, 52, 53, 59, 60, 61]);
trail(-4, [67, 68]);
trail(1, [67, 68, 69]);
trail(1, [103, 104, 107, 112, 115]);
trail(0, [119, 120, 123, 128, 129, 150, 152, 154, 160, 161]);
trail(0.3, [134, 135]);
trail(0.7, [143, 144]);
items.push(
  { x: 23, y: 3, relic: "Sun" },
  { x: 62, y: -3.7, relic: "Tide" },
  { x: 109.9, y: 3.1, relic: "Sky" },
);
export const vineTip = (t) => ({
  x: VINE + 5.7 * Math.sin(1.08 * Math.sin(t * 1.72)),
  y: 6.3 - 5.7 * Math.cos(1.08 * Math.sin(t * 1.72)),
});
export const snakeX = (x, t) => x + 0.64 * Math.sin(2 * t + x);
export function run(mode = "expedition", save = {}) {
  const camp = mode === "expedition" && camps.includes(save.camp) ? save.camp : 2;
  const found = new Set(
    items.flatMap((_, i) => (Array.isArray(save.found) && save.found.includes(i) ? [i] : [])),
  );
  return {
    mode,
    camp,
    found,
    x: camp,
    y: camp === 104 ? 1 : 0,
    t: 0,
    elapsed: 0,
    vx: 0,
    vy: 0,
    face: 1,
    standing: true,
    grace: 0.1,
    buffer: 0,
    swing: false,
    wait: 0,
    lives: 3,
    falls: 0,
    status: "play",
    awake: camp >= 104,
    escape: false,
    wall: 0,
    events: [],
  };
}
export const countRelics = (s) => items.filter((a, i) => a.relic && s.found.has(i)).length;
export const score = (s) =>
  s.found.size * 10 +
  countRelics(s) * 240 +
  (s.status === "won" ? 500 + (s.mode === "arcade" ? Math.ceil(110 - s.elapsed) * 5 : 0) : 0);
export const snapshot = (s) => ({ camp: s.camp, found: [...s.found] });
function fall(s) {
  s.falls++;
  s.events.push("fall");
  if (s.mode === "arcade" && --s.lives === 0) {
    s.status = "lost";
    return;
  }
  s.launch = 0;
  s.lock = 0;
  s.wait = 0.58;
  s.swing = false;
  s.vx = s.vy = 0;
}
export function tick(s, keys) {
  if (s.status !== "play") return;
  const dt = STEP;
  s.elapsed += dt;
  if (s.mode === "arcade" && s.elapsed >= 110) {
    s.status = "lost";
    return;
  }
  if (s.wait > 0) {
    s.wait = Math.max(0, s.wait - dt);
    if (s.wait === 0)
      Object.assign(s, {
        x: s.camp,
        y: s.camp === 104 ? 1 : 0,
        standing: true,
        face: 1,
        grace: 0.1,
        buffer: 0,
        escape: false,
        wall: 0,
      });
    return;
  }
  s.t += dt;
  s.swingTime = s.swing ? s.swingTime + dt : -Math.PI / 3.44;
  s.lock = Math.max(0, (s.lock || 0) - dt);
  if (s.swing) {
    const p = vineTip(s.swingTime);
    s.x = p.x;
    s.y = p.y - 1.48;
    if (!keys.jump) {
      s.lock = 0.65;
      s.releaseTime = s.swingTime;
      s.launch = 0.54;
      s.swing = false;
      s.vy = 10.1;
      s.face = keys.dir < 0 ? -1 : 1;
      s.vx = s.face * 6;
      s.grace = 0;
      s.buffer = 0;
      s.events.push("jump");
    }
    return;
  }
  s.buffer = keys.press ? 0.18 : Math.max(0, s.buffer - dt);
  s.grace = s.standing ? 0.115 : Math.max(0, s.grace - dt);
  if (s.buffer && s.grace) {
    s.buffer = s.grace = 0;
    s.vy = 11;
    s.standing = false;
    s.events.push("jump");
  }
  const dir = keys.dir || (s.launch > 0 ? s.face : 0);
  s.launch = Math.max(0, (s.launch || 0) - dt);
  if (dir) s.face = dir;
  const amount = (s.standing ? 50 : 30) * dt;
  s.vx += Math.max(-amount, Math.min(amount, 5.8 * dir - s.vx));
  if (!keys.jump && !s.launch && s.vy > 4.9) s.vy -= 28 * dt;
  const old = s.y;
  s.vy -= 24 * dt;
  s.y += s.vy * dt;
  const before = s.x;
  s.x = Math.max(0, s.x + s.vx * dt);
  s.standing = false;
  // Solid cliff sides stop walk-throughs. Pull up small misses at the lip.
  for (const [a, b, y] of ground) {
    if (y <= old + 0.01 || old < y - (a === 53 || a === 64 ? 2.55 : 7)) continue;
    if ((before < a && s.x >= a) || (before > b && s.x <= b)) {
      if (old >= y - 0.61 && s.vy <= 0) {
        s.y = y;
        s.vy = 0;
        s.standing = true;
      } else if (old >= y - 1.9 && s.vy > 0) {
        s.x = before;
        s.vx = 0;
      } else if (s.vy <= 0) {
        s.x = before;
        s.vx = 0;
      }
    }
  }
  const land = ([a, b, y]) => {
    if (s.x < a - 0.12 || s.x > b + 0.12 || s.vy > 0 || old < y - 0.01 || s.y > y) return;
    s.standing = true;
    s.y = y;
    s.vy = 0;
  };
  ground.forEach(land);
  if (s.awake) bridge.forEach(land);
  // Snap a near miss to the lip when approaching it from above.
  if (!s.standing && s.vy < 0 && dir) {
    for (const [a, b, y] of ground) {
      const edge = dir > 0 ? a : b,
        gap = (edge - s.x) * dir;
      if (gap > 0.12 && gap < 0.51 && old >= y - 0.08 && s.y <= y) {
        s.x = edge;
        s.y = y;
        s.vy = 0;
        s.standing = true;
        break;
      }
    }
  }
  // Catch anywhere on the swinging rope, with a forgiving reach near the bank.
  if (!s.lock && keys.jump && s.x > 29.45 && s.x < 42 && s.y > -0.9) {
    const p = vineTip(s.swingTime);
    if (Math.abs(s.x - p.x) < 1.6 && s.y + 2.14 >= p.y) {
      s.swing = true;
      s.standing = false;
      s.vx = 0;
      s.events.push("grab");
      return;
    }
  }
  if (!s.awake && s.x >= 78 && s.x < 91 && keys.power) {
    s.awake = true;
    s.bloomAt = s.t;
    s.events.push("bloom");
  }
  if (!s.escape && s.x >= SHRINE) {
    s.escape = true;
    s.wall = 117;
    s.events.push("escape");
  }
  if (s.escape) s.wall += Math.max(4.15, Math.min(6.6, s.x - s.wall - 1.55)) * dt;
  if (
    s.y < (s.x >= 48 && s.x < 78 ? -7.1 : -2.3) ||
    (s.escape && s.x < s.wall) ||
    snakes.some(
      (x) =>
        Math.abs(s.x - snakeX(x, s.t)) < 0.57 &&
        s.y >= (x === 115 ? 1 : 0) - 0.1 &&
        s.y < (x === 115 ? 1 : 0) + 0.52,
    )
  ) {
    fall(s);
    return;
  }
  if (s.standing && s.y >= 0) {
    for (const c of camps)
      if (c > s.camp && s.x >= c) {
        s.camp = c;
        s.events.push("camp");
      }
  }
  items.forEach(({ x, y, relic }, i) => {
    if (!s.found.has(i) && Math.abs(s.x - x) < 0.65 && Math.abs(s.y + 0.7 - y) < 1) {
      s.found.add(i);
      s.events.push(relic || "seed");
    }
  });
  if (s.x >= FINISH && s.standing) s.status = "won";
}
