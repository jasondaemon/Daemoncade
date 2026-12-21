import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../vendor/three/three.module.min.js";
import { careerTrack } from "./career-tracks.js";
import { buildTrack, ROAD_HALF } from "./world-track.js";
import { addTerrain } from "./environments.js";
import { roadside, saguaro, scatter, sceneryWindow } from "./landscape.js";

test("regional landmarks leave the road clear on every career layout", () => {
  const seen = new Set();
  for (let c = 0; c < 5; c++)
    for (let r = 0; r < 4; r++) {
      const route = careerTrack(c, r),
        track = buildTrack(route),
        group = new T.Group();
      addTerrain(group, track, route.environment);
      group.traverse((mesh) => {
        if (!mesh.userData.trackside) return;
        seen.add(mesh.name);
        const matrix = new T.Matrix4(),
          v = new T.Vector3(),
          positions = mesh.geometry.attributes.position;
        let radius = 0;
        for (let j = 0; j < positions.count; j++) {
          v.fromBufferAttribute(positions, j);
          radius = Math.max(radius, Math.hypot(v.x, v.z));
        }
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          const { x, z } = v.setFromMatrixPosition(matrix),
            scale = new T.Vector3().setFromMatrixScale(matrix);
          const margin = ROAD_HALF + radius * Math.max(scale.x, scale.z);
          assert.ok(
            track.points.every((p) => Math.hypot(p.x - x, p.y - z) > margin),
            route.name + " " + mesh.name,
          );
        }
      });
    }
  for (const name of ["Pacific beacon", "Sea stacks", "Sandstone buttes", "Mesa range", "Snow ridge"])
    assert.ok(seen.has(name), name);
});

test("roadside models have complete finite attributes and bounded batches", () => {
  const props = Array.from({ length: 120 }, (_, i) => ({
    p: { x: i * 25, y: 16, heading: i },
    clearance: 16,
  }));
  for (const id of ["beach", "coast", "desert", "mountain"]) {
    const group = new T.Group();
    roadside(group, props, id);
    if (id === "desert") for (let i = 0; i < 3; i++) scatter(group, "Cactus", saguaro(i), [{ x: 0, z: 15 }]);
    assert.ok(group.children.length >= 2 && group.children.length <= 5);
    for (const mesh of group.children) {
      const { position, normal, color } = mesh.geometry.attributes;
      for (const a of [position, normal, color]) {
        assert.equal(a.count, position.count);
        assert.ok(a.array.every(Number.isFinite));
      }
    }
  }
});

test("turning and returning restores scenery from the full course", () => {
  const group = new T.Group(),
    camera = new T.PerspectiveCamera();
  const mesh = scatter(
    group,
    "test",
    new T.BoxGeometry(),
    Array.from({ length: 61 }, (_, i) => ({ x: 0, z: (i - 30) * 20 })),
  );
  const update = sceneryWindow(group);
  const sample = () => {
    update(camera, 200);
    return Array.from(mesh.instanceMatrix.array.slice(0, 16 * mesh.count)).filter((_, i) => i % 16 === 14);
  };
  const initial = sample();
  assert.ok(initial.includes(-180) && !initial.includes(180) && !initial.includes(-500));
  camera.rotation.y = Math.PI;
  assert.ok(sample().includes(180));
  camera.position.z = 500;
  assert.ok(sample().includes(600));
  camera.position.z = 0;
  camera.rotation.y = 0;
  assert.deepEqual(sample(), initial);
});
