import test from "node:test";
import assert from "node:assert/strict";
import { levels, region, routes, course, remix } from "./kingdom.js";
import { passport, journey, saveFlag, settle, enter, seals, goal } from "./adventure.js";
import { run, tick, countRelics, STEP } from "./wilds.js";
import { steer } from "../../scripts/jungle-pilot.mjs";
function play(s) {
  for (let t = 0; t < 80 / STEP && !s.falls && s.status === "play"; t++) tick(s, steer(s));
  assert.equal(s.status, "won", s.trail.pattern + " from " + s.camp + " at " + s.x);
}
for (const [i, [name]] of levels.entries()) {
  test(name + " is reachable from every flag", () => {
    for (const [j, line] of routes(i).entries()) {
      const trail = course(region(i), line, j, j === routes(i).length - 1 && (i % 4 === 3 || i === 20), i);
      for (const camp of trail.camps) {
        const s = run("adventure", { camp }, region(i), trail);
        play(s);
        if (camp === 2) assert.equal(countRelics(s), 1);
      }
    }
  });
}
test("Every arch persists on reload, every seal can be recovered, the last idol opens the kingdom", () => {
  let b = passport();
  for (const [i] of levels.entries()) {
    assert.equal(goal(b), i);
    assert.equal(b.frontier, i);
    for (const [part] of routes(i).entries()) {
      const j = journey(b, "adventure", i);
      assert.equal(j.part, part);
      const s = enter(b, j);
      play(s);
      if (settle(b, j, s) === "gate") saveFlag(b, j, enter(b, j));
      b = passport(JSON.parse(JSON.stringify(b)));
    }
  }
  assert.equal(seals(b), 106);
  assert.ok(b.entries.every((r) => r.clean && r.best));
});
test("Daily routes are stable and timed modes leave story progress alone", () => {
  const b = passport(),
    before = JSON.stringify(b);
  for (const mode of ["daily", "rush", "arcade"]) {
    const j = journey(b, mode, 0, 20261221);
    let result;
    for (let i = 0; i < 6; i++) {
      const s = enter(b, j);
      assert.equal(s.trail.pattern, remix(j.seed + i * 571, s.level));
      for (let t = 0; t < 80 / STEP && s.status === "play"; t++) tick(s, steer(s));
      assert.equal(s.falls, 0, s.trail.pattern + " at " + s.x);
      result = settle(b, j, s);
      if (result === "end") break;
    }
    assert.equal(result, "end");
    assert.equal(j.part, mode === "rush" ? 1 : mode === "daily" ? 2 : 5);
    assert.equal(JSON.stringify(b), before);
  }
});
test("Returning with new gear preserves the original pickups and adds a chest", () => {
  const initial = course(0, "f", 0, false, 0, 0);
  const revisit = course(0, "f", 0, false, 0, 3);
  assert.deepEqual(revisit.items.slice(0, initial.items.length), initial.items);
  const chest = revisit.items.find((t) => t.cache);
  const s = run("adventure", {}, 0, revisit);
  s.x = chest.x;
  s.y = chest.y - 0.68;
  tick(s, {});
  assert.ok(s.events.includes("cache"));
  assert.equal(countRelics(s), 0);
});
test("A real fall and a partially collected section survive a reload", () => {
  const b = passport(),
    j = journey(b, "adventure"),
    s = enter(b, j);
  for (let t = 0; t < 3 / STEP && !s.falls; t++) tick(s, { dir: 1 });
  assert.equal(s.falls, 1);
  saveFlag(b, j, s);
  const restored = passport(JSON.parse(JSON.stringify(b)));
  const restarted = enter(restored, journey(restored, "adventure"));
  assert.equal(restarted.falls, 1);
  assert.deepEqual(restarted.found, s.found);
  assert.equal(restarted.x, s.camp);
});

import { pursuit, interaction, offset } from "./crossings.js";
import { collect } from "./encounters.js";

