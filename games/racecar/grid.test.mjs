import { test } from "node:test";
import assert from "node:assert/strict";
import { Grid, validGrid, validDrive } from "./grid.js";
import { driver } from "./driving-test-helper.mjs";
import { SecretCode } from "./secret-code.js";

const config = { track: 0, laps: 1, spec: 0, slots: [0, 1, 2, 3] };
test("all twenty tracks have independent equal-spec cars and consistent checkpoint results", () => {
  for (let track = 0; track < 20; track++) {
    const grid = new Grid({ ...config, track, spec: track % 3 });
    for (const r of grid.runs) assert.equal(r.car.speed, grid.runs[0].car.speed);
    while (!grid.done) {
      grid.step(grid.runs.map((r, i) => driver(r, (i - 1.5) * 0.1, 0.73)));
      if (grid.tick === 230) {
        const copy = new Grid(grid.cfg);
        assert.equal(copy.restore(grid.pack()), true);
        assert.deepEqual(copy.pack(), grid.pack());
      }
    }
    assert.ok(
      grid.order().every((p) => p.finish !== null),
      "finish track " + track,
    );
    assert.equal(grid.order()[0].slot, grid.runs.find((r) => r.position === 1).player.slot);
  }
});
test("invalid settings, forged positions and invalid controls are rejected", () => {
  const grid = new Grid(config);
  assert.equal(validGrid({ ...config, slots: [0, 2, 2] }), false);
  assert.equal(validGrid({ ...config, track: 20 }), false);
  assert.equal(validDrive([0, true, false, false, false]), true);
  for (const a of [
    [Infinity, true, true, true, true],
    [0, 1, 2, 3, 4],
    [0, true],
  ])
    assert.equal(validDrive(a), false);
  const snap = grid.pack();
  const invalidImpact = grid.pack();
  invalidImpact[2][16] = 1.1;
  assert.equal(grid.restore(invalidImpact), false);
  snap[2][1] = 999999;
  assert.equal(grid.restore(snap), false);
  assert.equal(grid.runs[0].player.z, 0);
});
test("finish grace, timeout and no ghost collisions", () => {
  const g = new Grid(config);
  for (const r of g.runs) {
    r.phase = "playing";
    r.player.x = 0;
  }
  g.runs[0].player.z = g.runs[0].goal - 0.1;
  g.runs[0].player.speed = 32;
  g.step([]);
  assert.equal(g.limit, 1801);
  while (!g.done) g.step([]);
  assert.equal(g.order()[0].slot, 0);
  assert.equal(g.tick, 1801);
  assert.ok(g.runs.every((r) => !r.collisions));
});
test("nitro provides immediate thrust and steering assist settles a straight", () => {
  const g = new Grid(config);
  for (const r of g.runs) {
    r.phase = "playing";
    r.player.z = 2200;
    r.player.speed = 25;
    r.player.headingError = 0.1;
  }
  for (let i = 0; i < 30; i++) g.step([{ throttle: true, boost: true }, { throttle: true }]);
  assert.ok(g.runs[0].player.speed > g.runs[1].player.speed);
  assert.ok(g.runs[0].player.headingError < 0.06);
});
test("secret sequence still unlocks once and expires", () => {
  const code = new SecretCode();
  const keys = "arrowup arrowup arrowdown arrowdown arrowleft arrowright arrowleft arrowright b a".split(" ");
  assert.equal(keys.filter((k, i) => code.feed(k, i * 100)).length, 1);
  assert.equal(keys.filter((k, i) => code.feed(k, i * 6000)).length, 0);
});
test("clean drifts bank nitro on release, contact cancels the reward", () => {
  const g = new Grid(config);
  const r = g.runs[0];
  r.phase = "playing";
  r.player.speed = 24;
  for (let i = 0; i < 30; i++) g.step([{ drift: true, steer: -0.25, throttle: true }]);
  assert.ok(r.charge >= 3);
  const before = r.boost;
  g.step([]);
  assert.ok(r.boost >= before + 3);
  r.charge = 12;
  r.recovery = 0.4;
  g.step([]);
  assert.equal(r.charge, 0);
});

test("all multiplayer bodies share the same driving and collision physics", async () => {
  const { CARS } = await import("./garage.js");
  const { validModels } = await import("./grid.js");
  const cfg = { ...config, slots: [0, 5], contact: 1, tune: 3, spec: 1 };
  const models = Array(8).fill("metro");
  assert.equal(validModels(models), true);
  assert.equal(validModels([...models, "ufo"]), false);
  assert.equal(validModels([...models.slice(1), "unknown"]), false);
  const simulate = (id) => {
    models[5] = id;
    const g = new Grid(cfg, models);
    const [lead, rear] = g.runs;
    assert.equal(lead.rivals[0].carId, id);
    assert.equal(rear.player.carId, id);
    assert.equal(rear.car.id, "apex");
    assert.equal(!!rear.car.unlimitedNitro, false);
    assert.equal(!!rear.car.perfectGrip, false);
    for (const r of g.runs) {
      r.player.x = 0;
      r.phase = "playing";
    }
    g.tick = 181;
    lead.player.z = 4.1;
    rear.player.speed = 32;
    for (let i = 0; i < 240; i++) {
      g.step([
        { throttle: true },
        {
          throttle: true,
          boost: true,
          steer: i < 120 ? 0.14 : -0.1,
          drift: i > 80 && i < 130,
          brake: i > 200,
        },
      ]);
    }
    assert.ok(rear.collisions);
    return g.pack();
  };
  const standard = simulate("apex");
  for (const car of CARS) assert.deepEqual(simulate(car.id), standard, car.name);
});
