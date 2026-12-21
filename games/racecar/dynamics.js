const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const mass = (id) =>
  ({
    roamer: 1.75,
    truck: 2.4,
    refuse: 2.5,
    fire: 2.2,
    loader: 2.6,
    tractor: 2.1,
    flatbed: 1.9,
    van: 1.6,
    medic: 1.7,
    parcel: 1.6,
    pickup: 1.6,
    luxury: 1.5,
    taxi: 1.3,
    formula: 0.65,
    future: 0.7,
    kart: 0.5,
    apex: 0.87,
    sport: 0.93,
    manta: 0.75,
    ufo: 0.85,
  })[id] || 1.12;
export function terrain(route, x) {
  const sand = ["beach", "desert"].includes(route.environment),
    grass = route.environment === "coast";
  const amount = clamp((Math.abs(x) - 0.89) / 0.25, 0, 1);
  return {
    amount,
    grip: 1 - amount * (sand ? 0.44 : grass ? 0.54 : 0.32),
    drag: amount * (sand ? 13 : grass ? 7 : 10),
  };
}
export function gearbox(speed, cap) {
  const limits = [0, 0.23, 0.39, 0.56, 0.72, 0.87, 1.13];
  let gear = 1;
  while (gear < 6 && speed > cap * limits[gear]) gear++;
  const low = gear === 1 ? 0 : limits[gear - 1] * 0.66;
  return { gear, rpm: Math.round(900 + 6900 * clamp((speed / cap - low) / (limits[gear] - low), 0, 1)) };
}
export function impact(r, kind, strength, side) {
  if (!r || strength < 0.45) return;
  r.impactSide = side;
  r.impactPower = Math.min(1, strength / 20);
  r.impactAt = r.time;
  r.impactKind = kind;
  if (r.recovery > 0) return;
  r.recovery = 0.18 + Math.min(0.6, strength * 0.02);
  if (strength > 3) {
    r.collisions++;
    r.boost = Math.max(0, r.boost - Math.min(15, strength * 0.45));
  }
  r.emit("hit", { kind, power: r.impactPower });
}
// Solve each unordered pair once after movement. Separate overlap even for resting contacts.
export function resolve(a, b, ra, rb, length) {
  if (a.finish != null || b.finish != null) return;
  let dz = b.z - a.z;
  if (length) dz -= Math.round(dz / length) * length;
  const dx = (b.x - a.x) * 7,
    w = 1.8 - Math.abs(dx),
    l = 4.05 - Math.abs(dz);
  if (w <= 0 || l <= 0) return;
  const ma = mass(ra?.car?.id || a.carId),
    mb = mass(rb?.car?.id || b.carId),
    fa = mb / (ma + mb),
    fb = 1 - fa;
  const side = Math.sign(dx) || 1,
    front = Math.sign(dz) || 1;
  const lateral = w < l || Math.abs(dx) > 1.24;
  let energy;
  if (lateral) {
    const va = a.lateralSpeed || 0,
      vb = b.lateralSpeed || 0;
    const close = Math.max(0, (va - vb) * side);
    energy = close + 0.08 * Math.abs(a.speed - b.speed);
    const push = (side * (w + 0.015)) / 7;
    a.x = clamp(a.x - push * fa, -1.3, 1.3);
    b.x = clamp(b.x + push * fb, -1.3, 1.3);
    const j = side * Math.min(10, 1.22 * close);
    a.lateralSpeed = va - j * fa;
    b.lateralSpeed = vb + j * fb;
    a.speed = Math.max(0, a.speed - 0.1 * energy * fa);
    b.speed = Math.max(0, b.speed - 0.1 * energy * fb);
  } else {
    energy = Math.max(0, (a.speed - b.speed) * front);
    const j = energy * 1.12 * front;
    a.speed = Math.max(0, a.speed - j * fa);
    b.speed = Math.max(0, b.speed + j * fb);
    // Correct only the trailing car so a nudge cannot award a lap.
    const rear = front > 0 ? a : b;
    rear.z = Math.max(0, rear.z - l - 0.006);
  }
  if (energy > 7) {
    const kick = Math.min(0.32, (energy - 7) * 0.018) * side;
    a.headingError = (a.headingError || 0) - kick * fa;
    b.headingError = (b.headingError || 0) + kick * fb;
  }
  impact(ra, lateral ? "side" : "bumper", energy, side);
  impact(rb, lateral ? "side" : "bumper", energy, -side);
}
export function raceLine(p, others, i, time, bend) {
  // Hold the grid lane through launch, then progressively permit racing-line changes.
  const release = clamp((time - 1.35 - .14 * (i % 3)) / 1.25, 0, 1);
  const freedom = release * release * (3 - 2 * release);
  const style = i % 3;
  const ahead = others
    .filter((o) => o !== p && o.finish == null && o.z > p.z && o.z - p.z < 36)
    .sort((a, b) => a.z - b.z)[0];
  const behind = others.find((o) => o !== p && o.finish == null && p.z > o.z && p.z - o.z < 16);
  const apex = clamp(bend * 1.4, -1, 1);
  let target = apex * [0.29, 0.5, 0.34][style];
  if (behind && style !== 1 && !ahead) target = clamp(behind.x, -0.42, 0.42);
  const draft = style === 2 && ahead && ahead.z - p.z > 13;
  if (draft) target = ahead.x;
  else if (ahead && ahead.z - p.z < [31, 20, 16][style]) target = ahead.x + (ahead.x > 0 ? -1 : 1) * 0.42;
  const lapse = Math.max(0, 1 - Math.abs(((time + i * 11) % 41) - 32));
  target += lapse * (i % 2 ? -0.24 : 0.24);
  const free = [-0.72, -0.36, 0, 0.36, 0.72].filter(
    (x) =>
      !others.some(
        (o) => o !== p && o.finish == null && Math.abs(o.z - p.z) < 10 && Math.abs(o.x - x) < 0.31,
      ),
  );
  if (
    free.length &&
    others.some(
      (o) => o !== p && o.finish == null && Math.abs(o.z - p.z) < 10 && Math.abs(o.x - target) < 0.31,
    )
  )
    target = free.sort((x, y) => Math.abs(x - target) - Math.abs(y - target))[0];
  return {
    target: p.x + freedom * (clamp(target, -0.76, 0.76) - p.x),
    draft,
    lapse,
    boost: style === 2 && Math.abs(bend) < 0.1 && !!behind && !ahead,
  };
}
