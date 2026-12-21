// Each token is a leg. Headings are absolute degrees, :H sets the elevation
// at entry and /D sets distance in metres for crossing clearance. J and L hold heading and height. W banks two legs into a wall,
// X opens the rails for a precision bend. Finish with a straight run-out.
const routes = [
  ["Climb the lake wall, jump the inlet and dive into the loop",
   "0:6 0 30 67 103 134 134 J:60 134 97/118 57/190 17 -18 -18 L:10 -18 -58 W-98 -138 -172 -172 J:46 -172 -137 -100 -100:10"],
  ["Launch off the kite, spiral down and fly back over the approach",
   "0:8 0 J:8 0 36 78 W120 162 204 246 288 330 360 360 L:82 360 324 285 245 216 216 J:18 216 253 292 328 328:44"],
  ["Two-step ridge jump into a diving S and a valley loop",
   "0:16 0 32 60 60 J:53 60 34 34 J:34 34 -8 -53 -98 -135 -135 L:8 -135 -94 W-51 -8 35 71 71 J:62 71 34 0 0:11"],
  ["Ice into a climbing left, then reverse the bank above the valley",
   "0:12 0 0 -37 W-82 -127 -172 -205 -205 L:78 -205 -162 -119 -76 -33 -33 J:12 -33 -69 W-110 -151 -187 -187 J:64 -187 -149 -109 -109:14"],
  ["Climb through the grandstands and invert on both sides of the stadium",
   "0:8 0 L:8 0 39 W84 129 172 180 180 J:72 180 222 267/178 312 350/94 350 L:24 350 308 263 218 180 180 J:88 180 144 108 108:28"],
  ["Clear the channel, wrap around the lighthouse and jump back",
   "0:8 0 J:8 0 40 85 130 175 220 265/166 310 350 350 J:92 350 311 W268 225 182 148 148 L:12 148 192 237 282 322 322 J:78 322 287 247 247:15"],
  ["Reverse the wall ride twice before the twin inversions",
   "0:8 0 -38 W-84 -130 -169 -169 J:70 -169 -128 W-82 -36 6 6 L:14 6 51 W97/178 143 188 188 J:94 188 146 105 105 L:32 105 62 19 -24 -24:9"],
  ["Power cut at the crest, glass loop below, second loop on the roof",
   "0:82 0 0 34/94 76 106 106 L:8 106 65 19 -27 -69 -69 J:70 -69 -26 W20 66 112 158 201 201 L:106 201 243/190 287 325 325 J:42 325 283 241 241:10"],
  ["Slalom up the spine and drop through the first open bend",
   "0:10 0 36 0 -38 0 38 38 J:86 38 0 X-40/154 -80 -118 -118 L:16 -118 -76 W-30 16 62 108 149 149 J:98 149 108 65 22 -17 -17 J:44 -17 -17"],
  ["Jump the sunset spans and thread a high figure eight",
   "0:14 0 J:14 0 -42 -87 -132 -177 -222 -267 -312 -357 -357 J:87 -357 -315 W-270 -225 -180 -135 -90 -45 0 0 L:21 0 -40 X-84 -128 -164 -164 J:80 -164 -164"],
  ["Climb the furnace wall, cross the rim and invert on the way down",
   "0:8 0 43 W90 137 184 231 278 325 360 360 L:98 360 320 X275 230 188 188 J:25 188 231 W278 325 372 415 415 J:90 415 374 330 330 L:12 330 330"],
  ["Dive to the quarry floor, then switch back above the pit",
   "0:103 0 -41 -87 -133 -170 -170 J:16 -170 -126 W-80 -34 10 10 L:68 10 -35 X-82 -129 -170 -170 J:112 -170 -126 -80 -34 10 10 J:30 10 -32 -78 -122 -122:70"],
  ["Icy summit approach to two exposed cliff turns",
   "0:12 0 0 40 W87 134 180 180 L:77 180 138 94/118 94 J:42 94 53 X8 -37 -80 -80 J:105 -80 -36 W11 58 102 102 L:15 102 59 X14 -31 -75 -75 J:82 -75 -75"],
  ["Staircase of four drops, then climb back to the skyline",
   "0:116 0 J:116 0 35 35 J:90 35 0 0 J:62 0 -38 -38 J:31 -38 -80 W-126 -172 -217 -217 L:9 -217 -174 X-130 -86 -43 0 0 J:108 0 43/166 86 129 129 L:44 129 129"],
  ["Wind twice around the tower and exit across your own line",
   "0:10 0 45 90 135 180 225 270 315 360 405 450 495 540 585 630 675 720 720 L:131 720 677 X632 587 542 542 J:66 542 585 W631 677 720 720 L:15 720 679 637 637 J:72 637 637"],
  ["Coast down the blackout chute and hold the exposed rooftop esses",
   "0:97 0 0 -44 W-92 -140/154 -182 -182 J:14 -182 -139 -92/190 -45/142 0 0 L:102 0 43 X89 135 179 179 J:38 179 138 94 49 8 8 J:111 8 -32/154 X-77/190 -122 -164 -164 L:16 -164 -164"],
  ["Rim to rim across two open switchbacks and a triple inversion",
   "0:10 0 L:10 0 44 W92 140 180 180 J:83 180 138 X90 42 0 0 L:24 0 -43 -89/154 -135 -178 -178 J:122 -178 -136 X-90 -44 0 0 J:52 0 41 87 133 176 176 L:12"],
  ["Frozen launch, high bridges and a falling spiral",
   "0:26 0 0 40 40 J:74 40 0 0 J:103 0 -42 X-87/142 -132 -175 -175 L:136 -175 -130 -85 -40 5 50 95 140 185 185 J:24 185 229 W276/190 323/154 362 362 L:82 362 404 X450 496 538 538 J:16 538 538"],
  ["Night slalom to a rooftop double loop and a narrow descent",
   "0:12 0 -36 -72 -34 7 48 8 -34 -34 J:110 -34 8 X55 102 144 144 L:64 144 L:64 144 188 W235/166 282 327 327 J:133 327 285 X239 193 150 150 J:56 150 194 240 286 330 330 L:12 330 J:12"],
  ["Race the canyon walls, crossing above the launch and below the finish",
   "0:12 0 J:12 0 -45 W-90 -135 -180 -225 -270 -315 -360 -360 J:96 -360 -317 X-270 -223 -180 -180 L:32 -180 -137 W-90/154 -43 0 0 J:132 0 -44 X-91 -138 -181 -181 J:58 -181 -138 -92 -46 0 0 L:16"],
  ["Summit assault through three inversions and five gap jumps",
   "0:8 0 J:8 0 44 W91 138 181 181 J:92 181 137/94 X90 43 0 0 L:22 0 -44 -91 -138 -181 -181 J:132 -181 -138 X-91 -44 0 0 L:54 0 44 W91/154 138 181 181 J:150 181 137 X90 43 0 0 J:72 0 -43 -89 -135 -178 -178 L:12"],
];

export function fullLayout(index, [effect]) {
  const [description, survey] = routes[index];
  const heights = [], walls = [], exposed = [], lengths = {};
  const legs = survey.split(" ").map((token, k) => {
    const [pin, length] = token.split("/");
    if (length) lengths[k] = Number(length);
    const [leg, height] = pin.split(":");
    if (height) heights[k] = Number(height);
    if (leg === "J" || leg === "L") {
      heights[k + 1] = heights[k];
      return leg;
    }
    if (leg.startsWith("W")) walls.push(k);
    if (leg.startsWith("X")) exposed.push(k);
    return Number(leg.replace(/^[WX]/, ""));
  });
  // Leave the grid flat, then ease between elevation pins.
  heights[1] = heights[0];
  let from = 0;
  for (let k = 1; k <= legs.length; k++) {
    if (heights[k] === undefined) continue;
    for (let j = from + 1; j < k; j++) {
      const t = (j - from) / (k - from);
      heights[j] = heights[from] + (heights[k] - heights[from]) * t * t * (3 - 2 * t);
    }
    from = k;
  }
  while (heights.length <= legs.length) heights.push(heights[from]);
  return [effect, description, legs, heights, walls, exposed, lengths];
}
