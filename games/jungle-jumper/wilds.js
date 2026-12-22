import { restore, advanceShot, moveWildlife, update, protectedHit, collect } from "./encounters.js?v=12";
import { interaction, prepare, collision, reset, climb, startSlide, drift } from "./crossings.js?v=12";
// World units are metres. Rendering, controls and audio never advance the course.
import { trails, floorAt } from "./trails.js?v=12";
export { camps } from "./trails.js?v=12";
export const STEP = 1 / 120;
export const vineTip = (t, VINE = 36) => ({
  x: VINE + 5.7 * Math.sin(1.08 * Math.sin(t * 1.72)),
  y: 6.3 - 5.7 * Math.cos(1.08 * Math.sin(t * 1.72)),
});
export const snakeX = (x, t) => x + 0.64 * Math.sin(2 * t + x);
export function run(mode = "expedition", save = {}, level = 0, trail = trails[level]) {
  const { camps, items } = trail;
  const camp = (mode === "expedition" || mode === "adventure") && camps.includes(save.camp) ? save.camp : 2;
  const found = new Set(
    items.flatMap((_, i) => (Array.isArray(save.found) && save.found.includes(i) ? [i] : [])),
  );
  const state = {
    mode,
    open: new Set(trail.bridge.filter(([a]) => camp > a).map(([a]) => a)),
    stolen: new Set(),
    level,
    trail,
    cracks: new Map(),
    camp,
    found,
    x: camp,
    y: floorAt(trail, camp),
    t: 0,
    elapsed: 0,
    vx: 0,
    vy: 0,
    face: 1,
    standing: true,
    gliding: false,
    grace: 0.1,
    buffer: 0,
    swing: false,
    wait: 0,
    lives: 3,
    falls: 0,
    status: "play",
    awake: camp > trail.bloom,
    escape: false,
    wall: 0,
    events: [],
  };
  restore(state, save);
  return state;
}
export const countRelics = (s) => s.trail.items.filter((a, i) => a.relic && s.found.has(i)).length;
export const score = (s) =>
  s.found.size * 10 +
  (s.trail.kingdom ? s.trail.items.reduce((v, a, i) => v + (a.cache && s.found.has(i) ? 490 : 0), 0) : 0) +
  countRelics(s) * 240 +
  (s.status === "won" ? 500 + (s.mode === "arcade" ? Math.ceil(110 - s.elapsed) * 5 : 0) : 0);
