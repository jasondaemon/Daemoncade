import { fullLayout } from "./grand-tour.js?v=8";
import { buildStuntLoop } from "./stunt-loop.js?v=0.6.0-tour";
export const sprint = new URLSearchParams(globalThis.location?.search).get("sprint") === "1";
export const loopShape = { height: 37, width: 14, approach: 144, exit: 144, step: 0.5, separation: 16 };
const loopSamples = buildStuntLoop(loopShape).samples;
export const loopSteps = loopSamples.length - 1;
// Routes use metres and a shared road frame for visuals, physics and checkpoint tests.
export const series = ["Green", "Blue", "Red", "Black", "Apex"];
const titles = [
  "Slipstream",
  "Kite",
  "Sweep",
  "Cold Front",
  "Parade",
  "Breakwater",
  "Switch",
  "Glasshouse",
  "Sidewinder",
  "Golden Hour",
  "Ember",
  "Quarry",
  "Crosswind",
  "Cascade",
  "Helix",
  "Signal Loss",
  "Rimshot",
  "Frostbite",
  "Night Shift",
  "Redline",
  "Overdrive",
];
// Survey notes: absolute heading of each leg in degrees, with J for a
// straight gap and L for a loop finale. Heights are metres above the infield.
const layouts = [
  ["boost", "Launch straight into a long right", [0, 0, 9, 21, 24, 17], [5, 5, 5, 7, 9, 7, 5]],
  ["grip", "Climb the kite and dive left", [0, 0, 16, 34, 20, -5, -24, -24], [5, 5, 6, 14, 23, 22, 14, 7, 7]],
  ["boost", "First flight over the cut", [0, 0, "J", 0, -16, -27, -27], [6, 6, 6, 6, 6, 10, 13, 13]],
  ["ice", "Straighten up before the ice", [0, 0, 0, -15, -36, -34, -10, 8, 8]],
  ["grip", "Stadium horseshoe", [0, 0, 25, 55, 88, 122, 153, 180, 180]],
  [
    "boost",
    "Channel jump and a climbing right",
    [0, 0, "J", 0, 24, 48, 72, 70, 46, 38],
    [6, 6, 6, 6, 6, 12, 22, 32, 34, 27, 22],
  ],
  ["grip", "Cut back through two banked bends", [0, 0, -31, -60, -66, -35, 0, 32, 59, 76, 76]],
  [
    "cut",
    "Coast downhill into the glass loop",
    [0, 0, 0, 18, 42, 45, 24, 0, 0, "L"],
    [26, 26, 22, 12, 6, 6, 7, 8, 8, 8, 8],
  ],
  ["dirt", "Find the rhythm through the esses", [0, 0, 16, 36, 16, -16, -36, -16, 16, 36, 36]],
  ["boost", "Carry speed across twin spans", [0, 0, "J", 0, -21, -42, -42, "J", -42, -18, 0, 0]],
  [
    "boost",
    "Climb high and bank back under power",
    [0, 0, 34, 66, 95, 128, 164, 196, 210, 190, 160, 146],
    [5, 5, 6, 10, 18, 29, 37, 38, 32, 21, 12, 7, 7],
  ],
  [
    "grip",
    "Dive into the quarry and jump out",
    [0, 0, -35, -72, -107, -107, "J", -107, -74, -36, 0, 0],
    [35, 35, 34, 24, 12, 7, 7, 7, 7, 12, 20, 26, 26],
  ],
  ["ice", "Ice run into a sweeping loop", [0, 0, 0, 18, 54, 82, 56, 16, -18, -32, -32, "L"]],
  [
    "boost",
    "Three waterfalls in succession",
    [0, 0, "J", 0, 23, 23, "J", 23, 0, 0, "J", 0, 0],
    [36, 36, 36, 36, 32, 24, 22, 22, 18, 9, 7, 7, 7, 7],
  ],
  [
    "grip",
    "Descending spiral and vertical finale",
    [0, 0, 35, 73, 111, 149, 187, 225, 263, 299, 327, 327, "L"],
    [46, 46, 45, 40, 35, 30, 25, 20, 14, 9, 7, 7, 7, 7],
  ],
  [
    "cut",
    "Dead throttle into a banked reversal",
    [0, 0, 0, -27, -71, -115, -157, -191, -191, "J", -191, -155, -120, -120],
  ],
  [
    "grip",
    "Ride the rim and reverse direction",
    [0, 0, 44, 88, 132, 176, 176, 141, 99, 55, 11, -33, -64, -64],
  ],
  ["ice", "Frozen launch and a double jump", [0, 0, 0, 24, 48, 48, "J", 48, 15, -25, -25, "J", -25, -25]],
  ["dirt", "Night slalom to the loop", [0, 0, -22, -48, -18, 22, 48, 18, -22, -48, -20, 15, 15, "L"]],
  [
    "boost",
    "Jump, bank hard left, then invert",
    [0, 0, "J", 0, -40, -80, -122, -158, -158, "J", -158, -122, -82, -82, "L"],
  ],
  [
    "boost",
    "Twin gaps, rising switchbacks and a loop",
    [0, 0, "J", 0, 35, 77, 119, 155, 155, "J", 155, 116, 73, 30, -9, -9, "L"],
    [6, 6, 6, 6, 10, 19, 29, 35, 35, 35, 35, 30, 22, 14, 8, 7, 7, 7],
  ],
];
// Full tour only. Each selected jump moves the following gate into the gap.
const ringLegs = {
  "tour-3": [5], "tour-6": [13], "tour-9": [31], "tour-13": [34],
  "tour-14": [6, 10], "tour-17": [23], "tour-19": [10, 26, 42], "tour-21": [9, 37],
};
function design(name, i, short) {
  const tier = Math.floor(i / 5),
    [effect, description, legs, heights, walls = [], exposed = [], lengths = {}] = short ? layouts[i] : fullLayout(i, layouts[i]),
    id = "tour-" + (i + 1),
    count = legs.length;
  const route = [],
    checkpointPoints = [],
    stageRanges = [],
    humps = {};
  const jumps = [],
    loops = [],
    loop = legs.at(-1) === "L";
  let x = 0,
    z = 0,
    heading = 0;
  for (let k = 0; k <= count; k++) {
    const leg = legs[k],
      next = typeof leg === "number" ? leg : heading;
    const turn = next - heading,
      bank = Math.max(-0.38, Math.min(0.38, -turn * 0.009));
    const width =
      (!short &&
      k > 4 &&
      k < count - 1 &&
      Math.abs(turn) < 18 &&
      typeof leg === "number" &&
      legs[k - 1] !== "L" &&
      k % 7 < 2
        ? 19
        : 26) -
      tier * 2 +
      Math.min(6, Math.abs(turn) * 0.15);
    const ledge = exposed.some(j => k === j || k === j + 1);
    route.push({ x, z, width: ledge ? 22 - 2 * tier : width, bank, y: heights?.[k] ?? 8 + tier * 2 });
    if (leg === "L") loops.push(k);
    if (leg === "J") jumps.push(k);
    if (k > 0 && (k === count || (k % 3 === 0 && k < count - 1))) {
      // Leave a full acceleration leg after a standing checkpoint retry.
      let gate = k;
      while (gate > 0 && (legs[gate] === "J" || walls.includes(gate - 1) ||
        exposed.includes(gate) || exposed.includes(gate - 1))) gate--;
      if (gate > (checkpointPoints.at(-1) ?? 0)) {
        stageRanges.push([checkpointPoints.at(-1) || 0, gate]);
        checkpointPoints.push(gate);
      }
    }
    if (k === count) break;
    heading = next;
    const exit = leg === "L" && !short ? loopSamples.at(-1) : null;
    const metres =
      leg === "J"
        ? 192
        : leg === "L"
          ? (exit?.x ?? 288)
          : short
            ? 118 + tier * 6
            : lengths[k] ?? (k < 2 ? 135 : Math.abs(turn) >= 32 ? 106 : 120);
    if (exit) {
      x -= Math.sin((heading * Math.PI) / 180) * exit.z;
      z += Math.cos((heading * Math.PI) / 180) * exit.z;
    }
    x += Math.cos((heading * Math.PI) / 180) * metres;
    z += Math.sin((heading * Math.PI) / 180) * metres;
  }
  // Put a recovery gate beyond a late inversion, on the flat run-out.
  const exit = loops.at(-1) + 1;
  if (!short && !loop && exit > checkpointPoints.at(-2)) {
    checkpointPoints.splice(-1, 0, exit);
    stageRanges.splice(-1, 1, [checkpointPoints.at(-3), exit], [exit, count]);
  }
  const rings = short ? [] : (ringLegs[id] ?? []).map(leg => ({
    leg, gate: checkpointPoints.findIndex(k => k > leg),
    radius: 7 - tier * .65,
  }));
  const ringFinish = rings.find(r => r.gate === checkpointPoints.length - 1);
  const version = short ? 2 : rings.length ? 5 : 4;
  const distance = (
    route
      .slice(1, ringFinish ? ringFinish.leg + 2 : undefined)
      .reduce(
        (sum, p, k) =>
          sum +
          (k === ringFinish?.leg ? 192 * 32 / 88 : loops.includes(k)
            ? loopSamples.at(-1).distance
            : Math.hypot(p.x - route[k].x, p.y - route[k].y, p.z - route[k].z)),
        0,
      ) / 1000
  ).toFixed(1);
  const center = (key) => (Math.min(...route.map((p) => p[key])) + Math.max(...route.map((p) => p[key]))) / 2;
  const cx = center("x"),
    cz = center("z");
  for (const p of route) {
    p.x -= cx;
    p.z -= cz;
  }
  const half = (key) => Math.ceil(Math.max(...route.map((p) => Math.abs(p[key]))) + 175);
  // Rounded up from full-course 69 m/s benchmark runs including launch.
  const target = short
    ? [17, 23, 19, 24, 23, 26, 30, 29, 30, 30, 31, 32, 34, 33, 36, 37, 37, 37, 39, 42, 47][i]
    : [58, 58, 63, 60, 68, 69, 74, 76, 69, 70, 74, 71, 77, 86, 86, 89, 89, 97, 99, 90, 114][i];
  const medals = ["APEX", "GOLD", "SILVER", "BRONZE", "ROOKIE"].map((name, n) => ({
    name,
    time: Math.ceil(target * [1, 1.16, 1.4, 1.75, 2.5][n]),
    color: [0x55efff, 0xffd454, 0xd6e2ec, 0xd58b55, 0x79d987][n],
  }));
  return {
    id,
    name,
    tier,
    short,
    distance,
    effect,
    difficulty: series[tier].toUpperCase(),
    description: description + " · " + effect.toUpperCase(),
    courseVersion: version,
    storage: {
      pb: "apex-run:" + id + ":v" + version + ":pb",
      replay: "apex-run:" + id + ":v" + version + ":ghost",
    },
    replayVersion: version + 9,
    replayBounds: 2500,
    replayHz: 30,
    replayMaxSeconds: 300,
    checkpointCount: checkpointPoints.length,
    medals,
    status: "playable",
    definition: {
      route,
      checkpointPoints,
      stageRanges,
      humps,
      jumps,
      loop,
      loops,
      walls,
      exposed,
      rings,
      jumpSegment: jumps[0] ?? 3,
    },
    half: half("x"),
    depth: half("z"),
  };
}
export const sprints = titles.map((name, i) => design(name, i, true));
export const fullTour = titles.map((name, i) => design(name, i, false));
export const events = sprint ? sprints : fullTour;
export function challenges(date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000);
  return [events[(day * 13 + 7) % 21], events[(Math.floor((day + 3) / 7) * 11 + 3) % 21]];
}
