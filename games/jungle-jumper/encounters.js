// Placed after the ordinary pickups so saved item indices stay stable.
export const missions = ["Free the macaws", "Fly through sky rings", "Stop the thieves"];
export const prizes = ["Macaw guard", "Cloudstep", "Golden sling"];
export function populate(t, story) {
  const { stage, pattern, items, props, snakes, chapter } = t;
  const mission = story && stage < 3 ? stage : -1;
  t.mission = mission;
  const pickup = (x, y, power) => items.push({ x, y, power });
  const put = (kind, x, y = 0) => props.push({ kind, x, y });
  const first = pattern.indexOf("f");
  if (mission === 0) put("cage", [7, 18, 31, 6, 8][chapter]);
  if (mission === 1) {
    const x = first >= 0 ? 36 * first : pattern.indexOf("a") * 36;
    pickup(x + 5, 0.85, "feather");
    put("ring", x + 20, first >= 0 ? 6.85 : 6);
  }
  if (mission === 2) {
    const i = pattern.indexOf("m");
    const thief = props.find((p) => p.kind === "monkey" && p.x === i * 36 + 21);
    if (thief) thief.mark = true;
  }
  for (const [i, c] of [...pattern].entries()) {
    const z = i * 36;
    if (c === "f") put("boar", z + 25);
    if (c === "v") snakes.push(z + 30);
    if (c === "a") put("monkey", z + 23, 2 + ((stage * 3 + chapter + i) % 4) * 0.3);
    if (c === "p" && t.world === 0) put("beetle", z + 15.5, ((stage * 3 + chapter + i) % 4) * 0.3);
    if (c === "s") put("beetle", z + 29);
    if (c === "h" && i === 0) pickup(z + 6, 1.1, "guard");
    if (c === "m" || c === "t") pickup(z + 5, 1.15, "guard");
    if (i === 1 && mission !== 1) pickup(z + 5, 1, "feather");
  }
  t.targets = [
    ...props.filter((p) => ["beetle", "monkey", "boar", "bird", "cage"].includes(p.kind)),
    ...snakes.map((x) => ({ x, kind: "viper" })),
  ];
}
// Shared world-space positions for animated obstacles and collisions.
export function offset(p, s) {
  const range = p.x - s.x;
  switch (p.kind) {
    case "bird":
      return [0, Math.min(4, 1.28 + Math.max(0, range - 2) * 0.6)];
    case "boar":
    case "stone": {
      const age = s.t - (s.charges.get(p.x) ?? Infinity);
      return [-Math.min(5.5, Math.max(0, age - 0.32) * 5.8), p.kind === "stone" ? 0.72 : 0.5];
    }
    case "monkey":
      return [Math.sin(s.t * 2.2) * 0.62, (p.y || 0) + 0.55 + 1.55 * Math.abs(Math.sin(s.t * 2.55))];
    case "beetle":
      return [Math.sin(s.t * 2.9) * 1.22, p.y + 0.36];
    default:
      return [0, 0];
  }
}
export function target(s) {
  let best = null,
    dist = 10;
  for (const p of s.trail.targets) {
    const d = (p.x + offset(p, s)[0] - s.x) * s.face;
    if (d < -0.45 || d > dist || s.out.has(p.x) || s.stolen.has(p.x)) continue;
    best = p;
    dist = d;
  }
  return best;
}
export function restore(s, data) {
  const t = s.trail;
  s.charges = new Map();
  s.out = new Set(t.targets.filter((p) => data.out?.includes(p.x)).map((p) => p.x));
  s.guard = !!data.guard;
  s.feather = !!data.feather;
  s.airUsed = false;
  s.ammo = data.ammo ?? 2;
  s.charge = data.charge ?? 0;
  s.task = !!data.task;
  s.immune = 0;
  s.shot = null;
  s.hit = null;
}
export function inventory(s) {
  return {
    out: [...s.out],
    guard: s.guard,
    feather: s.feather,
    ammo: s.ammo,
    charge: s.charge,
    task: s.task,
  };
}
export function subdue(s, p) {
  const [dx, dy] = offset(p, s);
  s.out.add(p.x);
  s.hit = { x: p.x + dx, y: dy || 0.74, t: s.t };
  if (p.kind === "cage" || p.mark) {
    s.task = true;
    s.guard = true;
    s.events.push(p.mark ? "thief" : "rescue");
  } else s.events.push("hit");
}
export function shoot(s) {
  const p = target(s);
  if (!p || !s.ammo || s.shot) return;
  s.ammo--;
  s.shot = { p, x: s.x, y: s.y + 1, t: s.t, duration: Math.max(0.07, Math.abs(p.x - s.x) / 32) };
  s.events.push("throw");
}
export function update(s, keys) {
  for (const p of s.trail.props)
    if ((p.kind === "boar" || p.kind === "stone") && p.x - s.x < 8 && p.x > s.x && !s.charges.has(p.x))
      s.charges.set(p.x, s.t);
  if (s.shot && s.t - s.shot.t >= s.shot.duration) {
    subdue(s, s.shot.p);
    s.shot = null;
  }
  if (s.standing) s.airUsed = false;
  if (
    keys.press &&
    s.feather &&
    !s.airUsed &&
    !s.standing &&
    !s.bouncing &&
    !s.swim &&
    !s.cling &&
    !s.swing &&
    s.grace <= 0
  ) {
    s.airUsed = true;
    s.boost = 0;
    s.vy = 11;
    s.events.push("flutter");
  }
  for (const p of s.trail.props) {
    if (p.kind === "ring" && !s.task && Math.abs(p.x - s.x) < 1 && Math.abs(p.y - s.y - 0.85) < 1.19) {
      s.task = true;
      s.guard = true;
      s.events.push("ring");
    }
  }
}
export function collect(s, item) {
  if (item.power) {
    s[item.power] = true;
    s.events.push(item.power);
  } else if (!item.relic && !item.cache && s.ammo < 5 && ++s.charge >= 3) {
    s.charge = 0;
    s.ammo++;
    s.events.push("loaded");
  }
}
export function protectedHit(s) {
  if (s.t < s.immune) return true;
  if (!s.guard) return false;
  s.guard = false;
  s.immune = s.t + 1.5;
  s.events.push("saved");
  return true;
}
