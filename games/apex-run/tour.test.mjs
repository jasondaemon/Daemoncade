import assert from "node:assert/strict";
import test from "node:test";
import { courses, rank, score, validGrid, validPose } from "./grid.js";
import { events, challenges } from "./tour.js";
import { resolveTrack } from "./track-catalog.js";
test("Every course has unique storage, increasing medal times and continuous sectors", () => {
  assert.equal(courses.length, 25);
  assert.equal(new Set(courses.flatMap((t) => [t.storage.pb, t.storage.replay])).size, 50);
  for (const t of courses) {
    assert.equal(resolveTrack(t.id).name, t.name);
    assert.ok(t.medals.every((m, i) => !i || m.time > t.medals[i - 1].time));
    if (!t.definition) continue;
    const { route, stageRanges, checkpointPoints } = t.definition;
    assert.equal(checkpointPoints.at(-1), route.length - 1);
    assert.deepEqual(
      stageRanges,
      checkpointPoints.map((p, i) => [checkpointPoints[i - 1] || 0, p]),
    );
  }
  const [today, week] = challenges(new Date("2026-12-15Z"));
  assert.ok(events.some((t) => t.id === today.id));
  assert.equal(week.id, challenges(new Date("2026-12-16Z"))[1].id);
});
test("Host ignores invalid poses, skips, late scores and unclean finishes, retains fastest time", () => {
  const g = {
    phase: "live",
    left: 30000,
    duration: 60,
    index: 0,
    heat: 0,
    rounds: 3,
    best: Array(8).fill(0),
    poses: Array(8).fill(null),
    points: Array(8).fill(0),
  };
  const pose = [0, 1, 2, 0, 0, 0, 1, 2, 17, 1];
  assert.ok(validGrid(g));
  assert.ok(!validGrid({ ...g, index: 99 }));
  assert.ok(!validPose([NaN, ...pose.slice(1)], 0));
  score(g, 0, pose);
  assert.equal(g.best[0], 0);
  function finish(t, eligible) {
    score(g, 0, [...pose.slice(0, 7), 1, t - 4, eligible]);
    score(g, 0, [...pose.slice(0, 8), t, eligible]);
  }
  finish(18, 0);
  finish(40, 1);
  assert.equal(g.best[0], 0);
  finish(18, 1);
  finish(20, 1);
  assert.equal(g.best[0], 18);
  finish(16, 1);
  assert.equal(g.best[0], 16);
  g.left = 0;
  finish(14, 1);
  assert.equal(g.best[0], 16);
  g.points[1] = 8;
  assert.deepEqual(rank([0, 1], g.best, g.points, true), [1, 0]);
});
import { readFileSync } from "node:fs";
test("All 21 pace runs cross each physical gate in order", async () => {
  const before = globalThis.location;
  try {
    for (const event of events) {
      globalThis.location = { search: "?track=" + event.id };
      const road = await import("./track-model.js?case=" + event.id);
      const replay = JSON.parse(readFileSync(new URL("./pace/full-" + event.id + ".json", import.meta.url)));
      assert.equal(road.ACTIVE_TRACK_ID, event.id);
      let gate = 0;
      replay.frames.forEach(([tick, x, y, z, ...q], index) => {
        assert.equal(index, tick);
        assert.ok(Math.abs(Math.hypot(...q) - 1) < 0.001);
        gate = road.checkpointAdvance(gate, { x, y, z });
      });
      assert.ok(gate >= event.checkpointCount - 1);
      const last = replay.frames.at(-1),
        finish = road.CHECKPOINTS.at(-1);
      assert.ok(Math.hypot(last[1] - finish.x, last[2] - finish.y, last[3] - finish.z) < 15, event.name);
      assert.ok(Math.abs(last[0] / replay.hz - replay.time) < 0.11);
    }
  } finally {
    globalThis.location = before;
  }
});
