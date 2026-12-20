import test from "node:test";
import assert from "node:assert/strict";
import { Referee, artist, canGuess, total, winner, goal, validState, validTeams, split } from "./rules.mjs";
import { deck, correct, cleanGuess } from "./deck.mjs";
import { Paper, encodePaper, decodePaper } from "./ink.mjs";

const slots = (n) => Array.from({ length: n }, (_, i) => i);
test("every size has fair turns, every artist gets to draw, no repeats", () => {
  for (let n = 2; n <= 12; n++) {
    const r = new Referee(slots(n)),
      s = r.s;
    s.cycles = 3;
    assert.ok(validTeams(s.groups, slots(n)));
    assert.ok(validState(s, slots(n)));
    assert.ok(r.start());
    const seen = new Set(),
      artists = new Set();
    for (let i = 0; i < total(s); i++) {
      const who = artist(s);
      artists.add(who);
      for (const p of r.choices) {
        assert.ok(deck[p]);
        assert.ok(!seen.has(p));
        seen.add(p);
      }
      assert.ok(r.act(who, [i, "pick", 0]));
      assert.equal(s.word, "");
      assert.ok(!canGuess(s, who));
      assert.ok(validState(s, slots(n)));
      assert.ok(r.act(who, [i, "give", 0]));
      assert.ok(r.act(0, [i, "next", 0]));
    }
    assert.equal(s.phase, "done");
    assert.equal(artists.size, n);
    assert.equal(winner(s), n < 4 ? 0 : -1);
  }
});
test("manual teams require every connected seat exactly once and two per side", () => {
  const ids = [0, 2, 7, 11];
  assert.ok(
    validTeams(
      [
        [0, 7],
        [2, 11],
      ],
      ids,
    ),
  );
  for (const g of [
    [[0], [2, 7, 11]],
    [
      [0, 2],
      [0, 7],
    ],
    [
      [0, 2],
      [7, 8],
    ],
    [[0], [2]],
  ])
    assert.ok(!validTeams(g, ids));
  assert.equal(split(slots(9))[0].length, 5);
});
test("only an artist chooses and only the correct team can guess or steal", () => {
  const r = new Referee(slots(4)),
    s = r.s;
  s.groups = [
    [0, 1],
    [2, 3],
  ];
  r.start();
  assert.ok(!r.act(2, [0, "pick", 1]));
  assert.ok(r.act(0, [0, "pick", 1]));
  const a = deck[r.answer].word;
  assert.ok(!r.act(0, [0, "guess", a]));
  assert.ok(!r.act(2, [0, "guess", a]));
  assert.ok(!r.act(2, [0, "give", 0]));
  assert.ok(!r.act(2, [0, "pass", 0]));
  assert.ok(!r.act(1, [0, "guess", "<img>"]));
  assert.ok(r.act(1, [0, "guess", "maybe"], 0));
  assert.ok(!r.act(1, [0, "guess", a], 10));
  r.tick(60);
  assert.equal(s.phase, "steal");
  assert.equal(s.left, 12);
  assert.ok(!r.act(1, [0, "guess", a], 500));
  assert.ok(r.act(2, [0, "guess", a]));
  assert.deepEqual(s.score, [0, 1]);
  assert.equal(s.word, a);
  assert.ok(!r.act(3, [0, "guess", a]));
  assert.ok(!r.act(1, [0, "next", 0]));
  r.act(0, [0, "next", 0]);
  assert.ok(!r.act(2, [0, "pick", 1]));
  r.act(2, [1, "pick", 1]);
  r.act(3, [1, "guess", deck[r.answer].word]);
  assert.deepEqual(s.score, [0, 4]);
});
test("coop has no steal and uses a shared goal", () => {
  const r = new Referee(slots(2));
  r.start();
  assert.equal(goal(r.s), 3);
  r.act(artist(r.s), [0, "pick", 1]);
  r.tick(61);
  assert.equal(r.s.phase, "reveal");
  assert.equal(r.s.award, 0);
});
test("guesses accept aliases, reject markup and tolerate spacing", () => {
  const id = deck.findIndex((p) => p.word === "dog");
  assert.ok(correct(id, "PUPPY"));
  assert.ok(
    correct(
      deck.findIndex((p) => p.word === "ice cream"),
      "Ice-Cream",
    ),
  );
  assert.equal(cleanGuess("a".repeat(49)), "");
  assert.equal(cleanGuess("<svg>"), "");
});
test("paper is bounded and round-specific, resets and rejects malformed strokes", () => {
  const p = new Paper();
  for (const data of [[-1, 9], [24, 1], [0, 720000], [0, -1], [1, 1.1], [0, "x"], [1], Array(124).fill(1)])
    assert.ok(!p.apply(data));
  assert.ok(p.apply([0, 0, 2]));
  p.apply([-1, 4]);
  p.apply([1, 8]);
  p.apply([-2]);
  assert.deepEqual(p.lines, [[0, 0, 2, 4]]);
  const packet = encodePaper(p, 42, 3);
  assert.deepEqual(decodePaper(packet, 42, 3), p);
  assert.equal(decodePaper(packet, 43, 3), null);
  assert.equal(decodePaper(packet, 42, 4), null);
  assert.equal(decodePaper(packet.slice(0, -1), 42, 3), null);
  while (p.apply([2, 3, 4, 5, 6])) {}
  assert.ok(encodePaper(p, 1, 1).length < 32768);
  p.apply([-3]);
  assert.equal(p.count, 0);
});

