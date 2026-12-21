import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three/three.module.min.js";
import { stuntDrive } from "./stunt-drive.js";
import { events } from "./tour.js";

test("Tour launches have run-up after retries and guidance reaches each loop exit", async () => {
  for (const event of events) {
    const model = await load(event.id);
    const { ROAD_SAMPLES: r, CHECKPOINTS: c, SURFACE_GAPS: g } = model;
    for (const gap of g) {
      assert.ok(
        !c.some((cp) => gap.start - cp.sampleIndex >= 0 && gap.start - cp.sampleIndex < 70),
        event.name,
      );
    }
    const stage = model.routeStage(c.length - 1);
    assert.equal(stage.at(-2).sampleIndex, c.at(-1).sampleIndex);
    if (!c.at(-1).ring) assert.equal(c.at(-1).sampleIndex, r.length - 1);
    assert.equal(
      stage.some((p) => p.phase === "loop"),
      event.definition.loop,
    );
  }
});
async function load(id) {
  const before = globalThis.location;
  try {
    globalThis.location = { search: "?track=" + id };
    return await import("./track-model.js?stunts=" + id);
  } finally {
    globalThis.location = before;
  }
}

test("Stunt transitions maintain continuous forward motion at race and boost speeds", async () => {
  for (const id of [
    "tour-21",
    "tour-14",
    "alpine-sprint",
    "harbor-run",
    "summit-circuit",
    "skyline-gauntlet",
  ]) {
    const { ROAD_SAMPLES: r, SURFACE_GAPS: g, JUMP_ZONE: j, roadPoseNear } = await load(id);
    const alpine = id === "alpine-sprint";
    const assist = stuntDrive(T, r, g, alpine, j.takeoff);
    const starts = g.map((span) => span.start - 23);
    if (alpine) starts.push(j.takeoff - 29);
    const entry = r.findIndex((s) => s.phase === "loop");
    if (entry >= 0) starts.push(entry - 76);
    for (const start of starts)
      for (const speed of [40, 71, 88]) {
        const pose = roadPoseNear(r[start], 0.79),
          q = new T.Quaternion().copy(pose.rotation);
        const p = new T.Vector3().copy(pose),
          v = new T.Vector3(speed, 0, 0).applyQuaternion(q);
        p.addScaledVector(v, 0.002);
        const body = {
          translation: () => p,
          linvel: () => v,
          rotation: () => q,
          setTranslation: (a) => p.copy(a),
          setRotation: (a) => q.copy(a),
          setLinvel: (a) => v.copy(a),
          setAngvel() {},
        };
        let inverted = false,
          air = false,
          ticks = 0;
        do {
          const prev = p.clone(),
            last = q.clone();
          if (assist.step(body, { forward: true }, 1 / 120, true) === false) air = true;
          if (assist.loopMix === 1 && new T.Vector3(0, 1, 0).applyQuaternion(q).y < -0.9)
            inverted = true;
          assert.ok(prev.distanceTo(p) < 1.3, id);
          assert.ok(last.angleTo(q) < 0.15, id);
          assert.ok(v.length() > 30, id);
          assert.ok(++ticks < 1000);
        } while (assist.active);
        if (start === entry - 76) assert.ok(inverted, id);
        else assert.ok(air, id);
        assert.equal(assist.loopMix, 0);
      }
  }
});
