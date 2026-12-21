import test from "node:test";
import assert from "node:assert/strict";
import { levels, region, routes, course, remix } from "./kingdom.js";
import { passport, journey, saveFlag, settle, enter, seals, goal } from "./adventure.js";
import { run, tick, countRelics, STEP } from "./wilds.js";
import { steer } from "../../scripts/jungle-pilot.mjs";
function play(s) {
  for (let t = 0; t < 80 / STEP && !s.falls && s.status === "play"; t++) tick(s, steer(s));
  assert.equal(s.status, "won", s.trail.pattern + " from " + s.camp + " at " + s.x);
}
for (const [i, [name]] of levels.entries()) {
  test(name + " is reachable from every flag", () => {
    for (const [j, line] of routes(i).entries()) {
      const trail = course(region(i), line, j, j === routes(i).length - 1 && (i % 4 === 3 || i === 20), i);
      for (const camp of trail.camps) {
        const s = run("adventure", { camp }, region(i), trail);
        play(s);
        if (camp === 2) assert.equal(countRelics(s), 1);
      }
    }
  });
}
test("Every arch persists on reload, every seal can be recovered, the last idol opens the kingdom", () => {
  let b = passport();
  for (const [i] of levels.entries()) {
    assert.equal(goal(b), i);
    assert.equal(b.frontier, i);
    for (const [part] of routes(i).entries()) {
      const j = journey(b, "adventure", i);
      assert.equal(j.part, part);
      const s = enter(b, j);
      play(s);
      if (settle(b, j, s) === "gate") saveFlag(b, j, enter(b, j));
      b = passport(JSON.parse(JSON.stringify(b)));
    }
  }
  assert.equal(seals(b), 106);
  assert.ok(b.entries.every((r) => r.clean && r.best));
});
test("Daily routes are stable and timed modes leave story progress alone", () => {
  const b = passport(),
    before = JSON.stringify(b);
  for (const mode of ["daily", "rush", "arcade"]) {
    const j = journey(b, mode, 0, 20261221);
    let result;
    for (let i = 0; i < 6; i++) {
      const s = enter(b, j);
      assert.equal(s.trail.pattern, remix(j.seed + i * 571, s.level));
      for (let t = 0; t < 80 / STEP && s.status === "play"; t++) tick(s, steer(s));
      assert.equal(s.falls, 0, s.trail.pattern + " at " + s.x);
      result = settle(b, j, s);
      if (result === "end") break;
    }
    assert.equal(result, "end");
    assert.equal(j.part, mode === "rush" ? 1 : mode === "daily" ? 2 : 5);
    assert.equal(JSON.stringify(b), before);
  }
});
test("Returning with new gear preserves the original pickups and adds a chest", () => {
  const initial = course(0, "f", 0, false, 0, 0);
  const revisit = course(0, "f", 0, false, 0, 3);
  assert.deepEqual(revisit.items.slice(0, initial.items.length), initial.items);
  const chest = revisit.items.find((t) => t.cache);
  const s = run("adventure", {}, 0, revisit);
  s.x = chest.x;
  s.y = chest.y - 0.68;
  tick(s, {});
  assert.ok(s.events.includes("cache"));
  assert.equal(countRelics(s), 0);
});
test("A real fall and a partially collected section survive a reload", () => {
  const b = passport(),
    j = journey(b, "adventure"),
    s = enter(b, j);
  for (let t = 0; t < 3 / STEP && !s.falls; t++) tick(s, { dir: 1 });
  assert.equal(s.falls, 1);
  saveFlag(b, j, s);
  const restored = passport(JSON.parse(JSON.stringify(b)));
  const restarted = enter(restored, journey(restored, "adventure"));
  assert.equal(restarted.falls, 1);
  assert.deepEqual(restarted.found, s.found);
  assert.equal(restarted.x, s.camp);
});
