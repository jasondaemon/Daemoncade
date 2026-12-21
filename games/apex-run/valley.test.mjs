import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three/three.module.min.js";
import { events } from "./tour.js";
import { plantingPlan, plantValley } from "./valley.js";
import { buildVenueTerrainGeometry, terrainHeightAt } from "./venue-terrain.js";

async function course(id) {
  const before = globalThis.location;
  try {
    globalThis.location = { search: "?track=" + id };
    return await import("./track-model.js?valley=" + id);
  } finally {
    globalThis.location = before;
  }
}

test("Tour scenery leaves clear sightlines and stable landmarks across detail levels", async () => {
  for (const event of events) {
    const { ROAD_SAMPLES: road } = await course(event.id);
    const low = plantingPlan(road, event, "low"),
      high = plantingPlan(road, event, "high");
    assert.ok(low.items.length > 60, event.name);
    assert.deepEqual(high.items.slice(0, low.items.length), low.items);
    for (const { x, z, size, kind } of high.items) {
      const footprint = size * { pine: 0.24, oak: 0.42, lodge: 1.15, tower: 0.18, rock: 0.36 }[kind];
      for (const a of road) {
        const radius = a.width / 2 + footprint;
        if (Math.abs(x - a.x) > radius) continue;
        assert.ok((x - a.x) ** 2 + (z - a.z) ** 2 > radius ** 2, event.name + " " + kind);
      }
    }
  }
});

test("Low detail uses bounded batches and plants directly on the rendered terrain", async () => {
  for (const event of [events[3], events[18], events[20]]) {
    const { ROAD_SAMPLES: r, VENUE: v } = await course(event.id);
    const g = buildVenueTerrainGeometry(T, v, r, event.id, "low"),
      scene = new T.Scene();
    plantValley(T, scene, r, event, g, "low");
    assert.ok(scene.children.length < 55, event.name);
    const m = new T.Matrix4(),
      p = new T.Vector3();
    for (const mesh of scene.children) {
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
      if (!mesh.isInstancedMesh) continue;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        p.setFromMatrixPosition(m);
        assert.ok(Math.abs(p.y - terrainHeightAt(g, v, p.x, p.z)) < 0.001);
      }
    }
  }
});
