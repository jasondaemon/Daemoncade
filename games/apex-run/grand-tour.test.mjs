import test from "node:test";
import assert from "node:assert/strict";
import { events, sprints } from "./tour.js";
import { score, validGrid } from "./grid.js";
import { racingLines, laneBonus } from "./racing-lines.js";

test("Full courses have their own records, continuous stunt joins and clear decks", async () => {
  const saved = globalThis.location;
  try {
    for (const [i, event] of events.entries()) {
      assert.notEqual(event.storage.pb, sprints[i].storage.pb);
      assert.notEqual(event.storage.replay, sprints[i].storage.replay);
      assert.ok(event.distance > 2.8 && event.distance > sprints[i].distance);
      globalThis.location = { search: "?track=" + event.id };
      const model = await import("./track-model.js?audit=" + event.id);
      const road = model.ROAD_SAMPLES;
      const lanes = racingLines(event, road, model.routePointSampleIndex);
      let paired = 0,
        landings = 0;
      for (let j = 1; j < road.length; j++) {
        const a = road[j],
          b = road[j - 1];
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 4, event.name + " seam " + j);
        assert.ok(Math.min(a.left.y, a.right.y) > 0, event.name + " buried bank");
        assert.ok(model.isInPlayArea(a));
        const paint = lanes.paint(j);
        if (!paint || paint[0] === paint[1]) continue;
        if (paint.includes(null)) landings++;
        else paired++;
        for (const [k, edge] of [a.right, a.left].entries()) {
          const point = { x: (a.x + edge.x) / 2, y: (a.y + edge.y) / 2, z: (a.z + edge.z) / 2 };
          assert.equal(lanes.surface(point), paint[k] ?? "", event.name + " lane " + j);
        }
      }
      assert.ok(paired > 0);
      assert.equal(landings, event.definition.jumps.length * 26);
    }
  } finally {
    globalThis.location = saved;
  }
});

test("One-minute multiplayer finishes use sprint gates, three-minute races require the full route", () => {
  for (const duration of [60, 180]) {
    const g = {
      phase: "live",
      duration,
      left: 2000,
      index: 0,
      heat: 0,
      rounds: 1,
      best: Array(8).fill(0),
      points: Array(8).fill(0),
      poses: Array(8).fill(null),
    };
    const pose = (n) => [0, 0, 0, 0, 0, 0, 1, n, 20, 1];
    for (let i = 1; i <= sprints[0].checkpointCount; i++) score(g, 0, pose(i));
    assert.equal(g.best[0], duration === 60 ? 20 : 0);
    for (let i = sprints[0].checkpointCount + 1; i <= events[0].checkpointCount; i++) score(g, 0, pose(i));
    assert.equal(g.best[0], 20);
    assert.ok(validGrid(g));
  }
});
test("Landing and grip effects persist after the stripe but reset on recovery", () => {
  const b = laneBonus(true);
  b.step("boost", 0.01);
  assert.equal(b.step("", 1), "boost");
  assert.equal(b.step("", 0.1), "");
  b.step("grip", 0.01);
  assert.equal(b.step("", 1.2), "grip");
  b.reset();
  assert.equal(b.active, "");
  assert.equal(b.step("ice", 0.01), "ice");
  assert.equal(b.active, "");
});
