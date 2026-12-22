import { offset, shoot, target, subdue } from "./encounters.js?v=11";
export { offset } from "./encounters.js?v=11";
export function nearby(s, kind, range = 6) {
  return s.trail.props.find(
    (p) => p.kind === kind && !s.out.has(p.x) && p.x - s.x <= range && p.x - s.x >= -1.2,
  );
}
export function ladderAt(s, reach = 1.45) {
  return (
    s.trail.kingdom &&
    s.standing &&
    s.trail.props.find(
      (p) => p.kind === "ladder" && Math.abs(s.x - p.x) <= reach && Math.abs(s.y - p.base) < 0.1,
    )
  );
}
export function climb(s, keys, dt) {
  if (!s.climbing) {
    const rung = keys.up && ladderAt(s);
    if (!rung) return false;
    s.climbing = rung;
    s.x = rung.x;
    s.vx = s.vy = s.buffer = s.grace = s.launch = s.slide = 0;
    s.standing = false;
    s.events.push("grab");
  }
  s.y = Math.min(s.climbing.y, s.y + dt * 3.8);
  if (s.y === s.climbing.y) {
    s.face = s.climbing.left ? -1 : 1;
    s.standing = true;
    s.climbing = null;
  }
  return true;
}
function slideTarget(s) {
  if (!s.standing || s.y > 0.1 || s.slide) return;
  return s.trail.props.find((p) => {
    if ((p.kind !== "bar" && p.kind !== "bird") || s.out.has(p.x)) return false;
    const ahead = (p.x - s.x) * s.face;
    return ahead >= 0 && ahead <= 6;
  });
}
export function interaction(s) {
  if (s.climbing) return null;
  const gate = s.trail.props.find(
    (p) => ["flower", "lever"].includes(p.kind) && p.x - s.x <= 6 && p.x - s.x >= -4 && !s.open.has(p.x + 2),
  );
  if (gate) return gate.kind === "flower" ? "bridge" : "lever";
  if (s.swim) return "dive";
  if (slideTarget(s)) return "slide";
  return s.ammo && !s.shot && !s.swing && target(s) ? "throw" : null;
}
export function reset(s) {
  s.slide = s.dive = s.boost = s.kick = s.landing = 0;
  s.swim = s.cart = s.cling = false;
  s.charges?.clear();
  s.enemies?.clear();
  s.climbing = s.raft = s.shot = null;
  s.anchor = null;
}
export function prepare(s, keys) {
  const { props, skills } = s.trail;
  const action = keys.action && interaction(s);
  if (action === "bridge" || action === "lever") {
    const gate = props.find(
      (p) => ["flower", "lever"].includes(p.kind) && Math.abs(s.x - p.x) <= 6 && !s.open.has(p.x + 2),
    );
    s.open.add(gate.x + 2);
    s.events.push("bloom");
  }
  if (action === "throw") shoot(s);
  if (action === "slide") {
    const obstacle = slideTarget(s);
    s.slide = s.trail.slideDuration;
    s.slideEnd = obstacle.x + s.face * 1.4;
    s.vx = s.face * (s.cart ? 8.5 : 7.3);
    s.buffer = 0;
  }
  if (keys.press && s.slide && !s.trail.props.some((p) => p.kind === "bar" && Math.abs(s.x - p.x) < 1.25))
    s.slide = 0;
  if (action === "dive") s.dive = 1.4;
  const pool = props.find((p) => p.kind === "pool" && s.x > p.x && s.x < p.x + 17);
  s.swim = !!pool && s.y < 0.12 && skills >= 4;
  if (s.swim) {
    s.standing = false;
    s.bouncing = false;
    if (keys.jump || pool.x + 17 - s.x < 2.4 || (s.x - pool.x < 1.6 && keys.dir < 0)) {
      s.dive = 0;
      s.vy = 7.5;
    } else s.vy = Math.max(-5, Math.min(4, ((s.dive ? -2.5 : -0.42) - s.y) * 6));
  }
  s.cart = props.some((p) => p.kind === "cart" && s.x >= p.x && s.x < p.x + 26);
  s.cling = skills >= 3 && !s.standing && Math.abs(nearby(s, "wall", 0.65)?.x - s.x) < 0.7 && s.y < 3.5;
  if (s.cling && keys.press && !s.kick) {
    s.kick = 0.36;
    s.vy = 12;
    s.vx = -s.face * 4;
    s.events.push("spring");
  }
}
// The lamp goes amber before the teeth descend. Both the hit box and the
// visible piston travel on the simulation clock, including reduced-motion play.
export function piston(p, t) {
  const phase = (t + p.x * 0.31) % p.period;
  return {
    lift: 4.6 * Math.max(0, Math.min(1, phase / 0.25, (p.open + 0.25 - phase) / 0.25)),
    safe: phase >= 0.25 && phase < p.open - 0.5,
    closing: phase >= p.open - 0.5 && phase < p.open,
  };
}
export function collision(s) {
  for (const p of s.trail.props) {
    if (s.out.has(p.x) || (!p.bounds && Math.abs(s.x - p.x) > 7)) continue;
    const [dx, y] = offset(p, s),
      d = Math.abs(s.x - p.x - dx);
    if (p.kind === "sluice" && d < 0.77 && s.y > -1.95) return true;
    if (p.kind === "shutter" && d < 0.86 && s.y + (s.slide ? 0.85 : 1.65) > piston(p, s.t).lift) return true;
    if (p.kind === "beetle" && d < 0.7 && s.y > y - 2 && s.y < y + 0.4) {
      if (s.vy < 0 && s.y > y - 0.18) {
        subdue(s, p);
        s.vy = 10;
        s.bouncing = true;
        s.standing = false;
        s.events.push("spring");
        continue;
      }
      return true;
    }
    if (p.kind === "bar" && d < 0.78 && (!s.slide || s.y > 0.1) && s.y < 2.8) return true;
    if (p.kind === "bird" && d < 0.65 && !s.slide && s.y < y + 0.25 && s.y + 1.75 > y - 0.2) return true;
    if (p.kind === "monkey" && d < 0.55 && Math.abs(s.y + 0.9 - y) < 1 && !s.stolen.has(p.x)) {
      s.stolen.add(p.x);
      const i = [...s.found]
        .reverse()
        .find((i) => !s.trail.items[i].relic && !s.trail.items[i].cache && !s.trail.items[i].power);
      if (i !== undefined) {
        s.found.delete(i);
        s.events.push("theft");
      }
    }
    if (
      (p.kind === "stone" || p.kind === "boar" || p.kind === "fence") &&
      d < 0.7 &&
      s.y < (p.kind === "stone" ? 1.42 : 0.91)
    )
      return true;
  }
  return false;
}

