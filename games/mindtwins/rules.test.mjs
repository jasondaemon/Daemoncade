import test from "node:test";
import assert from "node:assert/strict";
import { deck } from "./deck.mjs?v=1";
import {
  create,
  draw,
  submit,
  reveal,
  uncover,
  score,
  merge,
  visible,
  valid,
  similar,
  leaders,
} from "./rules.mjs";
const seats = [0, 2, 3, 5];
test("Balanced decks without repeated cards", () => {
  assert.equal(deck.length, 1570);
  assert.equal(new Set(deck.map((c) => c.side + c.word)).size, 1570);
  for (const level of ["Family", "Standard", "Challenging"]) {
    const s = create(seats, { level }),
      pool = deck.filter((c) => c.level === level);
    assert.equal(pool.filter((c) => c.side === "left").length, pool.length / 2);
    for (const c of pool) draw(s, () => 0);
    assert.equal(new Set(s.used).size, pool.length);
    const last = s.card;
    draw(s);
    assert.notEqual(s.card, last);
  }
});
test("Only current seats can lock once. Each reveal releases just one answer", () => {
  const s = create(seats);
  draw(s);
  for (const x of [null, [1, "<img>"], [1, "two words"], [1, "a\u200db"], [0, "fish"], [1, {}]])
    assert.equal(submit(s, 0, x), false);
  assert.equal(submit(s, 1, [1, "fish"]), false);
  assert(submit(s, 5, [1, "secret"]));
  assert(!submit(s, 5, [1, "different"]));
  assert(!JSON.stringify(visible(s)).includes("secret"));
  for (const i of [0, 2, 3]) submit(s, i, [1, "boat"]);
  for (let n = 1; n < 4; n++) {
    const v = visible(s);
    assert(valid(v, seats));
    assert.equal(v.answers.length, n);
    assert(!JSON.stringify(v).includes("secret"));
    uncover(s);
  }
  assert.equal(visible(s).answers[3].word, "secret");
  assert.deepEqual(visible(s).points, [1, 1, 1, 0]);
});
test("Typo corrections, passes, new partners and shared win", () => {
  const s = create(seats, { goal: 15, reveal: "Together" });
  function round(words) {
    draw(s);
    words.forEach((w, i) => submit(s, seats[i], [s.round, w]));
    reveal(s);
  }
  round(["Lemon", "leomn", "bye"]);
  assert(similar("lemon", "leomn"));
  assert.deepEqual(visible(s).points, [0, 0, 0, 0]);
  merge(s, 0, 2);
  score(s);
  score(s);
  assert.deepEqual(s.delta, [4, 4, 0, 0]);
  round(["blue", "BLUE!", "blue", "blue"]);
  score(s);
  round(["yes", "No", "yes", "no"]);
  score(s);
  assert.deepEqual(s.delta, [5, 5, 4, 4]);
  for (let i = 0; i < 2; i++) {
    round(["snow-ball", "Snowball"]);
    score(s);
  }
  assert.equal(s.phase, "done");
  assert.deepEqual(leaders(s.stats), [0, 2]);
});
test("12 seats fit the relay after a full-table match", () => {
  const ids = Array.from({ length: 12 }, (_, i) => i),
    s = create(ids, { reveal: "Together", side: "right" });
  draw(s);
  assert.equal(deck[s.card].side, "right");
  for (const i of ids) submit(s, i, [1, "pancakes"]);
  score(s);
  assert(s.stats.every((p) => p.score === 1));
  assert(Buffer.byteLength(JSON.stringify(visible(s))) < 16384);
});