test("Every opening challenge can be finished, with permanent gear on later trails", () => {
  let book = passport();
  for (let i = 0; i < 3; i++) {
    const j = journey(book, "adventure", i);
    for (let part = 0; part < 5; part++) {
      const s = enter(book, j);
      const ring = s.trail.props.find((p) => p.kind === "ring");
      let held = false;
      for (let frame = 0; frame < 2100 && s.status === "play" && !s.falls; frame++) {
        const k = steer(s);
        if (ring) {
          const distance = ring.x - s.x;
          if (distance > 2.6 && distance < 2.9) k.jump = false;
        }
        k.press = k.jump && !held;
        held = k.jump;
        for (let slice = 0; slice < 4; slice++) {
          tick(s, k);
          k.press = k.action = k.shoot = k.slide = false;
        }
      }
      assert.equal(s.status, "won", s.trail.pattern);
      assert.ok(s.task, s.trail.pattern);
      settle(book, j, s);
    }
    book = passport(JSON.parse(JSON.stringify(book)));
    assert.equal(book.entries[i].tasks, 31);
  }
  const next = enter(book, journey(book, "adventure", 3));
  assert.ok(next.guard && next.feather);
  assert.equal(next.ammo, 5);
});

test("Rescues, ammunition and a shield survive a flag and a hit consumes protection", () => {
  const b = passport(),
    j = journey(b, "adventure"),
    s = enter(b, j);
  assert.equal(interaction(s), null);
  tick(s, { shoot: true });
  for (let i = 0; i < 40; i++) tick(s, {});
  assert.equal(s.ammo, 1);
  assert.ok(s.task && s.guard && s.out.has(7));
  for (let i = 0; i < 3; i++) collect(s, {});
  assert.equal(s.ammo, 2);
  saveFlag(b, j, s);
  const reload = passport(JSON.parse(JSON.stringify(b)));
  const r = enter(reload, journey(reload, "adventure"));
  assert.ok(r.guard && r.task && r.out.has(7));
  const enemy = r.trail.props.find((p) => p.kind === "beetle");
  r.x = enemy.x;
  r.y = enemy.y;
  tick(r, {});
  assert.equal(r.falls, 0);
  assert.equal(r.guard, false);
});
test("Stampede follows terraces, jumps small gaps, and leaves view over a ravine", () => {
  const s = run("adventure", {}, 2, course(2, "apv"));
  assert.equal(pursuit(s, 13).y, 1);
  assert.equal(pursuit(s, 21).y, 2);
  assert.ok(pursuit(s, 10.5).pitch > 0);
  assert.ok(pursuit(s, 11.5).pitch < 0);
  assert.equal(pursuit(s, 87), null);
});
test("A boar winds up and charges even when the explorer stops", () => {
  const s = run("adventure", {}, 0, course(0, "t"));
  const p = s.trail.props.find((q) => q.kind === "boar");
  s.x = 14.5;
  tick(s, {});
  assert.equal(Math.abs(offset(p, s)[0]), 0);
  for (let i = 0; i < 100; i++) tick(s, {});
  assert.ok(offset(p, s)[0] < -2);
});

test("Hold Up to climb from the foot and release to hang", () => {
  const s = run("adventure", {}, 0, course(0, "y"));
  s.x = 3;
  tick(s, { up: true });
  assert.ok(!s.climbing, "cannot grab the second ladder from below");
  s.x = 9;
  tick(s, { action: true });
  assert.ok(!s.climbing, "Action does not climb");
  tick(s, { up: true });
  assert.equal(s.climbing.x, 10);
  const height = s.y;
  for (let i = 0; i < 30; i++) tick(s, {});
  assert.equal(s.y, height);
  for (let i = 0; i < 120; i++) tick(s, { up: true });
  assert.ok(s.standing && !s.climbing);
  assert.equal(s.y, 3.5);
  assert.equal(s.face, -1);
  for (let i = 0; i < 240 && !s.falls; i++) tick(s, { dir: 1 });
  assert.equal(s.falls, 1, "running right misses the return climb");
});

test("High crossing works across ferry phases and the amber landing gives way", () => {
  for (const phase of [0, 1, 2, 3]) {
    const s = run("adventure", {}, 2, course(2, "e", 0, false, 8));
    s.t = phase;
    let rode = false;
    for (let i = 0; i < 20 / STEP && !s.cracks.size && !s.falls; i++) {
      tick(s, steer(s));
      if (s.raft?.[3] === "ferry") rode = true;
    }
    assert.ok(rode && s.cracks.has(24));
    for (let i = 0; i < 3 / STEP && !s.falls; i++) tick(s, {});
    assert.equal(s.falls, 1);
    assert.ok(!s.raft && !s.climbing && !s.cracks.size);
  }
});

