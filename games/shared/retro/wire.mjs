// Fixed fields keep even two spread cannons and a boss volley under the
// relay's control budget. Never merge peer-provided keys into live objects.
const list = (max, item) => [max, item],
  xy = { x: 900, y: 900 },
  flag = true,
  who = 1;
const base = {
  age: 1e7,
  stage: 1e5,
  lives: 4,
  done: flag,
  score: list(2, 1e9),
  fx: list(10, { ...xy, tone: 3, at: 1e7 }),
};
const pilots = list(2, { ...xy, id: who, inv: 300, cool: 12, gun: 3, missiles: 1e6, bombs: 1e6, reload: 30 });
const schemas = {
  "paddle-duel": {
    ...base,
    pads: list(2, 300),
    target: 400,
    rally: 1e7,
    best: 1e7,
    wait: 65,
    trail: list(7, xy),
    ball: { ...xy, vx: 10, vy: 10 },
  },
  spacefighter: {
    ...base,
    players: pilots,
    fire: 60,
    slow: 340,
    foes: list(35, { ...xy, home: 360, base: 430, type: 3, hp: 1e6, max: 1e6, dive: flag }),
    shots: list(80, { ...xy, who, vx: 8, vy: 8, rocket: flag }),
    enemy: list(90, { ...xy, vx: 3, vy: 3 }),
    items: list(6, { ...xy, type: 4 }),
  },
  "canyon-crawler": {
    ...base,
    players: pilots,
    next: 20,
    spawn: 210,
    serial: 1e7,
    trains: list(51, { dir: 1, down: 1, nodes: list(17, xy) }),
    shots: list(16, { ...xy, who }),
    blocks: list(55, { ...xy, hp: 3, poison: flag }),
    pests: list(12, { ...xy, vx: 3, vy: 3, type: 2 }),
  },
};
function encode(spec, v) {
  if (spec === true) return v;
  if (typeof spec === "number") return Math.round(v * 100) / 100;
  if (Array.isArray(spec)) return v.map((x) => encode(spec[1], x));
  return Object.keys(spec).map((k) => encode(spec[k], v[k]));
}
function decode(spec, v, key) {
  if (spec === true && typeof v === "boolean") return v;
  if (typeof spec === "number" && Number.isFinite(v) && Math.abs(v) <= spec) {
    if (
      ["id", "type", "who", "tone", "gun", "score", "age", "stage", "lives", "max"].includes(key) &&
      (!Number.isInteger(v) || v < 0)
    )
      throw Error();
    if (key === "max" && !v) throw Error();
    return v;
  }
  if (!Array.isArray(v)) throw Error();
  if (Array.isArray(spec)) {
    if (
      v.length > spec[0] ||
      (["pads", "players", "score"].includes(key) && v.length !== 2) ||
      (key === "nodes" && !v.length)
    )
      throw Error();
    return v.map((x) => decode(spec[1], x, key));
  }
  const fields = Object.keys(spec);
  if (v.length !== fields.length || typeof spec !== "object") throw Error();
  const obj = {};
  fields.forEach((k, i) => (obj[k] = decode(spec[k], v[i], k)));
  return obj;
}
export const pack = (slug, s) => encode(schemas[slug], s);
export function unpack(slug, data, opts) {
  try {
    const s = decode(schemas[slug], data);
    s.opts = opts;
    return s;
  } catch {
    return null;
  }
}
export function validInput(v, g) {
  return (
    Array.isArray(v) &&
    v.length === 6 &&
    v.slice(0, 2).every((x) => [-1, 0, 1].includes(x)) &&
    v.slice(2, 4).every((x, i) => Number.isFinite(x) && x >= -1 && x <= (i ? g.H : g.W)) &&
    v.slice(4).every((x) => typeof x === "boolean")
  );
}
