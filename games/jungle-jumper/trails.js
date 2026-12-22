export const camps = [2, 26, 44, 80, 104, 124];
export const ground = [
  [-14, 9, 0],
  [11, 19.5, 0],
  [21.5, 26, 1],
  [26, 31, 0],
  [41, 50, 0],
  [53, 62, 0],
  [64, 71, 1],
  [76, 86, 0],
  // The lower route passes under the same stretch of trail.
  [49, 56, -5],
  [58, 65, -5],
  [66, 71, -4],
  [71, 73.8, -2.4],
  [73.8, 76, -1],
  [94, 101, 0],
  [101, 109, 1],
  [111, 121, 1],
  [121, 130, 0],
  [132, 138, 0.3],
  [141, 147, 0.7],
  [149, 155, 0],
  [158, 179, 0],
];
export const bridge = [
  [86, 89, 0],
  [89, 92, 0],
  [92, 94, 0],
];
export const snakes = [15.7, 57.6, 96, 115];
export const items = [];
function trail(y, xs) {
  for (const x of xs) items.push({ x, y: y + 0.8 });
}
trail(0, [5, 6, 7, 12, 13]);
trail(1, [22, 23, 24]);
trail(0, [28, 29, 43, 44, 47, 48, 54, 58, 59, 78, 79, 83, 88, 90, 92, 99]);
trail(-5, [51, 52, 53, 59, 60, 61]);
trail(-4, [67, 68]);
trail(1, [67, 68, 69]);
trail(1, [103, 104, 107, 112, 115]);
trail(0, [119, 120, 123, 128, 129, 150, 152, 154, 160, 161]);
trail(0.3, [134, 135]);
trail(0.7, [143, 144]);
items.push(
  { x: 23, y: 3, relic: "Sun" },
  { x: 62, y: -3.7, relic: "Tide" },
  { x: 109.9, y: 3.1, relic: "Sky" },
);

// Platforms are [left edge, right edge, elevation, optional interaction].
// Keep the preview's pickup order intact so existing checkpoints still load.
export const floorAt = (trail, x) => trail.ground.find(([a, b]) => a <= x && x <= b)?.[2] ?? 0;
function trailData(name, description, ground, camps, snakes, vine, bloom, shrine, finish, relics, chase) {
  const items = [];
  for (const [a, b, y, kind] of ground) {
    const start = Math.max(4, a + 1),
      end = Math.min(finish, b - (kind === "spring" ? 3 : 1));
    for (let x = start; x <= end; x += 2)
      if (!snakes.some((n) => Math.abs(n - x) < 1.25)) items.push({ x, y: y + 0.8 });
  }
  relics.forEach(([x, y], i) => items.push({ x, y, relic: ["Sun", "Tide", "Sky"][i] }));
  return {
    name,
    description,
    ground,
    camps,
    snakes,
    targets: snakes.map((x) => ({ kind: "viper", x })),
    vine,
    bloom,
    shrine,
    finish,
    items,
    chase,
    bridge: [
      [bloom, bloom + 3, 0],
      [bloom + 3, bloom + 6, 0],
      [bloom + 6, bloom + 8, 0],
    ],
  };
}
export const trails = [
  {
    name: "Emerald Wilds",
    description: "A hidden path beneath the canopy leads to the lost Tide relic.",
    ground,
    camps,
    snakes,
    targets: snakes.map((x) => ({ kind: "viper", x })),
    items,
    bridge,
    vine: 36,
    bloom: 86,
    shrine: 125,
    finish: 164,
    chase: "Flood",
  },
  trailData(
    "Sunken Gardens",
    "Run over blue lilies to spring across the flooded gardens.",
    [
      [-14, 12, 0, "spring"],
      [17, 24, 1],
      [26, 36, 0],
      [38, 45, 0, "spring"],
      [50, 57, 2],
      [60, 68, 0],
      [76, 87, 0],
      [90, 98, 0],
      [108, 119, 0, "spring"],
      [124, 131, 1],
      [134, 144, 0],
      [147, 155, 0, "spring"],
      [160, 167, 1],
      [170, 188, 0],
    ],
    [2, 39, 62, 80, 111, 139],
    [31, 83],
    103,
    68,
    140,
    176,
    [
      [14, 5],
      [58.4, 5],
      [157, 4.9],
    ],
    "Tidal surge",
  ),
  trailData(
    "Echo Grotto",
    "Cracked amber shelves fall away. Keep moving to reach the old mines.",
    [
      [-14, 10, 0],
      [12, 17, 0, "crack"],
      [19, 24, 1, "crack"],
      [27, 36, 0],
      [46, 54, 0],
      [57, 63, 1, "crack"],
      [65, 70, 2, "crack"],
      [73, 82, 0, "spring"],
      [87, 96, 1],
      [99, 107, 0],
      [115, 123, 0],
      [126, 132, 0, "crack"],
      [135, 140, 1, "crack"],
      [143, 154, 0],
      [157, 163, 1, "crack"],
      [166, 172, 0, "crack"],
      [175, 194, 0],
    ],
    [2, 30, 48, 76, 101, 117, 148],
    [91],
    41,
    107,
    149,
    182,
    [
      [18, 3],
      [67, 4],
      [164.5, 3.8],
    ],
    "Rockslide",
  ),
  trailData(
    "Cloudspire",
    "Spread the leaf glider. Hold Jump across the rising currents.",
    [
      [-14, 11, 0, "wind"],
      [17, 26, 0],
      [29, 37, 1, "wind"],
      [43, 50, 0],
      [53, 63, 0],
      [71, 79, 0, "spring"],
      [84, 92, 2, "wind"],
      [98, 106, 0],
      [116, 125, 0],
      [128, 135, 1, "crack"],
      [138, 148, 0, "wind"],
      [154, 162, 0],
      [165, 171, 0, "wind"],
      [177, 198, 0],
    ],
    [2, 20, 55, 74, 100, 119, 141],
    [58],
    111,
    63,
    142,
    185,
    [
      [14, 2.6],
      [81, 4.9],
      [151, 2.65],
    ],
    "Storm",
  ),
  trailData(
    "Ember Vault",
    "Cross the fire vents and carry the last light out of the mountain.",
    [
      [-14, 10, 0],
      [13, 19, 1, "crack"],
      [22, 30, 0, "spring"],
      [35, 43, 1, "wind"],
      [49, 58, 0],
      [68, 76, 0, "crack"],
      [79, 86, 1],
      [89, 98, 0],
      [106, 114, 0, "wind"],
      [120, 128, 0, "crack"],
      [131, 141, 0, "spring"],
      [146, 154, 2],
      [157, 166, 0],
      [169, 175, 0, "crack"],
      [178, 185, 0, "wind"],
      [191, 199, 0, "spring"],
      [204, 211, 1],
      [214, 236, 0],
    ],
    [2, 24, 52, 81, 92, 108, 134, 160],
    [95, 150],
    63,
    98,
    161,
    222,
    [
      [32, 4.9],
      [117, 2.5],
      [201, 4.8],
    ],
    "Lava",
  ),
];
