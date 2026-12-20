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

function battle(first, second) {
  const g = games.snake,
    s = state(g, "online");
  Object.assign(s, { ready: 0, tick: 20, food: 303, bonus: 330, snake: first });
  s.rival.snake = second;
  return { s, move: () => g.tick(s, [neutral(), neutral()]) };
}
test("Snake Battle resolves head-on ties and swaps simultaneously", () => {
  for (const x of [105, 106]) {
    const { s, move } = battle([104, 103, 102, 101], [x, x + 1, x + 2, x + 3]);
    s.score[0] = 50;
    move();
    assert.equal(s.done, true);
    assert.equal(s.winner, -1);
  }
});
test("Snake Battle permits entry into a vacated tail but blocks a growing one", () => {
  for (const eating of [true, false]) {
    const { s, move } = battle([104, 103, 102, 101], [86, 87, 107, 106, 105]);
    if (eating) s.food = 85;
    move();
    assert.equal(s.done, eating);
    if (eating) assert.equal(s.winner, 1);
    else assert.equal(s.snake[0], 105);
  }
});
test("two fruit pickups grow both tails and reserve both new heads", () => {
  const { s, move } = battle([104, 103, 102, 101], [115, 116, 117, 118]);
  s.food = 105;
  s.bonus = 114;
  move();
  assert.deepEqual(s.score, [10, 10]);
  assert.equal(s.snake.length, 5);
  assert.equal(s.rival.snake.length, 5);
  assert.ok(unpack("snake", pack("snake", s), s.opts));
});
test("Snake Battle survival beats fruit points", () => {
  const { s, move } = battle([119, 118, 117, 116], [145, 146, 147, 148]);
  s.score = [100, 0];
  move();
  assert.equal(s.winner, 1);
});
test("Orbit Run credits the firing pilot and shares damage", () => {
  const g = games["orbit-run"],
    s = state(g, "online"),
    inputs = [neutral(), neutral()];
  s.age = 1;
  s.foes = [{ a: 0, r: 70, hp: 1, v: 0, boss: false }];
  s.shots = [{ a: 0, r: 74, who: 1 }];
  s.enemy = [{ a: s.angles[1], r: 143 }];
  g.tick(s, inputs);
  assert.deepEqual(s.score, [0, 100]);
  assert.equal(s.lives, 3);
  assert.ok(unpack(g.slug, pack(g.slug, s), s.opts));
});

test("both pilots can pass through the same angle and reach a guardian wave", () => {
  const g = games["orbit-run"],
    s = state(g, "online"),
    input = [neutral(), neutral()];
  s.angles = [0, 0];
  s.stage = 4;
  s.left = 0;
  s.foes = [];
  s.age = 1;
  g.tick(s, input);
  assert.equal(s.stage, 5);
  for (let i = 0; i < 40; i++) {
    s.age++;
    g.tick(s, input);
  }
  assert.equal(s.foes[0].boss, true);
  assert.equal(s.lives, 4);
  const restored = unpack(g.slug, pack(g.slug, s), s.opts);
  assert.equal(restored.foes[0].v, s.foes[0].v);
});
test("co-op requires moving to cover short arcs between opposing cannons", () => {
  const g = games["orbit-run"],
    s = state(g, "online"),
    input = [neutral(), neutral()];
  s.delay = 1;
  s.left = 3;
  s.age = 1;
  g.tick(s, input);
  assert.equal(Math.abs(s.foes[0].v), 0.004);
});
