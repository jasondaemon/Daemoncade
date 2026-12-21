import { Run, LANES, curveAt, safeSpeed, clamp } from "./rules.js?v=51";
import { careerTrack } from "./career-tracks.js?v=39";
import { tunedCar } from "./career.js?v=50";

import { resolve, raceLine } from "./dynamics.js?v=51";
import { CARS } from "./garage.js?v=39";

export const validModel = (id) => CARS.some((car) => car.id === id);
export const validModels = (ids) => Array.isArray(ids) && ids.length === 8 && ids.every(validModel);

export const paints = [
  "#15d7ff",
  "#ff4040",
  "#ffcf26",
  "#93ee47",
  "#e384ff",
  "#ff8921",
  "#fafaff",
  "#4674ef",
];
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
    v.slots.length <= 8 &&
    [0, 1].includes(v.contact ?? 0) &&
    [0, 4, 8].includes(v.fill ?? 0) &&
    [0, 1, 3].includes(v.tune ?? 0) &&
    [1, 3].includes(v.series ?? 1) &&
    index(v.heat ?? 0, v.series ?? 1) &&
    (v.points === undefined ||
      (Array.isArray(v.points) && v.points.length === 8 && v.points.every((n) => index(n, 31)))) &&
    v.slots[0] === 0 &&
    v.slots.every((s) => index(s, 8)) &&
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
  constructor(cfg, models = []) {
    this.cfg = cfg;
    const route = careerTrack(Math.floor(cfg.track / 4), cfg.track % 4);
    route.laps = cfg.laps;
    this.tick = 0;
    this.limit = ((90 + (route.length * cfg.laps) / 18) * 60) | 0;
    const seats = [...cfg.slots];
    for (let s = 0; seats.length < cfg.fill; s++) if (!seats.includes(s)) seats.push(s);
    this.runs = seats.map((slot, i) => {
      const r = new Run({ mode: "race" }),
        id = classes[cfg.spec];
      r.route = route;
      r.goal = route.length * cfg.laps;
      r.online = true;
      r.assist = true;
      r.bot = i >= cfg.slots.length;
      const level = cfg.tune || 0;
      r.car = tunedCar(
        {
          parts: {
            [id]: {
              nitrous: Math.max(1, level),
              engine: level,
              transmission: level,
              tires: level,
              brakes: level,
            },
          },
          paint: { [id]: paints[slot] },
        },
        id,
      );
      const x = seats.length === 2 ? (i ? 0.35 : -0.35) : seats.length === 3 ? (i - 1) * 0.54 : LANES[i % 4];
      r.player.z = r.player.prevZ = seats.length > 4 && i < 4 ? 6 : 0;
      // Only the renderer uses carId. Handling, boost and collision mass use r.car.
      const carId = !r.bot && validModel(models[slot]) ? models[slot] : id;
      Object.assign(r.player, { x, prevX: x, slot, paint: paints[slot], carId });
      return r;
    });
    this.link();
  }
  link() {
    for (const r of this.runs)
      r.rivals = this.runs.filter((o) => o !== r).map((o) => ({ ...o.player, id: "seat" + o.player.slot }));
  }
  botInput(r, i) {
    const p = r.player,
      bend = curveAt(r.route, p.z);
    const line = raceLine(p, r.rivals, i, r.time, bend);
    const yaw =
      bend * 0.012 * p.speed -
      2 * (p.headingError || 0) -
      0.32 * (p.x - line.target) -
      0.02 * (p.lateralSpeed || 0);
    return {
      steer: clamp((yaw * (p.speed + 8)) / (0.85 * Math.max(1, p.speed)), -1, 1),
      throttle: true,
      brake: p.speed > safeSpeed(r.route, p.z) * (0.74 + 0.035 * (i % 3)),
      boost: line.boost,
    };
  }
  scores() {
    const points = this.cfg.points?.slice() || Array(8).fill(0);
    this.order().forEach((p, i, rows) => {
      const place = rows.findIndex((o) => o.finish === p.finish && o.z === p.z);
      points[p.slot] += [10, 8, 6, 5, 4, 3, 2, 1][place];
    });
    return points;
  }
  step(inputs) {
    if (this.done) return;
    this.tick++;
    this.runs.forEach((r, i) => {
      r.update(1 / 60, r.bot ? this.botInput(r, i) : inputs[i] || {});
      if (r.player.finish !== null) this.limit = Math.min(this.limit, this.tick + 1800);
    });
    if (this.cfg.contact && this.tick > 180)
      for (const [i, a] of this.runs.entries())
        for (let j = i + 1; j < this.runs.length; j++) {
          const b = this.runs[j];
          resolve(a.player, b.player, a, b, a.route.length);
        }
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
          r.exitBurst || 0,
          r.player.load || 0,
          r.impactAt ?? -1,
          r.impactPower || 0,
          r.impactSide || 0,
          ["rail", "side", "bumper"].indexOf(r.impactKind),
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
            a.length === 19 &&
            a.every(finite) &&
            Math.abs(a[0]) <= 1.31 &&
            a[1] >= 0 &&
            a[1] <= this.runs[0].goal + 0.01 &&
            a[2] >= 0 &&
            a[2] < 250 &&
            Math.abs(a[3]) <= 1 &&
            Math.abs(a[4]) <= 2 &&
            Math.abs(a[5]) <= 250 &&
            a[6] >= 0 &&
            a[6] <= 1 &&
            a[8] >= 0 &&
            a[8] <= 100 &&
            a[9] >= 0 &&
            a[9] <= 100 &&
            a[10] >= 0 &&
            a[10] <= 2 &&
            index(a[11], 2) &&
            a[12] >= 0 &&
            a[12] <= 18 &&
            a[13] >= 0 &&
            a[13] <= 1 &&
            Math.abs(a[14]) <= 1 &&
            a[15] >= -1 &&
            a[16] >= 0 &&
            a[16] <= 1 &&
            Math.abs(a[17]) <= 1 &&
            index(a[18] + 1, 4),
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
      r.exitBurst = a[13];
      p.load = a[14];
      const fresh = r.impactAt !== a[15] && a[15] >= 0 && Math.abs(packet[0] / 60 - 3 - a[15]) < 0.12;
      r.impactAt = a[15];
      r.impactPower = a[16];
      r.impactSide = a[17];
      r.impactKind = ["rail", "side", "bumper"][a[18]];
      r.countdown = Math.max(0, 3 - this.tick / 60);
      r.time = p.finish ?? Math.max(0, this.tick / 60 - 3);
      r.phase = p.finish !== null ? "finished" : r.countdown ? "countdown" : "playing";
      r.lap = 1 + Math.floor(p.z / r.route.length);
      r.events.length = 0;
      if (fresh && r.impactKind) r.emit("hit", { kind: r.impactKind, power: clamp(r.impactPower, 0, 1) });
    });
    this.link();
    return true;
  }
}
