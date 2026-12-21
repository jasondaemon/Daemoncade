import { events, sprints, fullTour } from "./tour.js?v=8";
import { TRACK_CATALOG } from "./track-catalog.js?v=0.6.0-tour8";
export const courses = [...events, ...TRACK_CATALOG];
export const paints = [0xffb820, 0x33eaff, 0xfa4463, 0x95ef50, 0xbc84ff, 0xfefefe, 0xfb7a28, 0x50a0ff];
export function raceCourse(index, duration) {
  return duration === 60 && sprints[index] ? sprints[index] : (fullTour[index] ?? courses[index]);
}
export function validPose(a, index, duration) {
  return (
    Array.isArray(a) &&
    a.length === 10 &&
    a.every(Number.isFinite) &&
    a.slice(0, 3).every((n) => Math.abs(n) < 3000) &&
    Math.abs(Math.hypot(...a.slice(3, 7)) - 1) < 0.02 &&
    Number.isInteger(a[7]) &&
    a[7] >= 0 &&
    a[7] <= raceCourse(index, duration).checkpointCount &&
    a[8] >= 0 &&
    a[8] <= 3600 &&
    [0, 1].includes(a[9])
  );
}
export function rank(slots, best, points, final = false) {
  return [...slots].sort(
    (a, b) => (final && points[b] - points[a]) || (best[a] || Infinity) - (best[b] || Infinity) || a - b,
  );
}
export function validGrid(g) {
  return (
    g &&
    Number.isInteger(g.index) &&
    !!courses[g.index] &&
    [1, 3].includes(g.rounds) &&
    Number.isInteger(g.heat) &&
    g.heat >= 0 &&
    g.heat < g.rounds &&
    [60, 180, 300].includes(g.duration) &&
    ["loading", "live", "podium", "end"].includes(g.phase) &&
    Number.isFinite(g.left) &&
    g.left >= 0 &&
    g.left <= 304000 &&
    [g.best, g.points, g.poses].every((a) => Array.isArray(a) && a.length === 8) &&
    [...g.best, ...g.points].every((n) => Number.isFinite(n) && n >= 0 && n <= 3600) &&
    g.poses.every((a) => a === null || validPose(a, g.index, g.duration))
  );
}
export function score(g, slot, pose) {
  if (
    g.phase !== "live" ||
    g.left <= 0 ||
    g.left > g.duration * 1000 ||
    !validPose(pose, g.index, g.duration)
  )
    return;
  const old = g.poses[slot],
    count = raceCourse(g.index, g.duration).checkpointCount;
  if (pose[7] > (old?.[7] || 0) + 1) return;
  g.poses[slot] = pose;
  const t = pose[8];
  if (
    pose[7] === count &&
    pose[9] &&
    t > 3 &&
    t <= g.duration - g.left / 1000 + 0.5 &&
    (!g.best[slot] || t < g.best[slot])
  )
    g.best[slot] = t;
}
