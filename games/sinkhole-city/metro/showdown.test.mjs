import test from "node:test";
import assert from "node:assert/strict";
import { Showdown, dailyConfig, validConfig } from "./showdown.js";
import { snapshot, applySnapshot, restoreRun, saveRun } from "./wire.js";
const config = (overrides = {}) => ({ ...dailyConfig(new Date("2026-01-01T14:00Z")), ...overrides });
const tick = (r, t, cmd = []) => {
  for (let i = 0; i < t && !r.done; i++) r.step(1 / 60, cmd);
};
test("shared UTC layout and equal starting supplies", () => {
  const c = config();
  assert.deepEqual(c, dailyConfig(new Date("2026-01-01T23:59Z")));
  assert.ok(!validConfig({ ...c, teams: [0, 0, 0, 1] }));
  assert.ok(!validConfig({ ...c, seconds: Infinity }));
  for (const world of ["metro", "basecamp"]) {
    const a = new Showdown({ ...c, world }, 2),
      b = new Showdown({ ...c, world }, 2);
    assert.deepEqual(a.origins, b.origins);
    const scores = a.actors.map((h) =>
      a.objects
        .filter((o) => o.starter && Math.hypot(o.x - h.player.x, o.z - h.player.z) < 7)
        .map((o) => o.score),
    );
    assert.equal(scores[0].length, 6);
    assert.ok(scores.every((v) => v.join() === scores[0].join()));
  }
});
test("predator protects teammates, transfers points once and respawns safely", () => {
  const r = new Showdown(config({ mode: "team", predator: true }), 4),
    [a, b, c] = r.actors;
  b.score = c.score = 1000;
  a.player.radius = 4;
  a.player.area = 16;
  for (const rival of [b, c]) Object.assign(rival.player, { x: a.player.x, z: a.player.z });
  r.tag(a, c);
  assert.equal(c.score, 1000);
  r.tag(a, b);
  r.tag(a, b);
  assert.equal(b.score, 880);
  assert.equal(a.score, 120);
  assert.equal(a.tags, 1);
  tick(r, 110);
  assert.equal(b.out, 0);
  assert.ok(b.shield > 4);
  assert.equal(r.outcome(0), r.outcome(2));
});
test("sparse snapshots restore a guest after missed frames and reject bad payloads", () => {
  const c = config({ world: "metro" }),
    a = new Showdown(c, 2),
    b = new Showdown(c, 2);
  tick(a, 900);
  const p = snapshot(a);
  assert.ok(JSON.stringify(p).length < 12000);
  assert.equal(applySnapshot(b, { ...p, poses: p.poses + "a" }), false);
  assert.equal(applySnapshot(b, { ...p, actors: [] }), false);
  assert.ok(applySnapshot(b, p));
  assert.equal(b.tick, a.tick);
  assert.deepEqual(b.standings(), a.standings());
  assert.deepEqual(
    b.objects.map((o) => o.phase === "consumed"),
    a.objects.map((o) => o.phase === "consumed"),
  );
  const restored = new Showdown(c, 2);
  restoreRun(restored, JSON.parse(JSON.stringify(saveRun(a))));
  assert.deepEqual(snapshot(restored), p);
  tick(restored, 120);
  assert.equal(restored.tick, 1020);
});
test("one object pays once, including when its competitors tie", () => {
  const r = new Showdown(config({ bots: false }), 2),
    [a, b] = r.actors;
  Object.assign(b.player, a.player);
  const prop = r.objects.find((o) => o.starter);
  r.objects = [prop];
  Object.assign(prop, { x: a.player.x, z: a.player.z });
  tick(r, 90, [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ]);
  assert.equal(a.eaten + b.eaten, 1);
  b.score = a.score;
  assert.equal(r.outcome(0), "draw");
});
test("full matches replenish competitive districts and allow a shared win", () => {
  for (const world of ["metro", "basecamp"]) {
    const r = new Showdown(config({ world }), 2);
    tick(r, 5400);
    assert.equal(r.time, 90);
    assert.ok(r.done);
    assert.ok(r.actors.reduce((s, a) => s + a.eaten, 0) > r.total);
    const team = new Showdown(config({ mode: "coop", world, seconds: 120 }), 2);
    tick(team, 7200);
    assert.ok(team.won, world + " left " + team.remaining);
    assert.equal(team.outcome(1), "win");
  }
});
