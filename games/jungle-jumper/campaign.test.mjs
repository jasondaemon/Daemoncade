import test from "node:test";
import assert from "node:assert/strict";
import { run, tick, STEP, countRelics } from "./wilds.js";
import { journal, checkpoint, complete, total } from "./journal.js";
import { trails } from "./trails.js";

function traverse(level, camp = 2) {
  const s = run("expedition", { camp }, level),
    { ground, snakes, bloom, vine } = s.trail;
  const jumps = ground
    .slice(0, -1)
    .filter(([, b, , k]) => k !== "spring" && b !== bloom)
    .map(([, b, , k]) => b - (k === "wind" ? 1.4 : 1))
    .concat(snakes.map((x) => x - 2.55))
    .filter((x) => x >= camp)
    .sort((a, b) => a - b);
  let jump = false;
  for (let i = 0; i < 60 / STEP && s.status === "play" && !s.falls; i++) {
    const press = s.standing && s.x >= jumps[0];
    if (press) {
      jump = true;
      jumps.shift();
    } else if (s.standing || (s.swing && s.x > vine + 3)) jump = false;
    tick(s, { dir: 1, jump, press, action: s.x >= bloom - 3 });
  }
  return s;
}
for (let i = 1; i < trails.length; i++) {
  test(trails[i].name + " can be completed from each flag", () => {
    for (const camp of trails[i].camps) {
      const s = traverse(i, camp);
      assert.equal(s.status, "won", camp + " stopped at " + s.x);
      if (camp === 2) assert.equal(countRelics(s), 3);
    }
  });
}
test("a cracked shelf gives way, then returns on respawn", () => {
  const s = run("expedition", {}, 2);
  while (s.x < 8) tick(s, { dir: 1 });
  tick(s, { dir: 1, jump: true, press: true });
  for (let i = 0; i < 3.5 / STEP; i++) tick(s, { dir: i < 100 ? 1 : 0, jump: i < 110 });
  assert.equal(s.falls, 1);
  assert.equal(s.cracks.size, 0);
  assert.equal(s.x, 2);
});
test("legacy saves, independent checkpoints, completion and replay survive reload", () => {
  const old = { camp: 44, found: [0, 2, 3] };
  let book = journal(null, old);
  assert.equal(book.saves[0].camp, 44);
  const first = run();
  first.status = "won";
  first.falls = 1;
  complete(book, first);
  assert.equal(book.frontier, 1);
  const second = run("expedition", { camp: 62 }, 1);
  second.falls = 2;
  second.ammo = 1;
  second.charge = 2;
  second.out.add(second.trail.snakes[0]);
  checkpoint(book, second);
  checkpoint(book, run());
  book = journal(JSON.parse(JSON.stringify(book)), old);
  assert.equal(book.saves[1].camp, 62);
  assert.equal(book.saves[1].falls, 2);
  const resumed = run("expedition", book.saves[1], 1);
  assert.equal(resumed.ammo, 1);
  assert.equal(resumed.charge, 2);
  assert.deepEqual(resumed.out, second.out);
  assert.equal(book.entries[0].clean, false);
  for (let i = 1; i < trails.length; i++) {
    const clear = traverse(i);
    complete(book, clear);
    complete(book, clear);
    book = journal(JSON.parse(JSON.stringify(book)), old);
    assert.equal(book.frontier, Math.min(i + 1, 4));
    assert.equal(book.saves[i], null);
    assert.equal(total(book), 3 * i);
  }
  const best = book.entries[1].best;
  second.status = "won";
  complete(book, second);
  assert.ok(book.entries[1].clean);
  assert.equal(book.entries[1].best, best);
  assert.equal(total(book), 12);
});
