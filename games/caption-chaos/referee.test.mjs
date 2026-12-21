import { test } from "node:test";
import assert from "node:assert/strict";
import { Captions, clean, modes, sceneCount } from "./referee.mjs";
function begin(n = 3, mode = "Chaos", rounds = 5) {
  const c = new Captions(Array.from({ length: n }, (_, i) => i));
  assert(c.command(0, [c.serial, "start", [mode, rounds, 60]]));
  return c;
}
function next(c) {
  assert(c.command(0, [c.serial, "next", 0]));
}
function write(c) {
  for (const id of c.ids) assert(c.command(id, [c.serial, "write", "Funny " + id]));
  while (c.phase === "show") next(c);
}
test("No authors or ballots during the reveal. No self votes, spoofed seats or late edits", () => {
  const c = begin();
  const serial = c.serial;
  assert(!c.command(8, [serial, "write", "Hello"]));
  assert(!c.command(1, [serial, "close", 0]));
  assert(c.command(1, [serial, "write", "orange"]));
  assert(!JSON.stringify(c.view(0)).includes("orange"));
  assert(!c.command(1, [serial, "write", "banana"]));
  assert(c.command(0, [serial, "write", "green"]));
  assert(c.command(2, [serial, "write", "peach"]));
  assert(!c.command(2, [serial, "write", "again"]));
  while (c.phase === "show") {
    const v = c.view(0);
    assert.equal(v.cards.length, 1);
    assert.equal(v.own, -1);
    assert.deepEqual(v.results, []);
    next(c);
  }
  assert(!c.command(0, [c.serial, "vote", c.view(0).own]));
  assert(!c.command(0, [c.serial, "vote", 0.5]));
  assert(c.command(1, [c.serial, "vote", c.view(0).own]));
  assert(!c.command(1, [c.serial, "vote", c.view(2).own]));
  assert.deepEqual(c.view(0).results, []);
  assert(c.command(0, [c.serial, "close", null]));
  assert.equal(c.stats[0].score, 200);
});
test("Each vote, tie, sweep, finale double and rematch", () => {
  const c = begin();
  const used = new Set();
  for (let j = 1; j <= 5; j++) {
    used.add(c.art);
    write(c);
    for (const id of c.ids)
      assert(c.command(id, [c.serial, "vote", c.view(j === 1 ? (id + 1) % 3 : id ? 0 : 1).own]));
    assert.equal(c.results[0].points, j === 1 ? 200 : j === 5 ? 1100 : 550);
    assert.equal(c.gallery.at(-1).winners.length, j === 1 ? 3 : 1);
    next(c);
  }
  assert.equal(c.phase, "done");
  assert.equal(c.stats[0].score, 2950);
  assert.equal(c.stats[0].sweeps, 4);
  assert.equal(used.size, 5);
  for (const id of c.ids) c.command(id, [c.serial, "again", 0]);
  assert.equal(c.phase, "setup");
  assert.equal(c.stats[0].score, 0);
  assert.equal(c.gallery.length, 0);
  assert(!c.deck.some((i) => used.has(i)));
});
test("Timeout, paused clock, single response and passes", () => {
  const c = begin();
  c.pause(true);
  assert(!c.tick(c.until + 50));
  c.pause(false);
  assert(c.tick(c.until));
  assert.equal(c.phase, "scores");
  next(c);
  c.command(0, [c.serial, "write", "one"]);
  c.tick(c.until);
  next(c);
  assert.equal(c.phase, "scores");
  next(c);
  write(c);
  c.tick(c.until);
  assert.equal(c.phase, "scores");
  assert.equal(c.stats[0].score, 0);
});
test("Full room, all formats, no duplicate artwork, untrusted input", () => {
  for (const x of ["   ", "\n", "\u202eHi", "x".repeat(141), {}, null]) assert(!clean(x));
  for (const mode of modes) {
    const c = begin(12, mode, 12),
      seen = new Set(),
      formats = new Set();
    for (let i = 0; i < 12; i++) {
      assert(c.art >= 0 && c.art < sceneCount);
      seen.add(c.art);
      formats.add(c.format);
      write(c);
      for (const id of c.ids) c.command(id, [c.serial, "vote", c.view((id + 1) % 12).own]);
      next(c);
    }
    assert.equal(seen.size, 12);
    assert.equal(formats.size, mode === "Chaos" ? 4 : 1);
    assert.equal(c.phase, "done");
  }
});
