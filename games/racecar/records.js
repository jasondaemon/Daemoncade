// Timed solo laps are independent of championship standings and the cash economy.
export function recordKey(p) {
  return p.circuit * 4 + (p.series[p.circuit]?.round || 0);
}
export function restoreRecords(old, p) {
  p.tuning = {};
  p.livery = {};
  p.number = {};
  p.bests = {};
  p.trophies = {};
  p.contracts = [];
  for (const id of p.owned) {
    p.tuning[id] = [-1, 1].includes(old.tuning?.[id]) ? old.tuning[id] : 0;
    if ([1, 2, 3].includes(old.livery?.[id])) p.livery[id] = old.livery[id];
    if (Number.isInteger(old.number?.[id]) && old.number[id] > 0 && old.number[id] <= 99)
      p.number[id] = old.number[id];
    if (Array.isArray(old.contracts) && old.contracts.includes(id)) p.contracts.push(id);
  }
  for (let i = 0; i < 20; i++)
    if (old.bests?.[i] > 0 && Number.isFinite(old.bests[i]) && old.bests[i] < 1000) p.bests[i] = old.bests[i];
  for (const i of p.podiums) if ([1, 2, 3].includes(old.trophies?.[i])) p.trophies[i] = old.trophies[i];
}
export function contract(car) {
  const goal = Math.round(66 * car.speed * 3.6 * 0.87);
  return { goal, label: car.name + " works challenge · reach " + goal + " km/h and finish clean" };
}
export function completeContract(p, r) {
  if (
    r.phase !== "finished" ||
    r.collisions ||
    p.contracts.includes(r.car.id) ||
    !(r.peak >= contract(r.car).goal)
  )
    return false;
  p.contracts.push(r.car.id);
  return true;
}
export function sampleTrial(r) {
  if (r.phase !== "playing") return;
  const frame = Math.floor(r.time * 10);
  const p = r.player;
  if (frame === r.trace.length)
    r.trace.push([Math.round(p.z * 100), Math.round(p.x * 1000), Math.round((p.headingError || 0) * 1000)]);
  const prev = r.replay?.[frame],
    next = r.replay?.[frame + 1];
  if (!prev || !next) {
    r.ghost = null;
    return;
  }
  const mix = (i) => prev[i] + (next[i] - prev[i]) * (r.time * 10 - frame);
  r.ghost = {
    id: "paceGhost",
    carId: r.ghostCar,
    z: mix(0) / 100,
    x: mix(1) / 1000,
    headingError: mix(2) / 1000,
    speed: Math.max(0, (next[0] - prev[0]) * 0.1),
  };
}
export function ghostKey(p, id) {
  return "racecar.ghost.v1." + p.difficulty + "." + id;
}
export function loadGhost(p, r, storage) {
  try {
    const data = JSON.parse(storage.getItem(ghostKey(p, r.record)));
    if (
      Number.isFinite(data.time) &&
      data.time === p.bests[r.record] &&
      p.owned.includes(data.car) &&
      Array.isArray(data.trace) &&
      data.trace.length <= 6000 &&
      data.trace.every(
        (a) =>
          Array.isArray(a) &&
          a.length === 3 &&
          a.every(Number.isFinite) &&
          Math.abs(a[2]) < 4000 &&
          Math.abs(a[1]) <= 1300 &&
          a[0] >= 0 &&
          a[0] <= r.goal * 100 + 1,
      )
    ) {
      r.replay = data.trace;
      r.ghostCar = data.car;
    }
  } catch {}
}
export function saveTrial(p, r, storage) {
  if (
    r.phase !== "finished" ||
    !r.trial ||
    r.car.id === "ufo" ||
    r.player.finish >= (p.bests[r.record] || Infinity)
  )
    return false;
  p.bests[r.record] = r.player.finish;
  try {
    storage.setItem(
      ghostKey(p, r.record),
      JSON.stringify({ car: r.car.id, time: r.player.finish, trace: r.trace }),
    );
  } catch {
    r.noReplay = true;
  }
  return true;
}
