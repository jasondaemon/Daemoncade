import { laneBonus, racingLines } from "./racing-lines.js";
import fs from "node:fs";
const id = process.argv[2],
  max = Number(process.argv[3]) || 52;
globalThis.location = { search: "?track=" + id };
const {
  CHECKPOINTS,
  SURFACE_GAPS,
  TRACK_BOXES,
  ROAD_SAMPLES,
  routePointSampleIndex,
  START_SPAWN_SAMPLE_INDEX,
  buildRailColliderMesh,
  buildRoadColliderMesh,
  isOnRoad,
  checkpointAdvance,
  roadPoseNear,
} = await import("./track-model.js");
const { activeTrack } = await import("./track-catalog.js");
const event = activeTrack();
if (!event.definition) throw Error("Specify tour-1 through tour-21");
import RAPIER from "./vendor/rapier-0.17.3.js";
import {
  RAIL_COLLISION_GROUPS,
  SUSPENSION_QUERY_GROUPS,
  VEHICLE,
  applyLowSpeedSteering,
  applySurfaceDrag,
  createVehicle,
  driveVehicle,
  stabilizeChassis,
} from "./vehicle-model.js";
await RAPIER.init();
const DT = 1 / 120;
function setup(start = { x: -2, y: 2.2, z: 0 }, rotation = null) {
  const world = new RAPIER.World({ x: 0, y: VEHICLE.gravity, z: 0 });
  world.integrationParameters.dt = DT;
  const roadHandles = new Set();
  for (const { x, y, z, hx, hy, hz, rx = 0, rz = 0, surface = "road" } of TRACK_BOXES) {
    const q = { x: Math.sin(rx / 2), y: 0, z: Math.sin(rz / 2), w: Math.cos(rx / 2) * Math.cos(rz / 2) },
      c = world.createCollider(
        RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(q).setFriction(1.1),
      );
    if (surface !== "grass") roadHandles.add(c.handle);
  }
  const surface = buildRoadColliderMesh(ROAD_SAMPLES),
    roadCollider = world.createCollider(
      RAPIER.ColliderDesc.trimesh(
        new Float32Array(surface.positions),
        new Uint32Array(surface.indices),
        RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
      ).setFriction(1.1),
    );
  roadHandles.add(roadCollider.handle);
  const rails = buildRailColliderMesh(ROAD_SAMPLES, undefined, SURFACE_GAPS);
  world.createCollider(
    RAPIER.ColliderDesc.trimesh(new Float32Array(rails.positions), new Uint32Array(rails.indices))
      .setFriction(0.08)
      .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
      .setRestitution(0.08)
      .setCollisionGroups(RAIL_COLLISION_GROUPS),
  );
  const result = createVehicle(RAPIER, world, start),
    state = { steer: 0, surfaceBlend: 1 };
  if (rotation) result.chassis.setRotation(rotation, true);
  for (let t = 0; t < 360; t++) {
    driveVehicle(result.vehicle, state, {}, DT, true);
    for (let i = 0; i < 4; i++) result.vehicle.setWheelBrake(i, 5000);
    result.vehicle.updateVehicle(DT, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, SUSPENSION_QUERY_GROUPS);
    world.step();
  }
  return { world, ...result, state, roadHandles };
}
import * as T from "../vendor/three/three.module.min.js";
import { stuntDrive } from "./stunt-drive.js";
const assist = stuntDrive(T, ROAD_SAMPLES, SURFACE_GAPS, false);
const bonus = laneBonus(true);
const lines = racingLines(event, ROAD_SAMPLES, routePointSampleIndex);
const spawn = roadPoseNear(ROAD_SAMPLES[START_SPAWN_SAMPLE_INDEX]);
const { world, chassis, vehicle, state, roadHandles } = setup(spawn, spawn.rotation);
let index = START_SPAWN_SAMPLE_INDEX,
  gate = 0;
const frames = [];
for (let t = 0; t < 200 * 120; t++) {
  const p = chassis.translation(),
    q = chassis.rotation(),
    v = chassis.linvel(),
    speed = Math.hypot(v.x, v.z);
  const dist = (a) => Math.hypot(a.x - p.x, a.z - p.z, a.y - p.y);
  while (index + 1 < ROAD_SAMPLES.length && dist(ROAD_SAMPLES[index + 1]) <= dist(ROAD_SAMPLES[index]))
    index++;
  let target = index;
  while (target < ROAD_SAMPLES.length - 1 && dist(ROAD_SAMPLES[target]) < 9 + speed * 0.48) target++;
  const a = ROAD_SAMPLES[target],
    heading = Math.atan2(2 * (q.x * q.z - q.w * q.y), 1 - 2 * (q.y * q.y + q.z * q.z)),
    turn = Math.atan2(a.z - p.z, a.x - p.x) - heading;
  const error = Math.atan2(Math.sin(turn), Math.cos(turn)) + chassis.angvel().y * 0.18;
  const input = { forward: speed < max, left: error < -0.035, right: error > 0.035 };
  const wheelRoad = [0, 1, 2, 3].map((i) => {
    const c = vehicle.wheelGroundObject(i);
    return c ? roadHandles.has(c.handle) : isOnRoad(p);
  });
  const effect = bonus.step(wheelRoad.some(Boolean) ? lines.surface(p) : "", DT);
  const drive = driveVehicle(vehicle, state, input, DT, wheelRoad, speed, effect, true);
  applySurfaceDrag(chassis, drive.surfaceBlend, DT);
  applyLowSpeedSteering(chassis, vehicle, input, DT);
  stabilizeChassis(chassis, vehicle, DT);
  vehicle.updateVehicle(DT, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC, SUSPENSION_QUERY_GROUPS);
  world.step();
  assist.step(
    chassis,
    input,
    DT,
    [0, 1, 2, 3].some((i) => vehicle.wheelIsInContact(i)),
    effect,
  );
  if (t % 12 === 0) frames.push([t / 12, p.x, p.y, p.z, q.x, q.y, q.z, q.w].map((n) => +n.toFixed(4)));
  gate = checkpointAdvance(gate, chassis.translation());
  if (gate === CHECKPOINTS.length) {
    console.log(id, "finish", t / 120);
    if (!process.env.MEASURE_ONLY)
      fs.writeFileSync(
        new URL("./pace/full-" + event.id + ".json", import.meta.url),
        JSON.stringify({ time: t / 120, frames, hz: 10 }),
      );
    break;
  }
  if (dist(ROAD_SAMPLES[index]) > 26 || (!assist.active && t > 550 && speed < 2)) {
    console.log(id, "failed", index, t / 120);
    break;
  }
}
world.free();
if (gate !== CHECKPOINTS.length) process.exitCode = 1;
