import { test } from "node:test";
import assert from "node:assert/strict";
import { Creek, cast, crew, modes } from "./moderator.mjs";
const start = (n = 6, safe = false, mode = "Classic", extras = []) => {
  const c = new Creek(Array.from({ length: n }, (_, i) => i));
  assert(c.command(0, [1, "start", [mode, 90, safe, false, extras]]));
  return c;
};
function lock(c, choose = () => -1) {
  const seq = c.serial;
  for (const i of c.eligible()) assert(c.command(i, [seq, "lock", choose(i)]));
}
test("Moderated privacy, deadlines, role authority and replay guard", () => {
  const c = start();
  const m = c.ids.find((i) => crew(c.roles[i])),
    t = c.ids.find((i) => i !== m);
  assert(!c.command(t, [2, "lock", m]));
  lock(c);
  assert(!c.command(m, [2, "lock", t]));
  assert(!c.command(m, [3, "lock", m]));
  assert(c.command(m, [3, "lock", t]));
  assert(!c.command(m, [3, "lock", t]));
  for (const i of c.ids) {
    const v = c.view(i);
    assert.deepEqual(v.roles, {});
    assert.equal(v.waiting, null);
    if (i !== m) {
      assert.deepEqual(v.suspects, []);
      assert.deepEqual(v.team, []);
    }
  }
  c.pause(true);
  assert(!c.tick(c.until + 1000));
  c.pause(false);
  assert(c.tick(c.until));
  assert(!("secrets" in c.view(0).history[0]));
  assert.equal(c.alive.length, 5);
  assert(!c.command(1, [c.serial, "next", 0]));
});
test("Protection, investigation, runoff and rematch", () => {
  const c = start();
  c.roles = ["Doctor", "Mafia", "Neighbor", "Neighbor", "Detective", "Neighbor"];
  lock(c);
  lock(c, (i) => (i === 4 ? 1 : 2));
  assert.equal(c.alive.length, 6);
  assert(c.history[0].saved);
  assert.equal(c.view(4).notes[0][2], "Mafia");
  assert.deepEqual(c.view(0).notes, []);
  c.next();
  c.next();
  lock(c, (i) => (i < 2 ? 1 - i : -1));
  assert.equal(c.phase, "tie");
  c.next();
  lock(c, (i) => (i === 1 ? -1 : 1));
  assert.equal(c.win, "Town");
  assert.equal(c.view(0).roles[1], "Mafia");
  for (const i of c.ids) c.command(i, [c.serial, "again", 0]);
  assert.equal(c.round, 2);
  assert.equal(c.phase, "setup");
  assert.deepEqual(c.history, []);
});
test("All presets terminate even on repeated pass, custom oversized decks rejected", () => {
  for (let n = 5; n <= 12; n++)
    for (const mode of modes) {
      assert.equal(cast(n, mode).length, n);
      const c = start(n, true, mode);
      for (let steps = 0; steps < 100 && c.phase !== "done"; steps++)
        c.eligible().length && ["night", "vote", "deal"].includes(c.phase) ? lock(c) : c.next();
      assert.equal(c.win, "Draw");
    }
  const c = new Creek([0, 1, 2, 3, 4]);
  assert(!c.command(0, [1, "start", ["Custom", 90, true, true, ["Mayor", "Medium", "Bodyguard"]]]));
});