test("Each trail introduces a passage and no three-crossing sequence repeats", () => {
  const seen = new Set();
  let last;
  for (const [i] of levels.entries()) {
    const lines = routes(i);
    const signature = String.fromCharCode(65 + i);
    assert.ok(
      lines.some((line) => line.includes(signature)),
      signature,
    );
    for (const [j, line] of lines.entries()) {
      for (let n = 0; n <= line.length - 3; n++) {
        const phrase = line.slice(n, n + 3);
        assert.ok(!seen.has(phrase), phrase);
        seen.add(phrase);
      }
      const t = course(region(i), line, j, false, i);
      if (last) {
        assert.ok(t.slideDuration < last.slideDuration);
        assert.ok(t.crumble < last.crumble);
        assert.ok(t.pursuitSpeed > last.pursuitSpeed);
      }
      last = t;
    }
  }
});

test("An old flag keeps its route and pickups until the next arch", () => {
  const b = passport({ saves: [{ part: 0, camp: 146, found: [1, 2] }] });
  const j = journey(b, "adventure"),
    s = enter(b, j);
  assert.equal(s.trail.pattern, "pnhvf");
  assert.equal(s.x, 146);
  assert.deepEqual([...s.found], [1, 2]);
  saveFlag(b, j, s);
  assert.equal(b.saves[0].layout, 1);
  play(s);
  assert.equal(settle(b, j, s), "gate");
  const fresh = enter(b, j);
  assert.equal(fresh.trail.pattern, routes(0)[1]);
  saveFlag(b, j, fresh);
  assert.equal(b.saves[0].layout, 2);
});

test("A closed piston blocks the runner and a green one permits passage", () => {
  const t = course(1, "H", 0, false, 7);
  const p = t.props.find((o) => o.kind === "shutter");
  for (const [phase, falls] of [
    [0.6, 0],
    [p.open + 0.4, 1],
  ]) {
    const s = run("adventure", {}, 1, t);
    s.x = p.x;
    s.t = phase + 2 * p.period - p.x * 0.31;
    tick(s, {});
    assert.equal(s.falls, falls);
  }
});
test("The sluice requires a dive even on the later double barrier", () => {
  const t = course(1, "E", 4, false, 4);
  assert.equal(t.props.filter((p) => p.kind === "sluice").length, 2);
  const s = run("adventure", {}, 1, t);
  for (let i = 0; i < 4 / STEP && !s.falls; i++) tick(s, { dir: 1 });
  assert.equal(s.falls, 1);
  play(run("adventure", {}, 1, t));
});

test("Waterfall boar reaches a stationary player beyond its old stopping point and resets on death", () => {
  const s = run("adventure", {}, 0, course(0, "f"));
  s.x = 17.3;
  for (let i = 0; i < 2 / STEP && !s.falls; i++) tick(s, {});
  assert.equal(s.falls, 1);
  assert.equal(s.enemies.size, 0);
  while (s.wait) tick(s, {});
  tick(s, {});
  assert.equal(s.enemies.get(25).mode, "patrol");
});

test("Jumping past a charge buys time, then the boar turns and attacks from behind", () => {
  const s = run("adventure", {}, 0, course(0, "f"));
  s.x = 20;
  for (let i = 0; i < 84; i++) tick(s, {});
  for (let i = 0; i < 150; i++) tick(s, { press: i === 0, jump: true });
  assert.equal(s.falls, 0);
  const boar = s.enemies.get(25);
  assert.ok(boar.x < s.x);
  assert.equal(boar.mode, "recover");
  for (let i = 0; i < 70; i++) tick(s, {});
  assert.equal(boar.dir, 1);
  assert.equal(boar.mode, "windup");
  for (let i = 0; i < 120 && !s.falls; i++) tick(s, {});
  assert.equal(s.falls, 1);
});

test("Wildlife stays on its own platform and ignores the player across a pit", () => {
  const s = run("adventure", {}, 0, course(0, "t"));
  s.x = 23;
  tick(s, {});
  s.x = 28;
  let reachedEdge = false;
  for (let i = 0; i < 600; i++) {
    tick(s, {});
    const boar = s.enemies.get(21);
    assert.ok(boar.x <= 23.4);
    if (boar.x === 23.4) reachedEdge = true;
  }
  assert.ok(reachedEdge);
  assert.equal(s.enemies.get(21).mode, "patrol");
});

