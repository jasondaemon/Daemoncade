import { test } from "node:test";
import assert from "node:assert/strict";
import { seed } from "./art.mjs";
import { neutral } from "./controls.mjs";
import { pack, unpack, validInput } from "./wire.mjs";
const slugs = [
  "paddle-duel",
  "spacefighter",
  "canyon-crawler",
  "chilopodophobia",
  "snake",
  "road-hopper",
  "missiles-away",
  "orbit-run",
];
const games = {};
function state(g, mode, level = 1) {
  const opts = { mode, level, points: "5", ramp: "On" };
  return { opts, stage: 1, age: 0, score: [0, 0], lives: 3, fx: [], done: false, ...g.make(opts, false) };
}
for (const slug of slugs) {
  const { default: g } = await import("../../" + slug + "/game.js");
  games[slug] = g;
  test(slug + " modes advance and remain bounded", (t) => {
    const rand = seed(412);
    t.mock.method(Math, "random", rand);
    for (const mode of [...Object.keys(g.modes), ...(g.online ? ["online"] : [])]) {
      const s = state(g, mode),
        inputs = [neutral(), neutral()];
      for (let j = 0; j < 4800 && !s.done; j++) {
        s.age++;
        for (const p of inputs) {
          if (j % 35 === 0) {
            p.x = rand() * g.W;
            p.y = rand() * g.H;
          }
          if (g.kind === "grid" && j % 12 === 0) p.queue.push([0, -1]);
          p.a = j % 61 === 0;
          p.b = j % 312 === 0;
        }
        g.tick(s, inputs);
        if (mode === "online" && j % 3 === 0) {
          const data = pack(slug, s);
          const decoded = unpack(slug, data, s.opts);
          assert.ok(decoded, "invalid frame at " + j);
          assert.deepEqual(decoded.score, s.score);
          assert.ok(JSON.stringify(data).length < 15000);
          if (j % 250 === 0) assert.doesNotThrow(() => g.tick(decoded, inputs));
        }
      }
      assert.ok(s.score.every(Number.isFinite));
      assert.ok(s.fx.length <= 10);
    }
  });
}
test("paddle edge returns and match point", () => {
  const g = games["paddle-duel"],
    s = state(g, "local"),
    input = [neutral(), neutral()];
  s.wait = 0;
  Object.assign(s.ball, { x: 26, y: s.pads[0] + 28, vx: -4, vy: 0 });
  g.tick(s, input);
  assert.ok(s.ball.vx > 0 && s.ball.vy > 1);
  assert.equal(s.rally, 1);
  s.ball.x = -8;
  s.ball.vx = -3;
  s.score[1] = 4;
  g.tick(s, input);
  assert.ok(s.done);
  assert.equal(s.score[1], 5);
});
test("room input rejects malformed moves and broken frames", () => {
  const g = games.spacefighter;
  assert.ok(validInput([0, 1, -1, 34, true, false], g));
  for (const v of [
    null,
    {},
    [1, 1, 1, 1, true, 1],
    [0, 0, Infinity, 2, false, false],
    [0, 0, 362, 1, false, false],
  ])
    assert.equal(validInput(v, g), false);
  const s = state(g, "online");
  s.foes[0].type = 42;
  assert.equal(unpack(g.slug, pack(g.slug, s), s.opts), null);
});
test("co-op awards only the pilot who hits the target", () => {
  const g = games.spacefighter,
    s = state(g, "online");
  const e = s.foes[0];
  s.shots = [{ x: e.x, y: e.y + 6, who: 1, vx: 0, vy: -6, rocket: true }];
  g.tick(s, [neutral(), neutral()]);
  assert.equal(s.score[0], 0);
  assert.ok(s.score[1] > 0);
});
test("snake ignores immediate reversal and respects solid walls", () => {
  const g = games.snake,
    s = state(g, "solid"),
    p = neutral();
  p.queue.push([-1, 0]);
  for (let i = 0; i < 10; i++) g.tick(s, [p]);
  assert.equal(s.snake[0], 211);
  for (let i = 0; i < 100 && !s.done; i++) g.tick(s, [p]);
  assert.ok(s.done);
});
test("interceptors spend the nearest available silo's ammunition", () => {
  const g = games["missiles-away"],
    s = state(g, "solo");
  s.ammo[1] = 0;
  g.tick(s, [{ ...neutral(), x: 200, y: 150, a: true }]);
  assert.deepEqual(s.ammo, [10, 0, 9]);
});
