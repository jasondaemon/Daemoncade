import test from "node:test";
import assert from "node:assert/strict";
import { run, tick, STEP, countRelics, snapshot, score, camps } from "./wilds.js";

for (const cave of [false, true])
  for (const mode of ["expedition", "arcade"]) {
    test(mode + " full traversal via " + (cave ? "crystals" : "canopy"), () => {
      const s = run(mode);
      const jumps = [
        7.3,
        13.2,
        19,
        30.3,
        ...(cave ? [55, 62.8, 68.8, 72.3] : [48.6, 55.2, 61, 70.5]),
        93.3,
        100.2,
        107,
        112.4,
        129.2,
        137.2,
        145.7,
        154.4,
      ];
      let jump = false;
      for (let i = 0; i < 40 / STEP && s.status === "play"; i++) {
        const press = s.x >= jumps[0] && s.standing;
        if (press) {
          jump = true;
          jumps.shift();
        } else if (s.standing || (s.swing && s.x > 39)) jump = false;
        tick(s, { dir: 1, jump, press, action: s.x >= 83 && s.x < 83.1 });
      }
      assert.equal(s.status, "won", JSON.stringify(snapshot(s)) + " x=" + s.x);
      assert.equal(s.falls, 0);
      assert.equal(countRelics(s), cave ? 3 : 2);
      assert.equal(s.events.filter((e) => e === "grab").length, 1);
      assert.ok(s.events.includes("bloom") && s.events.includes("escape"));
      const final = score(s);
      tick(s, { dir: 1 });
      assert.equal(score(s), final);
    });
  }
test("timed mode loses on timeout or three falls", () => {
  for (const dir of [0, 1]) {
    const s = run("arcade");
    for (let i = 0; i < 111 / STEP; i++) tick(s, { dir });
    assert.equal(s.status, "lost");
    assert.equal(s.falls, dir ? 3 : 0);
  }
});
test("camp saves use known flags and distinct item indices", () => {
  assert.deepEqual(snapshot(run("expedition", { camp: 92, found: [-1, 1, 1, 999] })), {
    camp: 2,
    found: [1],
  });
  for (const camp of camps) {
    const s = run("expedition", { camp });
    for (let i = 0; i < 120; i++) tick(s, {});
    assert.equal(s.falls, 0);
    assert.equal(s.x, camp);
    assert.ok(s.standing);
  }
});
test("flood returns to a safe flag and can be retriggered", () => {
  const s = run("expedition", { camp: 124 });
  for (let i = 0; i < 5 / STEP; i++) tick(s, { dir: i < 40 ? 1 : 0 });
  assert.equal(s.falls, 1);
  assert.equal(s.x, 124);
  assert.equal(s.wait, 0);
  assert.equal(s.escape, false);
  for (let i = 0; i < 40; i++) tick(s, { dir: 1 });
  assert.ok(s.escape);
});

for (const mode of ["expedition", "arcade"]) {
  test(mode + " clears the respawn timer and accepts jumps after repeated falls", () => {
    const s = run(mode);
    for (let death = 1; death <= 2; death++) {
      for (let i = 0; i < 3 / STEP && s.falls < death; i++) tick(s, { dir: 1 });
      assert.equal(s.falls, death);
      assert.ok(s.wait > 0);
      for (let i = 0; i < 1 / STEP && s.wait > 0; i++) tick(s, {});
      assert.equal(s.wait, 0);
      assert.equal(s.x, s.camp);
      assert.ok(s.standing);
      tick(s, { press: true, jump: true });
      assert.ok(s.vy > 0);
      for (let i = 0; i < 1 / STEP; i++) tick(s, {});
    }
  });
}
