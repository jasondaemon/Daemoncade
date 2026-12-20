// Idle props are reconstructed from the seed. A flag per prop plus sparse
// transforms makes each update independent of the previous packet.
const fields = ["x", "z", "vx", "vz", "radius", "area"];
const stats = ["score", "eaten", "combo", "peakStreak", "shield", "out", "tags", "bonus"];
const round = (x) => Math.round((x || 0) * 100) / 100;
const num = (x) => Number.isFinite(x) && Math.abs(x) <= 1e7;
const hex = (x, d) =>
  Math.max(0, Math.min(16 ** d - 1, Math.round(x)))
    .toString(16)
    .padStart(d, "0");
export function snapshot(r) {
  let flags = "",
    poses = "",
    rotations = "";
  for (const o of r.objects) {
    const live = o.phase !== "consumed",
      moving =
        live && (o.body || o.walker || o.traffic || o.x !== r.origins[o.id].x || o.z !== r.origins[o.id].z);
    flags += (live ? 1 : 0) + (o.gold ? 2 : 0) + (moving ? 4 : 0);
    if (moving) {
      const b = o.body;
      if (b) rotations += hex(o.id, 3) + ["x", "y", "z", "w"].map((k) => hex(127 + 127 * b.q[k], 2)).join("");
      poses +=
        hex(((b?.x ?? o.x) + 80) * 32, 4) +
        hex(((b?.z ?? o.z) + 80) * 32, 4) +
        hex((Math.atan2(Math.sin(o.yaw), Math.cos(o.yaw)) + Math.PI) * 40, 2) +
        hex(120 + ((b?.y ?? 0) - (b?.shape.height || 0) / 2) * 10, 2);
    }
  }
  return {
    dispatched: !!r.dispatched,
    tick: r.tick,
    flags,
    poses,
    rotations,
    wave: r.wave,
    left: r.remaining ?? r.total,
    event: r.event,
    done: r.done,
    won: r.won,
    actors: r.actors.map((a) => [...fields.map((k) => round(a.player[k])), ...stats.map((k) => round(a[k]))]),
  };
}
export function applySnapshot(r, p) {
  if (
    !p ||
    ![p.tick, p.wave, p.left, p.event].every(Number.isSafeInteger) ||
    p.tick < r.tick ||
    p.tick > 10801 ||
    typeof p.won !== "boolean" ||
    typeof p.done !== "boolean" ||
    !Array.isArray(p.actors) ||
    p.actors.length !== r.actors.length ||
    !p.actors.every(
      (row) =>
        Array.isArray(row) &&
        row.length === fields.length + stats.length &&
        row.every(num) &&
        row[4] >= 0 &&
        row[4] <= 9 &&
        Math.abs(row[0]) < 80 &&
        Math.abs(row[1]) < 80,
    )
  )
    return false;
  if (
    typeof p.rotations !== "string" ||
    p.rotations.length % 11 ||
    p.rotations.length > r.objects.length * 11 ||
    !/^[0-9a-f]*$/.test(p.rotations)
  )
    return false;
  if (
    typeof p.flags !== "string" ||
    typeof p.poses !== "string" ||
    p.flags.length !== r.objects.length ||
    !/^[012357]+$/.test(p.flags) ||
    !/^[0-9a-f]*$/.test(p.poses) ||
    p.poses.length !== (p.flags.match(/[57]/g) || []).length * 12
  )
    return false;
  r.dispatched = !!p.dispatched;
  r.tick = p.tick;
  r.time = p.tick / 60;
  r.wave = p.wave;
  r.event = p.event;
  r.remaining = p.left;
  r.done = p.done;
  r.won = p.won;
  let i = 0;
  const read = (d) => {
    const x = parseInt(p.poses.slice(i, i + d), 16);
    i += d;
    return x;
  };
  for (const o of r.objects) {
    const flag = Number(p.flags[o.id]);
    if (o.meteor && o.phase === "consumed" && flag & 1) o.drop = r.time;
    o.remoteRotation = null;
    o.remoteMotion = !!(flag & 4);
    o.phase = flag & 1 ? "idle" : "consumed";
    o.gold = !!(flag & 2);
    if (flag & 4) {
      o.x = read(4) / 32 - 80;
      o.z = read(4) / 32 - 80;
      o.yaw = read(2) / 40 - Math.PI;
      o.swimY = (read(2) - 120) / 10;
      if (o.walker) {
        o.walker.gait = r.time * 7;
        o.walker.pace = 1;
      }
    } else if (o.phase === "idle") {
      const src = r.origins[o.id];
      o.x = src.x;
      o.z = src.z;
      o.yaw = src.yaw;
      o.swimY = 0;
    }
  }
  for (let j = 0; j < p.rotations.length; j += 11) {
    const id = parseInt(p.rotations.slice(j, j + 3), 16);
    if (r.objects[id])
      r.objects[id].remoteRotation = [3, 5, 7, 9].map(
        (k) => parseInt(p.rotations.slice(j + k, j + k + 2), 16) / 127 - 1,
      );
  }
  r.actors.forEach((a, j) => {
    const row = p.actors[j];
    a.goal = Object.fromEntries(fields.map((k, i) => [k, row[i]]));
    stats.forEach((k, i) => (a[k] = row[fields.length + i]));
    if (!r.received || r.done || a.out || Math.hypot(a.player.x - a.goal.x, a.player.z - a.goal.z) > 6)
      Object.assign(a.player, a.goal);
  });
  r.received = true;
  return true;
}
export function saveRun(r) {
  return {
    dispatched: !!r.dispatched,
    tick: r.tick,
    wave: r.wave,
    event: r.event,
    left: r.remaining,
    done: r.done,
    won: r.won,
    objects: r.objects,
    actors: r.actors.map(({ target, goal, ...a }) => a),
  };
}
export function restoreRun(r, p) {
  if (p.objects.length !== r.objects.length || p.actors.length !== r.actors.length)
    throw Error("Checkpoint mismatch");
  r.dispatched = !!p.dispatched;
  r.tick = p.tick;
  r.time = p.tick / 60;
  r.event = p.event;
  r.wave = p.wave;
  r.remaining = p.left;
  r.done = p.done;
  r.won = p.won;
  r.objects.forEach((o, i) => Object.assign(o, p.objects[i]));
  r.actors.forEach((a, i) => Object.assign(a, p.actors[i]));
}
