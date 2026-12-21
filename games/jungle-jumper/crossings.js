// Shared world-space positions for animated obstacles and collisions.
export function offset(p, s) {
  const range = p.x - s.x;
  switch (p.kind) {
    case "bird":
      return [0, Math.min(4, 1.28 + Math.max(0, range - 2) * 0.6)];
    case "boar":
    case "stone":
      return [-Math.min(4, Math.max(0, 8 - range) * 0.5), p.kind === "stone" ? 0.72 : 0.46];
    case "monkey":
      return [0, 1.4 + 0.9 * Math.sin(s.t * 3)];
    default:
      return [0, 0];
  }
}
export function nearby(s, kind, range = 6) {
  return s.trail.props.find((p) => p.kind === kind && p.x - s.x <= range && p.x - s.x >= -1.2);
}
export function interaction(s) {
  const gate = s.trail.props.find(
    (p) => ["flower", "lever"].includes(p.kind) && p.x - s.x <= 6 && p.x - s.x >= -4 && !s.open.has(p.x + 2),
  );
  if (gate) return gate.kind === "flower" ? "bridge" : "lever";
  if (s.swim) return "dive";
  if (nearby(s, "bar") || nearby(s, "bird")) return "slide";
  return null;
}
export function reset(s) {
  s.slide = s.dive = s.boost = s.kick = s.landing = 0;
  s.swim = s.cart = s.cling = false;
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
  if (action === "slide" && !s.slide) s.slide = 1.42;
  if (keys.press && s.slide && !s.trail.props.some((p) => p.kind === "bar" && Math.abs(s.x - p.x) < 0.72))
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
export function collision(s) {
  for (const p of s.trail.props) {
    if (Math.abs(s.x - p.x) > 6) continue;
    const [dx, y] = offset(p, s),
      d = Math.abs(s.x - p.x - dx);
    if (p.kind === "croc") continue;
    if (p.kind === "bar" && d < 0.68 && !s.slide && s.y < 2.8) return true;
    if (p.kind === "bird" && d < 0.65 && !s.slide && s.y < y + 0.25 && s.y + 1.75 > y - 0.2) return true;
    if (p.kind === "monkey" && d < 0.55 && Math.abs(s.y + 0.9 - y) < 1 && !s.stolen.has(p.x)) {
      s.stolen.add(p.x);
      const i = [...s.found].reverse().find((i) => !s.trail.items[i].relic && !s.trail.items[i].cache);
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

export const crocDrift = (a, t) => 0.32 * Math.sin(a + t * 1.7);
