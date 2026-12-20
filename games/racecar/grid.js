import { Run, LANES } from "./rules.js?v=42";
import { careerTrack } from "./career-tracks.js?v=39";
import { tunedCar } from "./career.js?v=39";

export const paints = ["#15d7ff", "#ff4040", "#ffcf26", "#93ee47"];
export const classes = ["sport", "apex", "formula"];
const fields = "x z speed steering headingError lateralSpeed driftAmount".split(" ");
const finite = (x) => Number.isFinite(x) && Math.abs(x) < 1e6;
const index = (x, n) => Number.isInteger(x) && x >= 0 && x < n;
export function validGrid(v) {
  return (
    v &&
    index(v.track, 20) &&
    index(v.spec, 3) &&
    [1, 2, 3].includes(v.laps) &&
    Array.isArray(v.slots) &&
    v.slots.length >= 2 &&
    v.slots.length <= 4 &&
    v.slots[0] === 0 &&
    v.slots.every((s) => index(s, 4)) &&
    new Set(v.slots).size === v.slots.length
  );
}
export function validDrive(a) {
  return (
    Array.isArray(a) &&
    a.length === 5 &&
    Number.isFinite(a[0]) &&
    Math.abs(a[0]) <= 1 &&
    a.slice(1).every((x) => typeof x === "boolean")
  );
}
export function drive(a) {
  return { steer: a[0], throttle: a[1], brake: a[2], boost: a[3], drift: a[4] };
}
export class Grid {
  constructor(cfg) {
    this.cfg = cfg;
    const route = careerTrack(Math.floor(cfg.track / 4), cfg.track % 4);
    route.laps = cfg.laps;
    this.tick = 0;
    this.limit = ((90 + (route.length * cfg.laps) / 18) * 60) | 0;
    this.runs = cfg.slots.map((slot, i) => {
      const r = new Run({ mode: "race" }),
        id = classes[cfg.spec];
      r.route = route;
      r.goal = route.length * cfg.laps;
      r.online = true;
      r.assist = true;
      r.car = tunedCar({ parts: { [id]: { nitrous: 1 } }, paint: { [id]: paints[slot] } }, id);
      const x =
        cfg.slots.length === 2 ? (i ? 0.35 : -0.35) : cfg.slots.length === 3 ? (i - 1) * 0.54 : LANES[i];
      Object.assign(r.player, { x, prevX: x, slot, paint: paints[slot], carId: id });
      return r;
    });
    this.link();
  }
  link() {
    for (const r of this.runs)
      r.rivals = this.runs.filter((o) => o !== r).map((o) => ({ ...o.player, id: "seat" + o.player.slot }));
  }
  step(inputs) {
    if (this.done) return;
    this.tick++;
    this.runs.forEach((r, i) => {
      r.update(1 / 60, inputs[i] || {});
      if (r.player.finish !== null) this.limit = Math.min(this.limit, this.tick + 1800);
    });
    this.link();
  }
  get done() {
    return this.tick >= this.limit || this.runs.every((r) => r.player.finish !== null);
  }
  order() {
    return this.runs
      .map((r) => r.player)
      .sort((a, b) => (a.finish ?? Infinity) - (b.finish ?? Infinity) || b.z - a.z || a.slot - b.slot);
  }
  pack() {
    return [
      this.tick,
      this.limit,
      ...this.runs.map((r) =>
        [
          ...fields.map((k) => r.player[k] || 0),
          r.player.finish ?? -1,
          r.boost,
          r.draft,
          r.recovery,
          +!!r.boosting,
          r.charge || 0,
        ].map((n) => Math.round(n * 1e5) / 1e5),
      ),
    ];
  }
  restore(packet) {
    if (
      !Array.isArray(packet) ||
      packet.length !== this.runs.length + 2 ||
      !index(packet[0], 1e6) ||
      !index(packet[1], 1e6) ||
      !packet
        .slice(2)
        .every(
          (a) =>
            Array.isArray(a) &&
            a.length === 13 &&
            a.every(finite) &&
            Math.abs(a[0]) <= 1.31 &&
            a[1] >= 0 &&
            a[1] <= this.runs[0].goal + 0.01 &&
            a[2] >= 0 &&
            a[2] < 250,
        )
    )
      return false;
    [this.tick, this.limit] = packet;
    this.runs.forEach((r, i) => {
      const a = packet[i + 2],
        p = r.player;
      fields.forEach((k, j) => (p[k] = a[j]));
      p.finish = a[7] < 0 ? null : a[7];
      p.prevZ = p.z;
      p.prevX = p.x;
      p.drifting = p.driftAmount > 0.5;
      r.boost = a[8];
      r.draft = a[9];
      r.recovery = a[10];
      r.boosting = !!a[11];
      r.charge = a[12];
      r.countdown = Math.max(0, 3 - this.tick / 60);
      r.time = p.finish ?? Math.max(0, this.tick / 60 - 3);
      r.phase = p.finish !== null ? "finished" : r.countdown ? "countdown" : "playing";
      r.lap = 1 + Math.floor(p.z / r.route.length);
      r.events.length = 0;
    });
    this.link();
    return true;
  }
}
