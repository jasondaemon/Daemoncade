import { Run } from "./rules.js";
import { careerTrack } from "./career-tracks.js";
import test from "node:test";
import assert from "node:assert/strict";
import { newCareer, tunedCar, restoreCareers } from "./career.js";
import { saveTrial, sampleTrial, loadGhost, completeContract } from "./records.js";
import { resolve, gearbox, terrain } from "./dynamics.js";
import { integrateHandling } from "./handling.js";
import { Grid, validGrid } from "./grid.js";
import { driver } from "./driving-test-helper.mjs";

test("rear impact transfers speed across lap boundary, with more inertia for trucks", () => {
  const hit = (id) => {
    const a = { x: 0, z: 998, speed: 45, carId: id },
      b = { x: 0, z: 1, speed: 20, carId: "metro" };
    resolve(a, b, null, null, 1000);
    assert.ok(a.z < 998 && b.z === 1 && a.speed < 45 && b.speed > 20);
    const before = a.speed;
    resolve(a, b, null, null, 1000);
    assert.equal(a.speed, before);
    return b.speed;
  };
  assert.ok(hit("truck") > hit("formula"));
});
test("glancing side contact separates and a hard rail hit sheds more speed than scraping", () => {
  const a = { x: 0, z: 1, speed: 30, lateralSpeed: 2 },
    b = { x: 0.24, z: 1, speed: 31 };
  resolve(a, b);
  assert.ok(b.x - a.x > 1.8 / 7 && b.lateralSpeed > 0 && a.speed > 29);
  const wall = (angle) => {
    const p = { x: 1.3, z: 10, speed: 50, headingError: angle };
    assert.ok(integrateHandling(p, 1 / 60, 0, 0));
    assert.ok(p.lateralSpeed < 0 && p.headingError < 0);
    return p.speed;
  };
  assert.ok(wall(0.03) > wall(0.9) + 15);
  assert.ok(terrain({ environment: "beach" }, 1.25).drag > terrain({ environment: "coast" }, 1.25).drag);
  assert.ok(gearbox(14, 60).rpm < gearbox(13, 60).rpm);
});
test("time trial ghost interpolates and slower laps do not replace it or change career cash", () => {
  const p = newCareer("normal"),
    r = { car: tunedCar(p), record: 0, goal: 100, trial: true, trace: [], phase: "playing" };
  const store = new Map(),
    storage = { getItem: (k) => store.get(k), setItem: (k, v) => store.set(k, v) };
  for (let i = 0; i < 10; i++) {
    r.time = i / 10;
    r.player = { x: 0.1, z: i * 10 };
    sampleTrial(r);
  }
  r.phase = "finished";
  r.player.finish = 1;
  assert.ok(saveTrial(p, r, storage));
  r.player.finish = 2;
  assert.ok(!saveTrial(p, r, storage));
  loadGhost(p, r, storage);
  r.time = 0.25;
  r.phase = "playing";
  sampleTrial(r);
  assert.equal(r.ghost.z, 25);
  assert.equal(p.wallet, 0);
  assert.equal(p.races, 0);
  assert.doesNotThrow(() =>
    loadGhost(p, r, {
      getItem() {
        throw Error();
      },
    }),
  );
});
test("tuning trades acceleration for top speed and works records survive restore", () => {
  const p = newCareer("normal"),
    stock = tunedCar(p);
  p.number.metro = 44;
  p.livery.metro = 1;
  p.tuning.metro = 1;
  const car = tunedCar(p);
  assert.ok(car.speed > stock.speed && car.accel < stock.accel);
  const r = { phase: "finished", peak: 400, car, collisions: 1 };
  assert.equal(completeContract(p, r), false);
  r.collisions = 0;
  assert.ok(completeContract(p, r));
  assert.equal(completeContract(p, r), false);
  const copy = restoreCareers({ profiles: { normal: p } }).profiles.normal;
  assert.deepEqual(copy.contracts, ["metro"]);
  assert.equal(tunedCar(copy).number, 44);
  assert.equal(tunedCar(copy).livery, 1);
  assert.equal(tunedCar(copy).speed, car.speed);
});
test("eight physical seats, CPU fill, cup scoring and restore", () => {
  const cfg = {
    track: 0,
    spec: 0,
    laps: 1,
    slots: [0, 6],
    fill: 8,
    contact: 1,
    tune: 1,
    series: 3,
    heat: 0,
    points: Array(8).fill(0),
  };
  assert.ok(validGrid(cfg));
  for (const bad of [{ fill: 9 }, { slots: [0, 8] }, { points: [Infinity] }, { heat: 3 }, { tune: 5 }])
    assert.ok(!validGrid({ ...cfg, ...bad }));
  const g = new Grid(cfg);
  assert.equal(new Set(g.runs.map((r) => r.player.slot)).size, 8);
  while (!g.done) {
    g.step([driver(g.runs[0], -0.3), driver(g.runs[1], 0.3)]);
    if (g.tick === 500) {
      const copy = new Grid(cfg);
      assert.ok(copy.restore(g.pack()));
      assert.deepEqual(copy.pack(), g.pack());
    }
  }
  assert.ok(g.runs.every((r) => r.player.finish !== null));
  assert.equal(g.scores()[g.order()[0].slot], 10);
  assert.deepEqual(cfg.points, Array(8).fill(0));
});

test("career launches stay in lane and rivals face the direction of travel", () => {
  const race = new Run({ mode: "race" });
  race.route = careerTrack(0, 0);
  const lanes = race.rivals.map((p) => p.x);
  race.phase = "playing";
  for (let tick = 0; tick < 180; tick++) {
    const before = race.rivals.map((p) => p.lateralSpeed ?? 0);
    race.update(1 / 60, {});
    race.rivals.forEach((p, i) => {
      if (tick < 80) assert.equal(p.x, lanes[i]);
      assert.ok(Math.abs(p.lateralSpeed - before[i]) <= 8 / 60 + 1e-8);
      assert.ok(Math.abs(Math.atan2((p.x - p.prevX) * 7, p.z - p.prevZ) - p.headingError) < 1e-8);
    });
  }
  assert.ok(race.rivals.some((p, i) => Math.abs(p.x - lanes[i]) > 0.1));
});

test("room CPUs launch along the starting straight on all 20 tracks", () => {
  for (let track = 0; track < 20; track++) {
    const g = new Grid({ track, slots: [0, 1], laps: 1, spec: track % 3, tune: 3, fill: 8, contact: 1 });
    const lanes = g.runs.map((r) => r.player.x);
    for (let tick = 0; tick < 260; tick++) g.step([{ throttle: true }, { throttle: true }]);
    g.runs.forEach((r, i) => {
      if (r.bot) assert.ok(Math.abs(lanes[i] - r.player.x) * 7 < 0.02);
    });
  }
});
