// Each row describes the remainder of the course in absolute headings.
// J carries the previous heading over a gap, L follows it through a loop.
// Heights are surveyed at the indicated leg boundaries and eased between them.
const sections = [
  [
    "Slingshot around the lake, then clear the bridge",
    [37, 59, 84, 109, 137, 158, 170, 170, "J", 170, 150, 132, 146, 164, 164],
    { 0: 5, 6: 26, 10: 26, 15: 7 },
  ],
  [
    "Climb the ridge and dive through the return gates",
    [-46, -75, -105, -137, -161, -161, "J", -161, -135, -107, -87, -104, -132, -148, -148],
    { 0: 7, 4: 43, 8: 43, 13: 6 },
  ],
  [
    "Twin flights separated by a downhill slalom",
    [-10, 16, 42, 66, 85, 65, 37, 15, 15, "J", 15, 43, 67, 81, 81],
    { 0: 13, 4: 37, 8: 8, 12: 8, 15: 17 },
  ],
  [
    "Ice shelf to a banked valley descent",
    [33, 62, 91, 122, 154, 184, 199, 187, 160, 133, 106, 106, "J", 106, 127, 149, 149],
    { 0: 8, 6: 52, 11: 9, 17: 9 },
  ],
  [
    "Two horseshoes and the first inversion",
    [180, "L", 180, 158, 134, 106, 79, 53, 25, 0, -16, 0, 23, 47, 47],
    { 0: 8, 3: 8, 8: 38, 15: 8 },
  ],
  [
    "Leap the channel, crest the headland and jump home",
    [63, 95, 129, 163, 193, 193, "J", 193, 167, 137, 103, 76, 76, "J", 76, 54, 33, 33],
    { 0: 22, 4: 41, 8: 41, 12: 7, 18: 7 },
  ],
  [
    "Bank from side to side, then take the high pass",
    [104, 139, 174, 201, 201, "J", 201, 171, 135, 99, 63, 32, 32, "L", 32, 63, 88, 88],
    { 0: 10, 4: 29, 7: 29, 11: 9 },
  ],
  [
    "Exit the loop into a climbing left and a ridge jump",
    [0, -25, -57, -89, -118, -148, -168, -168, "J", -168, -140, -105, -72, -53, -67, -96, -96],
    { 0: 8, 1: 8, 7: 45, 10: 45, 15: 6 },
  ],
  [
    "Vary the tempo through two slaloms and a corkscrew turn",
    [13, -21, -47, -47, "J", -47, -15, 24, 60, 96, 131, 166, 186, 165, 128, 95, 73, 73],
    { 0: 10, 6: 10, 11: 46, 18: 7 },
  ],
  [
    "Sunset spans into a sweeping loop approach",
    [31, 63, 96, 128, 152, 152, "J", 152, 123, 88, 59, 69, 99, 124, 124, "L"],
    { 0: 10, 5: 35, 8: 35, 13: 9 },
  ],
  [
    "Crest the furnace, dive and invert under power",
    [111, 75, 38, 13, 8, 8, "L", 8, 42, 78, 110, 135, 145, 145, "J", 145, 116, 84, 84],
    { 0: 7, 4: 30, 8: 30, 13: 8, 19: 8 },
  ],
  [
    "Quarry floor to a narrow summit and the drop back",
    [32, 69, 106, 106, 91, 91, "J", 91, 58, 20, -14, -44, -56, -56, "J", -56, -22, 11, 43, 43],
    { 0: 26, 5: 57, 8: 57, 13: 6, 20: 6 },
  ],
  [
    "Break out of the loop and thread the cliff gates",
    [-32, -5, 30, 66, 103, 140, 157, 157, "J", 157, 126, 88, 51, 19, 19, "J", 19, 52, 88, 88],
    { 0: 12, 1: 12, 7: 46, 10: 46, 14: 7 },
  ],
  [
    "Three drops then climb the switchbacks to a fourth flight",
    [38, 76, 114, 154, 184, 184, "J", 184, 150, 113, 76, 40, 0, -16, 0, 32, 65, 65, "L"],
    { 0: 7, 5: 33, 8: 33, 13: 61, 17: 16 },
  ],
  [
    "Spiral through the loop and escape via the viaduct",
    [327, 354, 390, 426, 462, 487, 487, "J", 487, 452, 417, 382, 347, 322, 322, "J", 322, 356, 389, 389],
    { 0: 7, 1: 7, 6: 32, 9: 32, 14: 13 },
  ],
  [
    "Engine cut, elevated traverse and a neon loop",
    [
      -134,
      -160,
      -189,
      -224,
      -253,
      -253,
      "L",
      -253,
      -224,
      -190,
      -149,
      -114,
      -114,
      "J",
      -114,
      -145,
      -185,
      -225,
      -262,
      -262,
      "J",
      -262,
      -262,
    ],
    { 0: 14, 5: 53, 8: 53, 12: 9, 15: 9, 19: 32 },
  ],
  [
    "Follow the outer rim to the double crest",
    [-11, 24, 62, 99, 99, "J", 99, 65, 25, -16, -52, -52, "J", -52, -20, 18, 58, 96, 96, "L"],
    { 0: 14, 4: 42, 7: 42, 11: 7, 14: 7, 18: 26 },
  ],
  [
    "Frozen bridges, a downhill loop and the final hairpin",
    [
      -58,
      -98,
      -138,
      -177,
      -201,
      -201,
      "L",
      -201,
      -168,
      -128,
      -92,
      -60,
      -60,
      "J",
      -60,
      -97,
      -138,
      -180,
      -218,
      -240,
      -240,
    ],
    { 0: 14, 5: 40, 8: 40, 12: 6, 15: 6, 21: 35 },
  ],
  [
    "Slalom between towers, invert and chase the skyline",
    [15, 52, 93, 133, 171, 193, 193, "J", 193, 158, 118, 82, 42, 12, 12, "J", 12, 48, 86, 123, 157, 157],
    { 0: 14, 1: 14, 6: 46, 9: 46, 14: 7, 17: 7, 22: 30 },
  ],
  [
    "Double flight into the loop, then the canyon wall",
    [-82, -45, -4, 35, 71, 71, "J", 71, 37, -4, -45, -84, -103, -103, "J", -103, -62, -21, 18, 54, 54, "L"],
    { 0: 14, 1: 14, 5: 47, 8: 47, 13: 8, 16: 8, 20: 35 },
  ],
  [
    "Two inversions, four gaps and the summit descent",
    [
      -9,
      26,
      66,
      106,
      142,
      161,
      161,
      "J",
      161,
      129,
      87,
      45,
      4,
      -28,
      -28,
      "J",
      -28,
      9,
      49,
      89,
      130,
      168,
      168,
      "L",
    ],
    { 0: 7, 1: 7, 6: 62, 9: 62, 14: 25, 17: 25, 22: 8 },
  ],
];

export function fullLayout(index, [effect, , opening, profile]) {
  const [description, extension, levels] = sections[index];
  if (index === 14) opening = [0, 0, 35, 75, 115, 155, 195, 235, 275, 304, 327, 327, "L"];
  if (index === 16) opening = [0, 0, 44, 88, 132, 176, 176, 141, 99, 55, 11, -26, -31, -31];
  const heights = profile?.slice(0, opening.length + 1) ?? Array(opening.length + 1).fill(levels[0]);
  let from = 0;
  for (let k = 1; k <= extension.length; k++) {
    if (levels[k] === undefined) continue;
    for (let j = from + 1; j <= k; j++) {
      const t = (j - from) / (k - from);
      heights.push(levels[from] + (levels[k] - levels[from]) * t * t * (3 - 2 * t));
    }
    from = k;
  }
  while (heights.length <= opening.length + extension.length) heights.push(levels[from]);
  return [effect, description, [...opening, ...extension], heights];
}
