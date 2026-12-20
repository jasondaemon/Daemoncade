import { DistrictRun } from "./simulation.js?v=party14";
import { ArenaRun } from "./arena.js?v=camp-life32";
import { updatePeople, updateCityTraffic } from "./city-life.js?v=camp-life32";
import { updateCampLife } from "./camp-life.js?v=camp-life32";
import { updateTraffic } from "./traffic.js?v=life21";
import { seeded } from "./habitats.js?v=camp-life32";

export const modes = { solo: "City Showdown", team: "Team Takedown", coop: "Total Collapse" };
export const colors = [0xffdd76, 0x62dbff, 0xff8572, 0xbd9bff];
export const events = ["Rush Hour", "Gold Rush", "Demolition Derby", "Blackout", "Meteor Shower"];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function validConfig(c) {
  return (
    c &&
    ["solo", "team", "coop"].includes(c.mode) &&
    ["metro", "basecamp"].includes(c.world) &&
    [90, 120, 180].includes(c.seconds) &&
    ["easy", "normal", "hard"].includes(c.difficulty) &&
    ["bots", "predator", "events"].every((k) => typeof c[k] === "boolean") &&
    Number.isInteger(c.seed) &&
    c.seed >= 0 &&
    c.seed <= 4294967295 &&
    Array.isArray(c.teams) &&
    c.teams.length === 4 &&
    c.teams.every((n) => n === 0 || n === 1) &&
    c.teams.reduce((s, n) => s + n) === 2
  );
}
export function dailyConfig(date = new Date()) {
  const seed = Number(date.toISOString().slice(0, 10).replaceAll("-", ""));
  return {
    mode: "solo",
    world: seed % 2 ? "metro" : "basecamp",
    seconds: 90,
    bots: true,
    predator: false,
    difficulty: "normal",
    events: true,
    seed,
    teams: [0, 1, 0, 1],
  };
}
export function roundsFor(cfg, count) {
  return cfg.seconds === 180 && count >= 3 ? 2 : 1;
}
export class Showdown extends DistrictRun {
  constructor(cfg, humans) {
    if (!validConfig(cfg) || !Number.isInteger(humans) || humans < 1 || humans > 4)
      throw Error("Invalid match settings");
    super({ world: cfg.world, seed: cfg.seed });
    this.cfg = cfg;
    this.party = this.arena = true;
    this.duration = cfg.seconds;
    this.difficulty = cfg.difficulty;
    this.limit = cfg.world === "metro" ? 62 : 51;
    this.tick = 0;
    this.event = -1;
    this.wave = 1;
    this.pulse = 0;
    const random = seeded(cfg.seed || 1),
      count = cfg.bots || cfg.mode === "team" ? 4 : humans;
    const sites = [
      [-26, 28],
      [26, -24],
      [-26, -24],
      [26, 28],
    ];
    const shift = Math.floor(random() * 4);
    this.actors = Array.from({ length: count }, (_, i) => {
      const [x, z] = sites[i ^ shift];
      return {
        id: "hole-" + i,
        seat: i,
        team: cfg.teams[i],
        color: colors[i],
        home: { x, z },
        player: { x, z, vx: 0, vz: 0, radius: 1.2, area: 1.44 },
        score: 0,
        eaten: 0,
        combo: 0,
        comboTime: 0,
        counts: { clutter: 0, vehicles: 0, landmark: 0 },
        decision: 0,
        stuck: 0,
        target: null,
        shield: 0,
        out: 0,
        tags: 0,
        bonus: 0,
      };
    });
    // Give every start the same six-item trail. Move existing easy pickups out of those pockets.
    const camp = this.world === "basecamp";
    const add = (sample, x, z, extra = {}) => {
      const { type, radius, mass, score } = sample;
      const o = {
        id: this.objects.length,
        type,
        x,
        z,
        radius,
        mass,
        score,
        phase: "idle",
        yaw: 0,
        fall: 0,
        ...extra,
      };
      this.objects.push(o);
      return o;
    };
    const sample = (type) => this.objects.find((o) => o.type === type);
    for (const o of this.objects)
      if (!o.walker && !o.traffic && o.radius <= 0.984) {
        const a = this.actors.find((a) => dist(a.home, o) < 7);
        if (a) {
          const angle = random() * Math.PI * 2;
          o.x = a.home.x + 9 * Math.sin(angle);
          o.z = a.home.z + 9 * Math.cos(angle);
        }
      }
    for (const a of this.actors)
      for (let j = 0; j < 6; j++) {
        const { x, z } = a.home;
        add(
          sample(camp ? (j % 2 ? "log" : "cooler") : j % 2 ? "bin" : "cone"),
          x - Math.sign(x) * (2 + (j % 3) * 1.6),
          z - Math.sign(z) * (1 + Math.floor(j / 3) * 2),
          { starter: true },
        );
      }
    // Four outer work sites add room to escape a crowded city centre.
    if (!camp)
      for (const sign of [-1, 1])
        for (const side of [-1, 1]) {
          for (let j = 0; j < 14; j++)
            add(
              sample(["crate", "cone", "van", "bin", "warehouse", "crate", "car"][j % 7]),
              sign * (j < 7 ? 56 : 59),
              side * (6 + 6 * (j % 7)),
              { yard: true },
            );
        }
    if (!camp) {
      // Service vehicles deploy in response to the first structural collapse.
      for (let i = 0; i < 4; i++) {
        const vehicle = add(sample("van"), -22, -24, {
          rescue: true,
          phase: "consumed",
          score: 420,
          traffic: { distance: i * 5, speed: 5, vx: 5, vz: 0, stopped: false },
        });
        this.traffic.push(vehicle);
      }
    }
    for (let j = 0; j < 12; j++)
      add(sample(camp ? "cooler" : "crate"), 0, 0, { meteor: true, phase: "consumed", score: 250 });
    this.origins = this.objects.map((o) => structuredClone(o));
    this.total = this.objects.filter((o) => !o.meteor && !o.rescue).length;
    this.remaining = this.total;
    this.humanCount = humans;
  }
  focus(i) {
    const view = Object.create(this);
    view.player = this.actors[i].player;
    view.rivals = this.actors.filter((a) => a.seat !== i);
    return view;
  }
  eligibleFor(o, a) {
    return o.phase === "idle" && o.radius <= a.player.radius * 0.82;
  }
  nearestHole(p) {
    return this.actors.reduce((a, b) => (dist(a.player, p) <= dist(b.player, p) ? a : b)).player;
  }
  respawn(o) {
    const original = this.origins[o.id];
    for (const k of Object.keys(o)) delete o[k];
    Object.assign(o, structuredClone(original));
    if (o.rescue && this.dispatched) {
      o.phase = "idle";
      o.gold = true;
    }
  }
  consume(a, o) {
    const before = a.score;
    super.consume(a, o);
    if (o.radius >= 2.5 && !this.dispatched && this.world === "metro") {
      this.dispatched = true;
      for (const v of this.traffic)
        if (v.rescue) {
          v.phase = "idle";
          v.gold = true;
        }
    }
    // Help smaller holes reach the next size without multiplying their score.
    if (this.cfg.mode !== "coop" && this.actors.some((b) => b.player.radius > a.player.radius * 1.65))
      a.player.area += o.mass * 0.35;
    let points = a.score - before;
    if (
      o.gold ||
      (this.event === 2 && o.radius >= 2.5) ||
      (this.event === 0 && (o.traffic || o.walker)) ||
      this.event === 3
    ) {
      const bonus = this.event === 3 ? Math.round(points * 0.5) : points;
      a.score += bonus;
      a.bonus += bonus;
      points += bonus;
    }
    if (this.cfg.mode === "team" && o.type === "landmark") {
      for (const mate of this.actors)
        if (mate.team === a.team) {
          mate.score += 500;
          mate.bonus += 500;
        }
    }
    if (this.cfg.mode === "coop") {
      for (const mate of this.actors) if (mate !== a) mate.player.area += o.mass * 0.23;
    }
    if (this.cfg.mode !== "coop" && !o.meteor)
      o.returnAt = this.time + (o.radius >= 2.5 ? 32 : 15) + (o.id % 5);
    a.player.area = Math.min(72.25, a.player.area);
    this.pulse++;
  }
  tag(a, b) {
    if (
      a.shield ||
      b.shield ||
      a.out ||
      b.out ||
      (this.cfg.mode === "team" && a.team === b.team) ||
      a.player.radius < b.player.radius * 1.4 ||
      dist(a.player, b.player) > a.player.radius - b.player.radius * 0.6
    )
      return;
    const stolen = Math.floor(b.score * 0.12);
    b.score -= stolen;
    a.score += stolen;
    a.tags++;
    b.out = 1.6;
    b.comboTime = 0;
    Object.assign(b.player, { vx: 0, vz: 0, area: Math.max(1.44, b.player.area * 0.65) });
    b.target = null;
    for (const o of this.objects)
      if (o.owner === b.id && o.phase !== "consumed") {
        o.owner = null;
        o.body = null;
        o.phase = "idle";
      }
  }
  changeEvent(n) {
    this.event = n;
    for (const o of this.objects) {
      o.gold = o.rescue || (n === 1 && o.phase === "idle" && (o.id + this.seed) % 6 === 0);
      if (
        n === 0 &&
        !o.rescue &&
        this.cfg.mode !== "coop" &&
        (o.traffic || o.walker) &&
        o.phase === "consumed"
      )
        this.respawn(o);
      if (n === 4 && o.meteor && o.phase === "consumed") {
        this.respawn(o);
        const angle = 2.4 * o.id + this.time,
          r = 10 + (o.id % 4) * 8;
        Object.assign(o, {
          phase: "idle",
          gold: true,
          x: r * Math.cos(angle),
          z: r * Math.sin(angle),
          drop: this.time,
        });
      }
    }
  }
  step(dt, inputs) {
    if (this.done) return;
    this.tick++;
    this.time = this.tick / 60;
    const cfg = this.cfg,
      coop = cfg.mode === "coop",
      actors = this.actors;
    const event = cfg.events && this.time % 18 >= 7 ? (Math.floor(this.time / 18) + this.seed) % 5 : -1;
    if (this.event !== event) this.changeEvent(event);
    if (!coop)
      for (const o of this.objects)
        if (
          o.phase === "consumed" &&
          o.returnAt <= this.time &&
          actors.every((a) => dist(a.player, o) > a.player.radius + o.radius + 1)
        )
          this.respawn(o);
    const pace = this.event === 0 ? 1.7 : 1;
    updateTraffic(this.traffic, dt * pace);
    updateCityTraffic(this.traffic, dt * pace, this.time, this.people);
    for (const o of this.people)
      if (o.walker.camp) updateCampLife([o], dt * pace, this.time, this.nearestHole(o), this.campObstacles);
      else updatePeople([o], dt * pace, this.time, this.nearestHole(o));
    for (const a of actors) {
      a.shield = Math.max(0, a.shield - dt);
      if (a.out > 0) {
        a.out = Math.max(0, a.out - dt);
        if (!a.out) {
          Object.assign(a.player, a.home, { radius: Math.sqrt(a.player.area) });
          a.shield = 5;
        }
        continue;
      }
      const cmd = inputs[a.seat] ?? ArenaRun.prototype.steer.call(this, a, dt);
      this.move(a, dt, cmd);
    }
    if (!coop && cfg.predator) for (const a of actors) for (const b of actors) if (a !== b) this.tag(a, b);
    for (let j = 0; j < actors.length; j++) {
      const a = actors[(this.tick + j) % actors.length];
      if (!a.out) this.collect(a, dt);
    }
    this.events.length = 0;
    if (coop) {
      const remaining = this.objects.filter((o) => !o.meteor && !o.rescue && o.phase !== "consumed").length;
      this.remaining = remaining;
      if (!remaining) {
        if (this.wave >= this.rounds) {
          this.done = this.won = true;
          return;
        }
        this.wave++;
        this.dispatched = false;
        for (const o of this.objects) if (!o.meteor && !o.rescue) this.respawn(o);
        for (const a of actors) {
          a.player.area = Math.max(2, a.player.area * 0.12);
          a.player.radius = Math.sqrt(a.player.area);
          a.target = null;
        }
        this.remaining = this.total;
      }
    }
    if (this.time >= this.duration) this.done = true;
  }
  get rounds() {
    return roundsFor(this.cfg, this.actors.length);
  }
  standings() {
    const score = (a) =>
      this.cfg.mode === "team"
        ? this.actors.filter((b) => b.team === a.team).reduce((v, b) => v + b.score, 0)
        : a.score;
    return this.actors
      .map((a) => ({ i: a.seat, score: score(a), points: a.score }))
      .sort((a, b) => b.score - a.score || b.points - a.points);
  }
  outcome(i) {
    if (this.cfg.mode === "coop") return this.won ? "win" : "loss";
    const rows = this.standings(),
      best = rows[0].score;
    if (rows.find((r) => r.i === i).score !== best) return "loss";
    return rows.filter((r) => r.score === best).length > (this.cfg.mode === "team" ? 2 : 1) ? "draw" : "win";
  }
}