test("Beetles and monkeys follow a nearby explorer in either direction", () => {
  for (const pattern of ["p", "m"]) {
    const s = run("adventure", {}, 0, course(0, pattern));
    const [enemy] = s.trail.walkers;
    s.x = enemy.x + 2;
    for (let i = 0; i < 30; i++) tick(s, {});
    assert.ok(offset(enemy, s)[0] > 0.4);
    s.x = enemy.x - 2;
    for (let i = 0; i < 45; i++) tick(s, {});
    assert.ok(offset(enemy, s)[0] < 0);
  }
});

test("One tap slides through the spikes from either side without holding a direction", () => {
  for (const dir of [-1, 1]) {
    const s = run("adventure", {}, 0, course(0, "m"));
    s.x = 13 - dir * 5;
    s.face = dir;
    assert.equal(interaction(s), null);
    tick(s, { slide: true });
    assert.ok(s.vx * dir > 5.8);
    for (let i = 0; i < 180 && s.slide; i++) tick(s, {});
    assert.equal(s.falls, 0);
    assert.ok((s.x - 13) * dir >= 1.4);
    assert.equal(s.slide, 0);
    tick(s, { press: true, jump: true });
    assert.ok(s.vy > 0);
  }
});
test("Spikes catch a standing runner but leave the canopy route safe", () => {
  const s = run("adventure", {}, 0, course(0, "A"));
  s.x = 18;
  s.y = 3.3;
  tick(s, {});
  assert.equal(s.falls, 0);
  assert.notEqual(interaction(s), "slide");
  s.y = 0;
  tick(s, {});
  assert.equal(s.falls, 1);
});

test("Action is separate from shooting and sliding on open ground in both campaigns", () => {
  for (const s of [run(), run("adventure", {}, 0, course(0, "f"))]) {
    s.face = -1;
    tick(s, { action: true });
    assert.ok(!s.shot && !s.slide);
    tick(s, { shoot: true });
    assert.equal(s.shot.p, null);
    assert.equal(s.shot.dir, -1);
    assert.equal(s.ammo, 1);
    for (let i = 0; i < 45; i++) tick(s, {});
    assert.equal(s.shot, null);
    assert.equal(s.out.size, 0);
    tick(s, { dir: 1, slide: true });
    assert.ok(s.slide && s.vx > 0);
    for (let i = 0; i < 90; i++) tick(s, {});
    assert.ok(s.x > 5 && !s.slide);
    tick(s, { jump: true, press: true });
    tick(s, { shoot: true, jump: true });
    assert.ok(s.shot && s.y > 0);
    assert.equal(s.ammo, 0);
  }
});

test("Catch the middle of a ladder, hang, reverse and jump away without snapping back", () => {
  const s = run("adventure", {}, 0, course(0, "n"));
  s.x = 5.5;
  for (let i = 0; i < 45; i++) tick(s, { dir: 1, press: i === 0, jump: true });
  assert.ok(s.y > 2 && !s.standing);
  tick(s, { up: true });
  assert.equal(s.climbing.x, 8);
  const height = s.y;
  tick(s, { shoot: true });
  for (let i = 0; i < 50; i++) tick(s, {});
  assert.equal(s.y, height);
  assert.equal(s.shot, null);
  for (let i = 0; i < 15; i++) tick(s, { down: true });
  assert.ok(s.y < height);
  for (let i = 0; i < 36; i++) tick(s, { up: true, press: i === 0, jump: true, dir: 1 });
  assert.ok(!s.climbing && s.x > 8.85 && s.y > height);
});

test("Down descends from the top and stops at the foot", () => {
  const s = run("adventure", {}, 0, course(0, "n"));
  s.x = 8;
  s.y = 4.4;
  tick(s, { down: true });
  assert.ok(s.climbing && s.y < 4.4);
  for (let i = 0; i < 160; i++) tick(s, { down: true });
  assert.ok(s.standing && !s.climbing && !s.slide);
  assert.equal(s.y, 0);
});