test("optional one-letter tolerance handles slips and protects short and competing answers", () => {
  const match = (word, guess) =>
    correct(
      deck.findIndex((p) => p.word === word),
      guess,
      true,
    );
  for (const guess of ["elefantt", "elphnt", "<elephant>"]) assert.equal(match("elephant", guess), false);
  for (const guess of ["elephnt", "elephantt", "elephxnt", "elephnat", "elpehant", "elephan", "lephant"])
    assert.ok(match("elephant", guess), guess);
  assert.ok(match("ice cream", "Ice-Craem"));
  assert.ok(match("dog", "puupy"));
  assert.equal(match("cat", "bat"), false);
  assert.equal(match("cat", "cta"), false);
  assert.equal(match("house", "mouse"), false);
  assert.equal(
    correct(
      deck.findIndex((p) => p.word === "elephant"),
      "elephnt",
      false,
    ),
    false,
  );
});
test("the referee uses the host's chosen tolerance for scoring", () => {
  for (const forgiving of [true, false]) {
    const r = new Referee([0, 1]);
    r.s.forgiving = forgiving;
    r.start();
    r.choices[0] = deck.findIndex((p) => p.word === "elephant");
    const player = artist(r.s);
    r.act(player, [0, "pick", 0]);
    r.act(1 - player, [0, "guess", "elephnat"]);
    assert.equal(r.s.phase, forgiving ? "reveal" : "draw");
    assert.equal(r.s.score[0], forgiving ? 2 : 0);
  }
});

test("spoken play rejects typing, wrong judges and late awards from before the steal", () => {
  const r = new Referee(slots(4));
  Object.assign(r.s, {
    groups: [
      [1, 2],
      [0, 3],
    ],
    mode: "spoken",
    pack: "movies",
  });
  assert.ok(r.start());
  r.act(1, [0, "pick", 1]);
  assert.match(r.s.category, /Movie · \d+ word/);
  assert.ok(!r.act(2, [0, "guess", deck[r.answer].word]));
  assert.ok(!r.act(2, [0, "give", "draw"]));
  r.tick(60);
  assert.ok(!r.act(1, [0, "give", "draw"]));
  assert.ok(r.act(1, [0, "give", "steal"]));
  assert.deepEqual(r.s.score, [0, 1]);
  assert.ok(!validState({ ...r.s, pack: "other" }, slots(4)));
  assert.ok(!validState({ ...r.s, mode: 5 }, slots(4)));
});

test("one device can advance even when the first player was removed", () => {
  const r = new Referee([2, 3], true);
  r.start();
  const who = artist(r.s);
  assert.ok(r.act(who, [0, "pick", 0]));
  assert.ok(r.act(who, [0, "give", "draw"]));
  assert.ok(r.act(who, [0, "next", 0]));
  assert.equal(r.s.index, 1);
});

test("all packs support the longest match, with two fresh playable clues per turn", () => {
  for (const pack of ["classic", "phrases", "movies", "mix"]) {
    const r = new Referee(slots(12));
    Object.assign(r.s, { groups: [slots(10), [10, 11]], cycles: 3, pack });
    r.start();
    const seen = new Set();
    for (let i = 0; i < 60; i++) {
      for (const id of r.choices) {
        const p = deck[id];
        assert.ok(pack === "mix" || p.pack === pack);
        assert.ok(!seen.has(p.word), p.word);
        seen.add(p.word);
        assert.ok(correct(id, p.word), p.word);
      }
      r.act(artist(r.s), [i, "pick", 1]);
      assert.ok(validState(r.s, slots(12)));
      r.tick(90);
      r.tick(12);
      r.act(0, [i, "next", 0]);
    }
    assert.equal(r.s.phase, "done");
  }
});

import {deal as resumeDeal} from './deck.mjs';
test('prompt deck checkpoint resumes the remaining clues without repeats',()=>{
 const first=resumeDeal(()=>.37,'mix');first();first();
 const restored=resumeDeal(()=>.91,'mix',first.checkpoint());
 for(let i=0;i<12;i++)assert.deepEqual(restored(),first());
 assert.throws(()=>resumeDeal(Math.random,'classic',[[999999],[]]));
});
