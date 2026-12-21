import test from "node:test";
import assert from "node:assert/strict";
import { run, score } from "./wilds.js";
import { journal } from "./journal.js";
import { arcadeResult, objective, nextGoal } from "./progress.js";

const bank = { points: 1000, relics: 2, lives: 3 };
test("Only a complete relic set earns a bonus for the next trail, capped at five", () => {
  for (const level of [1, 4]) {
    const s = run("arcade", {}, level);
    s.status = "won";
    s.lives = 2;
    assert.equal(arcadeResult(s, bank).lives, 2);
    s.trail.items.forEach((r, i) => {
      if (r.relic) s.found.add(i);
    });
    const result = arcadeResult(s, bank);
    assert.equal(result.next, level === 4 ? null : 2);
    assert.equal(result.lives, level === 4 ? 2 : 3);
    assert.equal(result.relics, 5);
    s.lives = 5;
    assert.equal(arcadeResult(s, bank).lives, 5);
  }
});
test("Timeout and last life preserve earlier points without credit for clearing the trail", () => {
  for (const lives of [0, 2]) {
    const s = run("arcade", {}, 1);
    s.status = "lost";
    s.elapsed = lives ? 110 : 10;
    s.lives = lives;
    s.found.add(0);
    const result = arcadeResult(s, bank);
    assert.equal(result.next, null);
    assert.equal(result.points, bank.points + score(s));
    assert.equal(result.cleared, 1);
    assert.equal(result.bonus, 0);
  }
});
test("Recommend the next trail, then missing relics, then flawless clears", () => {
  const b = journal();
  for (const [i, e] of b.entries.entries()) {
    assert.equal(nextGoal(b), i);
    e.best = 100;
  }
  for (const [i, e] of b.entries.entries()) {
    for (const [n, name] of ["Sun", "Tide", "Sky"].entries()) {
      assert.equal(nextGoal(b), i);
      assert.ok(objective(b, i).startsWith(name + " relic"));
      e.relics |= 1 << n;
    }
  }
  for (const [i, e] of b.entries.entries()) {
    assert.equal(nextGoal(b), i);
    assert.match(objective(b, i), /without falling/);
    e.clean = true;
  }
});
