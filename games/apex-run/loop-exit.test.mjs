import assert from "node:assert/strict";
import test from "node:test";
import * as T from "../vendor/three/three.module.min.js";
import RAPIER from "./vendor/rapier-0.17.3.js";
import {
  VEHICLE, SUSPENSION_QUERY_GROUPS, createVehicle, driveVehicle, stabilizeChassis, railCollider,
} from "./vehicle-model.js";

globalThis.location = { search: "?track=tour-8" };
const { ROAD_SAMPLES, SURFACE_GAPS, buildRailColliderMesh, buildRoadColliderMesh, roadPoseNear } =
  await import("./track-model.js");
await RAPIER.init();
const dt = 1 / 120;
const last = ROAD_SAMPLES.findLastIndex(s => s.phase === "loop");
assert.ok(last > 0);
const start = roadPoseNear(ROAD_SAMPLES[last + 76]);

function exit(speed, hold) {
  const world = new RAPIER.World({ x: 0, y: VEHICLE.gravity, z: 0 });
  world.integrationParameters.dt = dt;
  const road = buildRoadColliderMesh(ROAD_SAMPLES);
  world.createCollider(RAPIER.ColliderDesc.trimesh(
    new Float32Array(road.positions), new Uint32Array(road.indices),
    RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
  ).setFriction(1.1));
  const rail = world.createCollider(railCollider(RAPIER, buildRailColliderMesh(ROAD_SAMPLES, undefined, SURFACE_GAPS)));
  const { chassis, vehicle, chassisCollider } = createVehicle(RAPIER, world, start);
  chassis.setRotation(start.rotation, true);
  const state = { steer: 0, surfaceBlend: 1 };
  let peakSlip = 0, touchedRail = false, minForward = speed;
  for (let tick = -360; tick < 300; tick++) {
    if (tick === 0) {
      // Guided loop travel hands back a level chassis with no angular velocity.
      chassis.setAngvel({ x: 0, y: 0, z: 0 }, true);
      chassis.setLinvel(new T.Vector3(speed, 0, 0).applyQuaternion(chassis.rotation()), true);
    }
    const input = { forward: tick >= 0, right: tick >= 0 && tick < hold };
    const v = chassis.linvel();
    driveVehicle(vehicle, state, input, dt, true, Math.hypot(v.x, v.z), "", true);
    if (tick < 0) {
      for (let i = 0; i < 4; i++) vehicle.setWheelBrake(i, 5000);
    } else stabilizeChassis(chassis, vehicle, dt);
    vehicle.updateVehicle(dt, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, SUSPENSION_QUERY_GROUPS);
    world.step();
    if (tick < 0) continue;
    world.contactPair(chassisCollider, rail, m => { if (m.numSolverContacts()) touchedRail = true; });
    const local = new T.Vector3().copy(chassis.linvel())
      .applyQuaternion(new T.Quaternion().copy(chassis.rotation()).invert());
    peakSlip = Math.max(peakSlip, Math.abs(Math.atan2(local.z, local.x)));
    minForward = Math.min(minForward, local.x);
  }
  world.free();
  assert.ok(peakSlip < Math.PI / 8, "peak slip in degrees " + peakSlip * 180 / Math.PI);
  assert.ok(minForward > 45, "minimum forward speed " + minForward);
  return touchedRail;
}

test("short steering tap as boost expires after a loop", () => { exit(82, 16); });
test("sustained turn into the outside rail stays recoverable", () => { assert.ok(exit(64, 160)); });
