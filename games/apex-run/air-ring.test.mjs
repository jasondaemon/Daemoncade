import test from "node:test";
import assert from "node:assert/strict";
import { events, sprints } from "./tour.js";
import { readFileSync } from "node:fs";

test("Full Tour rings require a forward crossing in the aperture, with a runway for each retry", async () => {
  const saved = globalThis.location;
  let count = 0, finishes = 0;
  try {
    assert.ok(sprints.every(e => !e.definition.rings.length));
    for (const e of events.filter(e => e.definition.rings.length)) {
      globalThis.location = {search:"?track="+e.id};
      const m = await import("./track-model.js?flight="+e.id);
      const { CHECKPOINTS: gates, RECOVERY_SPOTS: retries, ROAD_SAMPLES: road } = m;
      const replay = JSON.parse(readFileSync(new URL("./pace/full-"+e.id+".json",import.meta.url)));
      let gate = 0, previous;
      for (const [,x,y,z] of replay.frames) {
        const p = {x,y,z};
        gate = m.checkpointAdvance(gate,p,previous);
        previous = p;
      }
      assert.ok(gate >= gates.length-1,e.name);
      for (const ring of e.definition.rings) {
        count++;
        const g = gates[ring.gate];
        assert.ok(m.SURFACE_GAPS.some(s => g.sampleIndex>s.start && g.sampleIndex<s.end));
        assert.equal(m.routeStage(ring.gate).at(-2).sampleIndex,g.sampleIndex);
        const place = (x,y=0,z=0) => Object.fromEntries(["x","y","z"].map(k =>
          [k,g[k]+x*g.forward[k]+y*g.up[k]+z*g.lateral[k]]));
        assert.equal(m.ringCrossing(g,place(-9),place(9)),"pass");
        assert.equal(m.ringCrossing(g,place(1),place(-1)),null);
        assert.equal(m.ringCrossing(g,place(-1),place(-.1)),null);
        const corner=ring.radius*.8;
        assert.equal(m.ringCrossing(g,place(-1,corner,corner),place(1,corner,corner)),"miss");
        assert.equal(m.checkpointAdvance(ring.gate,place(1,ring.radius+1),place(-1,ring.radius+1)),ring.gate);
        const cue=m.routePreview(ring.gate,road[g.sampleIndex-10]);
        assert.match(cue.label,/RING/);
        assert.ok(m.isOnRoad(retries[ring.gate]));
        if (g.finish) {
          finishes++;
          assert.ok(m.RUNOFF_ANCHOR.sampleIndex > g.sampleIndex+50);
        } else {
          assert.ok(m.isOnRoad(retries[ring.gate+1]));
          assert.ok(m.nearestRoadSample(retries[ring.gate+1])===g.landing);
        }
      }
    }
    assert.equal(count,12);
    assert.equal(finishes,3);
  } finally { globalThis.location = saved; }
});
