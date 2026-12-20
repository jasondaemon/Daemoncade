import test from "node:test";
import assert from "node:assert/strict";
import { drawBag, normalize, puzzle, validBoard, finished, misses } from "./rules.mjs";

test("each bag supplies 120 distinct, solvable puzzles", () => {
  const next = drawBag();
  for (let batch = 0; batch < 2; batch++) {
    const seen = new Set();
    for (let i = 0; i < 120; i++) {
      const [answer, theme] = next();
      assert.equal(answer, normalize(answer));
      seen.add(answer);
      let board = puzzle(answer, theme);
      assert.ok(validBoard(board));
      for (const key of new Set(answer.match(/[A-Z]/g))) {
        const after = puzzle(answer, theme, board[1] + key);
        assert.ok(validBoard(after, board, key));
        board = after;
      }
      assert.ok(finished(board));
      assert.equal(misses(board), 0);
    }
    assert.equal(seen.size, 120);
  }
});
test("normalizes phrases and shows punctuation without leaking letters", () => {
  const answer = normalize("  Don’t   re-enter ");
  assert.equal(answer, "DON'T RE-ENTER");
  assert.equal(puzzle(answer, "Custom", "E")[0], "___'_ _E-E__E_");
  for (const bad of [
    "",
    null,
    3,
    {},
    ["a"],
    "a".repeat(49),
    "🎉",
    "a\nb",
    "<script>",
    "---",
    "a--b",
    "4 words",
    "___",
    "x\u202ey",
  ])
    assert.equal(normalize(bad), null);
});
test("sixth miss reveals the phrase, never earlier", () => {
  let board = puzzle("ICE CREAM", "Food");
  for (const k of "BDFGJK") {
    const after = puzzle("ICE CREAM", "Food", board[1] + k);
    assert.ok(validBoard(after, board, k));
    assert.equal(finished(after), k === "K");
    board = after;
  }
  assert.deepEqual(board, ["ICE CREAM", "BDFGJK", "Food"]);
});
test("reject forged guesses, changed categories, rewritten masks and malformed frames", () => {
  const prior = puzzle("BEE", "Animals", "E");
  for (const bad of [
    null,
    {},
    [1, 2, 3],
    ["BEE", "EB", "Animals"],
    ["___", "EX", "Animals"],
    ["_EE", "EE", "Animals"],
    ["_EE", "EX", "Food"],
    ["_EE", "EX", "Animals", "extra"],
    ["XEE", "EXZ", "Animals"],
    ["XEE", "EX", "<img>"],
    ["___", "ABCDEF", "Animals"],
    ["A", "AB", "Animals"],
    ["A", "BCDEFGH", "Animals"],
    ["A".repeat(49), "A", "Animals"],
  ])
    assert.equal(validBoard(bad, prior, "X"), false);
  assert.ok(validBoard(["_EE", "EX", "Animals"], prior, "X"));
});
