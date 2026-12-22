import test from "node:test";
import assert from "node:assert/strict";
import { worlds } from "./kingdom.js";
import { themes, bars, scoreStep } from "./score.js";

test("Each world has an original opening, eight distinct sections and a continuous 64-bar score", () => {
  assert.equal(themes.length, worlds.length);
  const openings = new Set();
  for (const [world, theme] of themes.entries()) {
    assert.equal(theme.rows.length, 4);
    for (const row of theme.rows) assert.match(row, /^[1-7]{4}( [1-9abc.]{8}){4}$/);
    const parts = [];
    for (const chase of [false, true]) {
      let elapsed = 0;
      for (let pulse = 0; pulse < bars * 8; pulse++) {
        const notes = [];
        const time = scoreStep(world, pulse, chase, (type, hz, duration, gain, delay = 0) => {
          assert.ok(type === "shaker" || (hz > 30 && hz < 2400));
          assert.ok(duration > 0 && duration < 1.5 && gain > 0 && gain <= 0.1 && delay >= 0);
          notes.push([type, hz, duration, gain, delay]);
        });
        assert.ok(time > 0.105 && time < 0.4);
        elapsed += time;
        if (!chase) {
          if (pulse % 64 === 0) parts.push([]);
          parts.at(-1).push(notes);
        }
      }
      const expected = (bars * 240) / theme.bpm / (chase ? 1.19 : 1);
      assert.ok(Math.abs(elapsed - expected) < 1e-8);
      if (!chase) assert.ok(elapsed > 105);
    }
    assert.equal(new Set(parts.map((p) => JSON.stringify(p))).size, 8);
    openings.add(JSON.stringify(parts[0]));
  }
  assert.equal(openings.size, worlds.length);
});