export const snapshot = (s) => ({ camp: s.camp, found: [...s.found] });
function fall(s) {
  reset(s);
  s.falls++;
  s.events.push("fall");
  if (["arcade", "daily"].includes(s.mode) && --s.lives === 0) {
    s.status = "lost";
    return;
  }
  s.launch = 0;
  s.lock = 0;
  s.wait = 0.58;
  s.cracks.clear();
  s.gliding = false;
  s.bouncing = false;
  s.swing = false;
  s.vx = s.vy = 0;
}
// Both the prompt and the input handler consult the same interaction range.
export function actionFor(s) {
  if (s.trail.kingdom) return s.wait ? null : interaction(s);
  if (!s.wait && !s.awake && s.x >= s.trail.bloom - 8 && s.x < s.trail.bloom + 5) return "bridge";
  return null;
}
export function tick(s, keys) {
  if (s.status !== "play") return;
  const { ground, bridge, camps, items, snakes, finish, shrine, kingdom } = s.trail;
  const vine = s.anchor ?? s.trail.vine;
  const dt = STEP;
  s.elapsed += dt;
  if ((s.limit && s.elapsed >= s.limit) || (s.mode === "arcade" && s.elapsed >= 110)) {
    s.status = "lost";
    return;
  }
  if (s.wait > 0) {
    s.wait = Math.max(0, s.wait - dt);
    if (s.wait === 0)
      Object.assign(s, {
        x: s.camp,
        y: floorAt(s.trail, s.camp),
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
  if (keys.dir && !s.slide && !s.swing && !s.kick && !s.boost) s.face = keys.dir;
  advanceShot(s, keys.shoot);
  s.slide = Math.max(0, (s.slide || 0) - dt);
  if (s.slide && ((s.x - s.slideEnd) * s.face >= 0 || !s.standing)) s.slide = 0;
  if (kingdom) {
    for (const k of ["dive", "boost", "kick", "landing"]) s[k] = Math.max(0, (s[k] || 0) - dt);
    moveWildlife(s, dt);
    if (climb(s, keys, dt)) return;
    if (!s.swing) prepare(s, keys);
    update(s, keys);
  }
  if (keys.slide) startSlide(s);
  if (keys.press && s.slide && !s.trail.props?.some((p) => p.kind === "bar" && Math.abs(s.x - p.x) < 1.25))
    s.slide = 0;
  s.swingTime = s.swing ? s.swingTime + dt : -Math.PI / 3.44;
  s.lock = Math.max(0, (s.lock || 0) - dt);
  if (s.swing) {
    const p = vineTip(s.swingTime, vine);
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
      if (kingdom) {
        const momentum = Math.max(0, Math.cos(s.swingTime * 1.72));
        s.boost = 0.6;
        s.vx = s.face * (6 + momentum * 3.4);
        s.vy += momentum;
      }
      s.grace = 0;
      s.buffer = 0;
      s.events.push("jump");
    }
    return;
  }
  s.buffer = keys.press ? 0.18 : Math.max(0, s.buffer - dt);
  s.grace = s.standing ? 0.115 : Math.max(0, s.grace - dt);
  if (s.buffer && s.grace && !s.swim && !s.slide && !s.kick) {
    s.buffer = s.grace = 0;
    s.vy = 11;
    s.standing = false;
    s.events.push("jump");
  }
  const dir = keys.dir || (s.launch > 0 ? s.face : 0);
  s.launch = Math.max(0, (s.launch || 0) - dt);
  if (dir && !s.slide) s.face = dir;
  const amount = (s.standing ? 50 : 30) * dt;
  // A tap carries the explorer through the opening even if the thumb lifts.
  if (s.slide) s.vx = s.face * (s.cart ? 8.5 : Math.max(6.4, Math.abs(s.vx) - dt * 1.4));
  else if (!s.kick && !(s.boost && dir === s.face))
    s.vx += Math.max(-amount, Math.min(amount, (s.cart ? 8.5 : 5.8) * dir - s.vx));
  if (!s.bouncing && !s.swim && !s.kick && !keys.jump && !s.launch && s.vy > 4.9) s.vy -= 28 * dt;
  const old = s.y;
  s.vy -= 24 * dt;
  s.gliding =
    (!kingdom || s.trail.skills >= 12) &&
    keys.jump &&
    s.vy < 0 &&
    ground.some(
      ([, b, y, kind]) =>
        (kind === "wind" || kind === "windShelf") && s.x > b - 2 && s.x < b + 7 && s.y > y - 0.3,
    );
  if (s.gliding) s.vy = Math.max(s.vy, -2.3);
  const gone = (a) => s.t - (s.cracks.get(a) ?? Infinity) >= (s.trail.crumble ?? 1.12);
  s.y += s.vy * dt;
  const before = s.x;
  if (s.raft) {
    const [a, , , kind] = s.raft;
    s.x += drift(kind, a, s.t) - drift(kind, a, s.t - dt);
  }
  s.raft = null;
  s.x = Math.max(0, s.x + s.vx * dt);
  s.standing = false;
  // Solid cliff sides stop walk-throughs. Pull up small misses at the lip.
  for (const [a, b, y, k] of ground) {
    if (k === "shelf" || k === "windShelf" || k === "croc" || k === "ferry") continue;
    if (gone(a) || y <= old + 0.01 || old < y - (!s.level && (a === 53 || a === 64) ? 2.55 : 7)) continue;
    if ((before < a && s.x >= a) || (before > b && s.x <= b)) {
      if (old >= y - (s.trail.skills >= 1 ? 1.32 : 0.61) && s.vy <= 0) {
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
  const land = (tile) => {
    let [a, b, y, kind] = tile;
    if (kind === "croc" || kind === "ferry") {
      const dx = drift(kind, a, s.t);
      a += dx;
      b += dx;
    }
    if (gone(a)) return;
    if (s.x < a - 0.12 || s.x > b + 0.12 || s.vy > 0 || old < y - 0.01 || s.y > y) return;
    if (kind === "croc" || kind === "ferry") s.raft = tile;
    if (s.vy < -6) s.landing = 0.14;
    s.standing = true;
    s.y = y;
    s.vy = 0;
    s.bouncing = false;
    if (kind === "crack" && !s.cracks.has(a)) {
      s.cracks.set(a, s.t);
      s.events.push("crack");
    }
    if (kind === "spring" && s.x >= b - 1.55) {
      s.vy = 15.9;
      s.grace = 0;
      s.standing = false;
      s.bouncing = true;
      s.events.push("spring");
    }
  };
  ground.forEach(land);
  if (kingdom)
    bridge.forEach((b) => {
      if (s.open.has(b[0])) land(b);
    });
  else if (s.awake) bridge.forEach(land);
  // Snap a near miss to the lip when approaching it from above.
  if (!s.standing && s.vy < 0 && dir) {
    for (const [a, b, y, kind] of ground) {
      if (kind === "ferry" || gone(a)) continue;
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
  for (const vine of s.trail.ropes ?? [s.trail.vine])
    if (
      (!s.lock || (kingdom && vine !== s.anchor)) &&
      keys.jump &&
      s.x > vine - 6.55 &&
      s.x < vine + 6 &&
      s.y > -0.9
    ) {
      const p = vineTip(s.swingTime, vine);
      if (Math.abs(s.x - p.x) < 1.6 && s.y + 2.14 >= p.y) {
        s.anchor = vine;
        s.swing = true;
        s.standing = false;
        s.vx = 0;
        s.events.push("grab");
        return;
      }
    }
  if (!kingdom && keys.action && actionFor(s) === "bridge") {
    s.awake = true;
    s.bloomAt = s.t;
    s.events.push("bloom");
  }
  if (!s.escape && s.x >= shrine) {
    s.escape = true;
    s.wall = shrine - 8;
    s.events.push("escape");
  }
  if (s.escape) s.wall += Math.max(s.trail.pursuitSpeed ?? 4.15, Math.min(6.6, s.x - s.wall - 1.55)) * dt;
  if (
    s.y < (s.swim ? -4 : !kingdom && !s.level && s.x >= 48 && s.x < 78 ? -7.1 : -2.3) ||
    (s.escape && s.x < s.wall) ||
    (((kingdom && collision(s)) ||
      snakes.some(
        (x) =>
          !s.out.has(x) &&
          Math.abs(s.x - snakeX(x, s.t)) < 0.57 &&
          s.y >= floorAt(s.trail, x) - 0.1 &&
          s.y < floorAt(s.trail, x) + 0.52,
      )) &&
      (!kingdom || !protectedHit(s)))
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
      collect(s, items[i]);
      s.events.push(items[i].cache ? "cache" : relic || "seed");
    }
  });
  if (s.x >= finish && s.standing) s.status = "won";
}