export const drift = (kind, a, t) => (kind === "ferry" ? -3.4 * Math.cos(t * 1.65 + a) : crocDrift(a, t));
export const crocDrift = (a, t) => 0.32 * Math.sin(a + t * 1.7);

// Project each runner separately onto surviving ground. At wide ravines
// the herd drops out of sight and a new runner emerges on the far bank.
export function pursuit(s, x) {
  let left = -Infinity,
    right = Infinity,
    low = 0,
    high = 0;
  for (const [a, b, y, k] of s.trail.ground) {
    if (
      k === "shelf" ||
      k === "windShelf" ||
      s.t - (s.cracks.get(a) ?? Infinity) >= (s.trail.crumble ?? 1.12)
    )
      continue;
    if (x >= a && x <= b) return { y, pitch: 0 };
    if (b < x && b > left) {
      left = b;
      low = y;
    }
    if (a > x && a < right) {
      right = a;
      high = y;
    }
  }
  for (const a of s.open) if (x >= a && x <= a + 8) return { y: 0, pitch: 0 };
  const span = right - left,
    u = (x - left) / span;
  if (span > 6) {
    const takeoff = x - left,
      landing = right - x;
    if (Math.min(takeoff, landing) > 1.4) return null;
    return takeoff < landing
      ? { y: low - 2 * takeoff * takeoff, pitch: -0.91 }
      : { y: high - 2 * landing * landing, pitch: 0.91 };
  }
  return { y: low + (high - low) * u + 0.39 * span * 4 * u * (1 - u), pitch: 0.55 * (1 - 2 * u) };
}
