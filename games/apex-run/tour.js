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
export const events = titles.map((name, i) => {
  const tier = Math.floor(i / 5),
    variant = i % 5,
    id = "tour-" + (i + 1),
    count = 5 + tier * 3 + variant;
  const route = [],
    checkpointPoints = [],
    stageRanges = [],
    humps = {};
  const length = 110 + tier * 8,
    amp = i === 0 ? 0 : 14 + 7 * tier + variant * 5;
  for (let k = 0; k <= count; k++) {
    const t = k / (count || 1),
      angle = (k - 1) * (0.77 + 0.13 * variant) + tier;
    const z = k < 2 ? 0 : amp * Math.sin(angle) * (variant % 2 ? 1 : -1);
    const y = 4 + tier * 2 + (k < 2 ? 0 : (3 + tier * 2) * Math.sin(t * Math.PI * (variant + 1)));
    route.push({
      x: (k - count / 2) * length,
      y,
      z,
      width: 25 - 2 * tier + 3 * Math.cos(t * Math.PI * 2),
      bank: k < 2 ? 0 : -z * 0.0028 * (tier + 1),
    });
    if (k > 0 && (k === count || (k % 3 === 0 && k < count - 1))) {
      stageRanges.push([checkpointPoints.at(-1) || 0, k]);
      checkpointPoints.push(k);
    }
    if (tier && k % 5 === 3 && k < count - 1) humps[k] = 1 + tier * 1.15;
  }
  const target = Math.round((count * length) / (35 + tier * 1.7) + 5 + tier * 2);
  const medals = ["APEX", "GOLD", "SILVER", "BRONZE", "ROOKIE"].map((name, n) => ({
    name,
    time: Math.ceil(target * [1, 1.16, 1.4, 1.75, 2.5][n]),
    color: [0x55efff, 0xffd454, 0xd6e2ec, 0xd58b55, 0x79d987][n],
  }));
  const effect = ["boost", "grip", "dirt", "ice", "cut"][(variant + tier) % 5];
  return {
    id,
    name,
    tier,
    effect,
    difficulty: series[tier].toUpperCase(),
    description:
      ["Build speed", "Bank through crests", "Control the slide", "Thread the gates", "Carry momentum"][
        tier
      ] +
      " · " +
      effect.toUpperCase() +
      " section",
    courseVersion: 1,
    storage: { pb: "apex-run:" + id + ":pb", replay: "apex-run:" + id + ":ghost" },
    replayVersion: 10,
    replayBounds: 2500,
    replayHz: 30,
    replayMaxSeconds: 300,
    checkpointCount: checkpointPoints.length,
    medals,
    status: "playable",
    definition: { route, checkpointPoints, stageRanges, humps, jumpSegment: 3 },
    half: (count * length) / 2 + 140,
  };
});
export function challenges(date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000);
  return [events[(day * 13 + 7) % 21], events[(Math.floor((day + 3) / 7) * 11 + 3) % 21]];
}
