import { test } from "node:test";
import assert from "node:assert/strict";
import { Board, sizes } from "./rules.mjs";

test("all sizes map adjacent dots to distinct edges in either direction", () => {
  for (const n of sizes) {
    const board = new Board(n),
      ids = new Set();
    const count = (n + 1) ** 2;
    for (let i = 0; i < count; i++)
      for (let j = 0; j < count; j++) {
        const x = Math.abs((i % (n + 1)) - (j % (n + 1))),
          y = Math.abs(Math.floor(i / (n + 1)) - Math.floor(j / (n + 1)));
        const id = board.between(i, j);
        if (x + y !== 1) assert.equal(id, -1);
        else {
          assert.equal(id, board.between(j, i));
          assert.ok(id >= 0 && id < board.edges.length);
          ids.add(id);
        }
      }
    assert.equal(ids.size, 2 * n * (n + 1));
  }
});
test("one shared edge captures both boxes, retaining the turn", () => {
  for (const n of sizes) {
    const b = new Board(n);
    for (const id of [0, 1, n, n + 1, b.half, b.half + 2]) assert.ok(b.play(id));
    assert.equal(b.computer(), b.half + 1);
    assert.ok(b.play(b.half + 1));
    assert.equal(b.turn, 0);
    assert.equal(b.gain, 2);
    assert.deepEqual(b.score, [2, 0]);
    assert.deepEqual(b.boxes.slice(0, 2), [0, 0]);
    assert.ok(b.play(2));
    assert.equal(b.turn, 1);
  }
});
test("invalid sizes, duplicate edges and malformed commands cannot affect play", () => {
  for (const n of [2, 6, 4.1, "4", null]) assert.throws(() => new Board(n));
  const b = new Board(4);
  b.play(0);
  const before = JSON.stringify(b);
  for (const id of [0, -1, 40, "1", null, 1.1, Infinity, {}, []]) assert.equal(b.play(id), false);
  assert.equal(JSON.stringify(b), before);
});
test("complete matches count every box once and reject late moves", () => {
  for (const n of sizes)
    for (let offset = 0; offset < 20; offset++) {
      const b = new Board(n);
      for (let i = 0; i < b.edges.length; i++) {
        assert.equal(b.winner, null);
        const who = b.turn;
        assert.ok(b.play(b.computer(() => offset / 20)));
        assert.equal(b.turn, b.gain ? who : 1 - who);
        assert.equal(b.score[who], b.boxes.filter((x) => x === who).length);
      }
      const [a, c] = b.score;
      assert.equal(a + c, n * n);
      assert.equal(b.winner, a === c ? -1 : Number(c > a));
      assert.equal(b.play(0), false);
    }
});
