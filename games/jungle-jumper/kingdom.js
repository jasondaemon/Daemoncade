import { populate } from "./encounters.js?v=12";
// Each line is a journey between gates. Letters select traversal sequences,
// not individual tiles. The exits are level so sections can also be remixed.
export const worlds = [
  "Emerald Wilds",
  "Sunken Gardens",
  "Echo Grotto",
  "Cloudspire",
  "Ember Vault",
  "Lost Kingdom",
];
export const gear = [
  [1, "Explorer gloves", "Hold toward a ledge to pull up."],
  [3, "Ancient boots", "Jump against a striped wall, then jump again to kick off."],
  [4, "River charm", "Swim through pools. Tap Dive to submerge and Jump to surface."],
  [12, "Feather mantle", "Hold Jump over wind currents to glide."],
  [16, "Golden grapple", "Hold Jump near a gold rope to swing across."],
];
export const levels = [
  [
    "The sleeping face",
    "Throw seeds at cages to free macaws. Three gold refill one shot.",
    "pnA hsva Ajh vfsp nhAva",
  ],
  [
    "Under the falls",
    "Grab a feather. Jump again in midair through the high rings.",
    "fBn avfz Bpfh yvfa tfBvd",
  ],
  [
    "Treetop thieves",
    "Slide under the spikes, then throw seeds at the crowned thieves.",
    "mCh vmtC Bmvy Ctfm dvCmt",
  ],
  ["Coils of jade", "Take the jade eye. When the serpent wakes, run.", "Dvs fytD hBdv zCmn yDtph"],
  [
    "The drowned road",
    "Dive beneath the sluice teeth. Surface before the broken bank.",
    "uEn BwlE nuvc Ezslw alEcu",
  ],
  [
    "Lily market",
    "Follow blue petals across the market. Keep running to bounce.",
    "yFlw uBzF cElv Fdlu uzFwc",
  ],
  [
    "Teeth in the reeds",
    "A crocodile’s back can carry you. Jump before it drifts away.",
    "Gcuw FuzG wclE Gnydc zFGul",
  ],
  ["The tide clock", "Watch the pistons. Run on green to escape the flood.", "Hlu EycH lGvuz BdzFH ylHtc"],
  [
    "Lantern fault",
    "The miners left amber steps. They only hold for a heartbeat.",
    "Ikap zBIwk FdyI cIktn ekIwd",
  ],
  [
    "The last railway",
    "Ride the ore carts. Slide under spikes and jump the red barricades.",
    "JrIo kCJd yfrJk GzIvo rFkJt",
  ],
  ["Thunder below", "Jump both rockfalls and the fault between them.", "Koyk BJKdr rIzKo kyGoJ edKIt"],
  [
    "Horn of echoes",
    "Remove the obsidian horn. The herd will follow its call.",
    "Lrok zJdLI oKyFr eIkJL nyLkt",
  ],
  [
    "A borrowed sky",
    "Spread the mantle over the white currents. Release to drop onto a shelf.",
    "Mign FdMwk ByIgM JzgKi gMfLe",
  ],
  ["Windweavers", "Ride the updrafts through the hanging terraces.", "NMgi dINjg egNwF GzMgN iKNdy"],
  ["The rookery", "Slide when the great birds swoop down.", "ObiG bONek giMzO NbdOL eOkgJ"],
  [
    "Palace in freefall",
    "Carry the feather crest out before the palace breaks apart.",
    "PgNi bMePz LONdg ezIPJ kPygib",
  ],
  [
    "The forge",
    "The golden grapple catches gold ropes like vines. Chain two to cross the forge.",
    "QqIk NwQeO zLqPM KQiJd gQeNPk",
  ],
  [
    "Clockwork river",
    "Wait for each piston to rise. Jump the hurdle between them.",
    "RxJL QzRkb OeRgN qIPRx NdRQek",
  ],
  [
    "The molten stair",
    "Race up the amber staircase and run onto the summit spring.",
    "SIgQ kRzSo eLSPN QbIiSk yMRSeJ",
  ],
  ["Heart of fire", "Lift the ruby heart. The stone keeper will wake.", "TRqJ KeTgS zNSRO QeTLPk ySqTkb"],
  [
    "The sun returns",
    "The five pieces fit. Reach the altar above the clouds to bring back the dawn.",
    "UQeS OGNTR kJUSL PNIeQb RTUSqg eQNSUkb",
  ],
];
// An unfinished pre-redesign gate retains its original flag and item coordinates.
const previous = [
  "pnhvf hfpsv ajtfh vspah hjvfa",
  "fnfhp vpfzv dtaph cvhfj atfvd",
  "mtfvy vzmat hmtvd dvmtf vtyma",
  "fvyst tpmhv avdth dvfma jahtp",
  "uwnul wuyfp ulcwu fuwlt lwunf",
  "ycluf ulwcl clnlu zlucw lcltd",
  "cuclw fuzdt lcuyl wculc culfz",
  "uywcd lcufv uclyw duzcf ypatl",
  "ypkfw akthk wdypa kfwhz detwk",
  "razwk ywrft trkdr frwzr raktr",
  "oyrow wrkot krwyo trzkw oretor",
  "rwokt ztwor oryzr wrkto jtnkp",
  "gngwf dgthg gwzga fygtd wgzga",
  "iywgi dgztg giwyi wiggd egwfg",
  "bgiwb ibgdg wbygb dbztw gbeig",
  "gwibd bzdwg dwgyb igbdw gjkag",
  "qaygq wqotk qgwyr kzwdq gkeow",
  "xztkx okxqr wxqzg txego qxrtz",
  "wyqio qgkxw irwyo kxzig wqekx",
  "xyigq kgqwr rqyxi oqwxg nyptk",
  "vzfmw ucluw rzowx gibeg qwxzg wegka",
];
export const priorGate = (stage, part) => previous[stage].split(" ")[part];
export const pieces = ["Jade eye", "Silver dial", "Obsidian horn", "Feather crest", "Ruby heart"];
export const guardian = [
  "Jade serpent",
  "Flash flood",
  "Stampede",
  "Falling palace",
  "Stone keeper",
  "Eclipse",
];
export const region = (n) => Math.floor(n / 4);
export const routes = (n) => levels[n][2].split(" ");
export const stageName = (n) => region(n) + 1 + "–" + ((n % 4) + 1) + " · " + levels[n][0];
export function remix(seed, world) {
  let s = seed >>> 0;
  const pick = (str) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return str[Math.floor((s / 4294967296) * str.length)];
  };
  const pool = ["pnhvfst", "lucwdf", "okrtw", "ibgdw", "qoixkgr"][world];
  let result = "p";
  while (result.length < 5 + world) result += pick(pool.replaceAll(result.at(-1), ""));
  return result[0] + pick(world >= 2 ? "yze" : "nyz") + result.slice(2);
}
export const width = 36;
export function course(
  world,
  pattern,
  chapter = 0,
  chase = false,
  stage = 0,
  skills = stage,
  story = true,
  legacy = false,
) {
  const ground = [],
    items = [],
    snakes = [],
    camps = [],
    ropes = [],
    props = [],
    bridge = [];
  const extras = [];
  const campaign = story && !legacy;
  // Narrow the landing zone as the player learns each technique.
  const rank = campaign ? (stage + chapter / 6) / 21 : 0;
  const inset = rank * 0.86;
  const finish = pattern.length * width + 4;
  let bloom = -100;
  const add = (kind, x, y = 0) => props.push({ kind, x, y });
  const loot = (x, y = 0, relic) => items.push({ x, y: y + 0.8, relic });
  for (const [index, c] of [...pattern].entries()) {
    const z = index * width,
      variation = ((stage * 3 + chapter + index) % 4) * 0.3;
    const tile = (a, b, y = 0, k) => ground.push([z + a, z + b, y, k]);
    const prop = (kind, x, y) => add(kind, z + x, y);
    const path = (a, b, y = 0) => {
      for (let x = a; x <= b; x += 2) loot(z + x, y);
    };
    if (index % 2 === 0) camps.push(z + 2);
    path(4, 6);
    let treasure = [29, 0];
    // Uppercase passages are landmarks designed for a particular trail.
    // Reprises alter the elevation and spacing, then combine earlier techniques.
    const rise = 0.24 * (chapter % 3);
    const late = chapter >= 3;
    const step = (a, b, y, k = "shelf") => tile(a + inset, b, y, k);
    const shutter = (x) =>
      props.push({ kind: "shutter", x: z + x, period: 3.6 - rank, open: 2.1 - rank * 0.85 });
    switch (c) {
      case "A": // Shortcut over the spikes, or slide beneath and jump the stream
        tile(0, 23);
        tile(26, 36);
        tile(9, 14, 1.65, "shelf");
        tile(16, 22, 3.3 + rise, "shelf");
        prop("bar", 18);
        path(17, 21, 3.3 + rise);
        treasure = [30, 0];
        break;
      case "B": // Waterfall ascent with no walkable floor
        tile(0, 10);
        step(12, 17, 1.4 + rise);
        step(19, 24, 3 + rise);
        step(26, 30, 4.4 + rise);
        tile(33, 36);
        prop("falls", 17);
        path(20, 24, 3 + rise);
        treasure = [28, 4.4 + rise];
        break;
      case "C": // Duck, hurdle, duck
        if (late) {
          tile(0, 18);
          tile(21, 36);
        } else {
          tile(0, 36);
          prop("fence", 19);
        }
        prop("bar", 10);
        prop("bar", 28 + rise * 4);
        path(17, 21, 1.8);
        treasure = [30, 0];
        break;
      case "D": // Twin viper nests either side of a blossom
        tile(0, 15);
        tile(23, 36);
        bridge.push([z + 15, z + 23, 0]);
        prop("flower", 13);
        snakes.push(z + 9, z + 28 + rise);
        path(16, 22);
        treasure = [19, 0];
        break;
      case "E": // Submerged sluice, then a broken bank
        tile(0, 9);
        prop("pool", 9);
        prop("sluice", 16 + rise * 5);
        if (late) prop("sluice", 22);
        tile(26, 30);
        tile(33, 36);
        path(14, 21, -2.45);
        treasure = [18, -2.45];
        break;
      case "F": // Rising lily launch into a high final leap
        tile(0, 10, 0, "spring");
        tile(14, 21, 2 + rise, "spring");
        step(25, 29, 4 + rise);
        tile(33, 36);
        path(16, 20, 2 + rise);
        treasure = [27, 4 + rise];
        break;
      case "G": // Isolated reed island between two crocodiles
        tile(0, 9);
        tile(12, 16, 0, "croc");
        tile(19, 23, 0.6 + rise, late ? "crack" : undefined);
        tile(26, 30, 0, "croc");
        tile(33, 36);
        path(20, 22, 0.6 + rise);
        treasure = [21, 0.6 + rise];
        break;
      case "H": // Tide gate feeding a lily launch
        tile(0, 18, 0, "spring");
        shutter(12);
        step(23, 28, 1.6 + rise);
        tile(32, 36);
        path(24, 28, 1.6 + rise);
        treasure = [26, 1.6 + rise];
        break;
      case "I": // Amber staircase
        tile(0, 9);
        step(11, 16, 1 + rise, "crack");
        step(18, 23, 2.5 + rise, "crack");
        step(25, 30, 3.9 + rise, "crack");
        tile(34, 36);
        path(20, 22, 2.5 + rise);
        treasure = [28, 3.9 + rise];
        break;
      case "J": // Freight slalom
        tile(0, 36, 0, "rail");
        prop("cart", 6);
        if (late) {
          prop("fence", 12);
          prop("bar", 21);
          prop("fence", 30);
        } else {
          prop("bar", 12);
          prop("fence", 21);
          prop("bar", 30 + rise);
        }
        path(19, 23, 1.7);
        treasure = [26, 0];
        break;
      case "K": // Two rockfalls and a fault
        tile(0, 17);
        tile(20, 36);
        prop("stone", 12);
        prop("stone", 30 + rise);
        path(15, 17);
        treasure = [22, 0];
        break;
      case "L": // Spring to a collapsing balcony over a broken rail
        tile(0, 11, 0, "spring");
        step(15, 19, 3 + rise, "crack");
        step(22, 26, 2, "crack");
        tile(30, 36);
        path(16, 18, 3 + rise);
        treasure = [24, 2];
        break;
      case "M": // High takeoff and long glide down
        tile(0, 10);
        tile(12, 17, 1.7 + rise, "wind");
        step(25, 29, 0, late ? "crack" : "shelf");
        tile(33, 36);
        path(13, 17, 1.7 + rise);
        treasure = [27, 0];
        break;
      case "N": // Thermal to a vine
        tile(0, 9, 0, "wind");
        tile(16, 21, 0);
        ropes.push(z + 26);
        tile(31, 36);
        path(17, 21);
        treasure = [33, 1.8];
        break;
      case "O": // Low flight corridor, high hurdle
        tile(0, 15);
        tile(18, 36);
        prop("bird", 9);
        prop("fence", 23);
        prop("bird", 31 + rise);
        path(21, 25, 1.9);
        treasure = [32, 0];
        break;
      case "P": // Glide to a disappearing runway
        tile(0, 10, 0, "wind");
        step(17, 21, 0, "crack");
        step(24, 28, 1 + rise, "crack");
        tile(32, 36);
        path(18, 20);
        treasure = [26, 1 + rise];
        break;
      case "Q": // Grapple above a collapsing landing
        tile(0, 10);
        ropes.push(z + 15);
        prop("hook", 15);
        step(21, 28, 0, "crack");
        tile(32, 36);
        path(24, 26);
        treasure = [26, 0];
        break;
      case "R": // Offset pistons
        tile(0, 36);
        shutter(11);
        shutter(26 + rise * 4);
        prop(late ? "bar" : "fence", 18);
        path(16, 20, 1.8);
        treasure = [31, 0];
        break;
      case "S": // Three ascending ledges, spring off the summit
        tile(0, 9);
        step(11, 16, 1.5, "crack");
        step(18, 23, 3 + rise, "crack");
        tile(26, 30, 4.4 + rise, "spring");
        tile(34, 36);
        path(20, 22, 3 + rise);
        treasure = [27, 4.4 + rise];
        break;
      case "T": // Furnace piston into a wind tunnel
        tile(0, 17, 0, "wind");
        shutter(12);
        step(24, 28, 0, "crack");
        tile(32, 36);
        path(25, 27);
        treasure = [26, 0];
        break;
      case "U": // Final trial: skip across the ruins and catch a vine
        tile(0, 9);
        step(12, 16, 1.15 + rise, "crack");
        step(19, 22, 0, "crack");
        ropes.push(z + 27);
        prop("hook", 27);
        tile(32, 36);
        path(20, 22);
        treasure = [34, 1.8];
        break;
      // Keep the original pickup counts so old flag saves retain their seal indices.
      case "n":
      case "y":
      case "j":
      case "e":
      case "z": {
        const back = c === "y" || c === "j" || c === "e";
        const ferry = c === "z" || c === "e";
        const ladder = (x, base, y, left = false) => props.push({ kind: "ladder", x: z + x, base, y, left });
        tile(0, 11);
        if (back) {
          ladder(10, 0, 3.5, true);
          tile(8, 12, 3.5, "shelf");
          tile(1, 5, 4.4, "shelf");
          ladder(3, 4.4, 7.4);
          tile(2, ferry ? 12 : 13, 7.4, "shelf");
        } else {
          ladder(8, 0, 4.4);
          tile(6, 12, 4.4, "shelf");
        }
        if (ferry) {
          const height = back ? 7.4 : 4.4;
          tile(16, 20, height, "ferry");
          tile(24, 28, height, back ? "crack" : "shelf");
          path(25, 27, height);
          treasure = [26, height];
        } else if (back) {
          tile(17 + inset * 0.4, 21, 7.3, stage >= 8 ? "crack" : "shelf");
          tile(25, 28, 3.5, "shelf");
          path(6, c === "j" ? 12 : 8, 7.4);
          treasure = [19, 7.3];
        } else {
          tile(15 + inset, 20, 5.4, "shelf");
          tile(24, 28, 3, "shelf");
          path(15, 19, 5.4);
          treasure = [26, 3];
        }
        tile(32, 36);
        break;
      }
      case "p":
        tile(0, 9);
        tile(11 + variation, 19, variation);
        tile(22, 29);
        tile(31 + variation, 36);
        path(12, 18);
        treasure = [25, 0];
        break;
      case "a":
        tile(0, 10);
        tile(12 + inset, 18, 1 + variation);
        tile(20 + inset, 26, 2 + variation);
        tile(28, 36);
        path(13, 17, 1 + variation);
        treasure = [23, 2 + variation];
        break;
      case "h":
        tile(0, 19);
        tile(22, 36);
        snakes.push(z + 12, z + 28);
        path(10, 14, 1.6);
        treasure = [28, 1.7];
        break;
      case "v":
      case "d":
      case "q": {
        const chain = c !== "v";
        tile(0, 10);
        ropes.push(z + 15);
        if (chain) ropes.push(z + 26);
        tile(chain ? 31 : 20, 36);
        if (c === "q") prop("hook", 15);
        treasure = chain ? [33, 1.8] : [22, 1.7];
        path(chain ? 31 : 24, 34);
        break;
      }
      case "s":
      case "x":
        tile(0, 14);
        tile(22, 36);
        bloom = z + 14;
        bridge.push([bloom, bloom + 8, 0]);
        prop(c === "s" ? "flower" : "lever", 12);
        if (c === "x") prop("bar", 29);
        path(15, 21);
        treasure = [18, 0];
        break;
      case "f":
      case "w": {
        // The canopy is one-way. Walk under it or leap up for the cache.
        tile(0, 36);
        tile(10, 16, 1.95, "shelf");
        tile(18, 26, 3.65, "shelf");
        prop("falls", 20);
        if (c === "w") {
          prop("wall", 16);
          tile(27, 32, 5.45, "shelf");
        }
        path(12, 15, 1.95);
        path(19, 25, 3.65);
        treasure = c === "w" ? [29, 5.45] : [23, 3.65];
        break;
      }
      case "t":
      case "m":
        tile(0, 24);
        tile(27, 36);
        prop("bar", 13);
        prop(c === "m" ? "monkey" : "boar", 21);
        path(12, 18);
        treasure = [16, 0];
        break;
      case "l":
        tile(0, 11, 0, "spring");
        tile(16, 23, 0, "spring");
        tile(28, 36);
        path(13, 15, 4);
        treasure = [25, 4];
        break;
      case "u":
        tile(0, 9);
        tile(26, 36);
        prop("pool", 9);
        path(11, 23, -1.8);
        treasure = [19, -2.35];
        break;
      case "c":
        tile(0, 10);
        tile(13 + inset * 0.6, 18, 0, "croc");
        tile(21 + inset * 0.6, 26, 0, "croc");
        tile(29, 36);
        path(14, 16);
        treasure = [23, 0];
        break;
      case "k":
        tile(0, 10);
        tile(13 + inset, 17, variation, "crack");
        tile(20 + inset, 24, variation, "crack");
        tile(27, 36);
        path(14, 16);
        treasure = [22, 0];
        break;
      case "r":
        tile(0, 36, 0, "rail");
        prop("cart", 7);
        prop("fence", 17);
        prop("fence", 29);
        path(9, 14);
        treasure = [17, 1.75];
        break;
      case "o":
        tile(0, 36);
        prop("stone", 17);
        prop("boar", 30);
        path(13, 16, 1.7);
        treasure = [27, 1.7];
        break;
      case "g":
      case "i":
        tile(0, 10, 0, "wind");
        tile(17 + inset, 24, c === "i" ? 1 : 0, "wind");
        tile(31, 36);
        path(12, 15, 1.7);
        treasure = [21, c === "i" ? 1 : 0];
        break;
      case "b":
        tile(0, 20);
        tile(23, 36);
        prop("bird", 13);
        prop("bird", 29);
        path(10, 16);
        treasure = [15, 0];
        break;
      default:
        throw Error("Unknown crossing " + c);
    }
    if (index === Math.floor(pattern.length / 2)) loot(z + treasure[0], treasure[1], "Seal");
    // Return routes open above the regular path when new gear is found.
    if (story && stage < skills) {
      const cache = (x, y) => extras.push({ x: z + x, y: y + 0.68, cache: true });
      if (c === "f" && skills >= 3) {
        prop("wall", 16);
        tile(11, 15, 5.51, "shelf");
        cache(13, 5.51);
      }
      // Switchbacks replace grapple shortcuts. Keep their return-visit chest
      // in the same save slot, above the second ladder.
      if (c === "j" && skills >= 16 && stage < 16) cache(5, 9.4);
      if (c === "p" && skills >= 16 && stage < 16) {
        ropes.push(z + 10);
        prop("hook", 10);
        tile(17, 22, 3, "shelf");
        cache(20, 3);
      }
      if (c === "h" && skills >= 12 && stage < 12) {
        tile(6, 10, 2, "windShelf");
        tile(13, 19, 3.5, "shelf");
        cache(17, 3.5);
      }
    }
  }
  items.push(...extras);
  ground.push([finish - 4, finish + 12, 0]);
  const shrine = chase ? finish - 64 : finish + 90;
  if (chase) camps.splice(0, camps.length, ...camps.filter((x) => x < shrine));
  const trail = {
    kingdom: true,
    campaign,
    // Early boards offer generous time to slide. Late runs reward a closer approach.
    slideDuration: 1.42 - 0.24 * rank,
    crumble: 1.12 - 0.32 * rank,
    pursuitSpeed: 4.15 + 1.25 * rank,
    name: worlds[world],
    world,
    stage,
    skills,
    chapter,
    pattern,
    ground,
    items,
    props,
    snakes,
    camps,
    finish,
    shrine,
    bridge,
    bloom,
    ropes,
    vine: ropes[0] ?? -100,
    chase: guardian[world],
  };
  populate(trail, story);
  return trail;
}
