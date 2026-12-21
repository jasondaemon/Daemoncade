import { populate } from "./encounters.js?v=7";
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
  [4, "River charm", "Swim through pools. Tap Action to dive and Jump to surface."],
  [12, "Feather mantle", "Hold Jump over wind currents to glide."],
  [16, "Golden grapple", "Hold Jump near a gold rope to swing across."],
];
export const levels = [
  [
    "The sleeping face",
    "Throw seeds at cages to free macaws. Three gold refill one shot.",
    "pahvf hfpsv aptfh vspah hpvfa",
  ],
  [
    "Under the falls",
    "Grab a feather. Jump again in midair through the high rings.",
    "fafhp vpfcv dtaph cvhfp atfvd",
  ],
  [
    "Treetop thieves",
    "Slide under the logs, then throw seeds at the crowned thieves.",
    "mtfvd vdmat hmtvd dvmtf vtdma",
  ],
  ["Coils of jade", "Take the jade eye. When the serpent wakes, run.", "fvdst tpmhv avdth dvfma pahtp"],
  [
    "The drowned road",
    "Dive for the old river offerings. The charm will bring you back up.",
    "uwaul wulfp ulcwu fuwlt lwuaf",
  ],
  [
    "Lily market",
    "Follow blue petals across the market. Keep running to bounce.",
    "lcluf ulwcl clalu dlucw lcltd",
  ],
  [
    "Teeth in the reeds",
    "A crocodile’s back can carry you. Jump before it drifts away.",
    "cuclw fucdt lcucl wculc culfd",
  ],
  ["The tide clock", "Free the silver dial before the temple fills.", "ulwcd lcufv ucldw dulcf lpatl"],
  [
    "Lantern fault",
    "The miners left amber steps. They only hold for a heartbeat.",
    "kpkfw akthk wdkpa kfwhk dktwk",
  ],
  [
    "The last railway",
    "Ride the ore carts over broken rails. Jump the red barricades.",
    "rakwk kwrft trkdr frwkr raktr",
  ],
  [
    "Thunder below",
    "Leap over the rolling stone, then watch for a charging boar.",
    "okrow wrkot krwdo trokw orktor",
  ],
  [
    "Horn of echoes",
    "Remove the obsidian horn. The herd will follow its call.",
    "rwokt ktwor orkdr wrkto ptakp",
  ],
  [
    "A borrowed sky",
    "Spread the mantle over the white currents. Release to drop onto a shelf.",
    "gagwf dgthg gwdga fggtd wgdga",
  ],
  ["Windweavers", "Ride the updrafts through the hanging terraces.", "igwgi dgitg giwdi wiggd igwfg"],
  ["The rookery", "Slide when the great birds swoop down.", "bgiwb ibgdg wbigb dbitw gbdig"],
  [
    "Palace in freefall",
    "Carry the feather crest out before the palace breaks apart.",
    "gwibd bidwg dwgib igbdw gpkag",
  ],
  [
    "The forge",
    "The golden grapple catches gold ropes like vines. Chain two to cross the forge.",
    "qakgq wqotk qgwir kqwdq gkqow",
  ],
  ["Clockwork river", "Raise the gates and duck beneath the furnace teeth.", "xqtkx okxqr wxqkg txgqo qxrtk"],
  [
    "The molten stair",
    "Cross amber stone quickly. Save your glide for the white currents.",
    "wkqio qgkxw irwqo kxoig wqikx",
  ],
  ["Heart of fire", "Lift the ruby heart. The stone keeper will wake.", "xoigq kgqwr rqkxi oqwxg akptk"],
  [
    "The sun returns",
    "The five pieces fit. Reach the altar above the clouds to bring back the dawn.",
    "vdfmw ucluw rkowx gibdg qwxig wqgka",
  ],
];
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
  const pool = ["pahvfst", "lucwdf", "okrtw", "ibgdw", "qoixkgr"][world];
  let result = "p";
  while (result.length < 5 + world) result += pick(pool.replaceAll(result.at(-1), ""));
  return result;
}
export const width = 36;
export function course(world, pattern, chapter = 0, chase = false, stage = 0, skills = stage, story = true) {
  const ground = [],
    items = [],
    snakes = [],
    camps = [],
    ropes = [],
    props = [],
    bridge = [];
  const extras = [];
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
    switch (c) {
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
        tile(12, 18, 1 + variation);
        tile(20, 26, 2 + variation);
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
        tile(13, 18, 0, "croc");
        tile(21, 26, 0, "croc");
        tile(29, 36);
        path(14, 16);
        treasure = [23, 0];
        break;
      case "k":
        tile(0, 10);
        tile(13, 17, variation, "crack");
        tile(20, 24, variation, "crack");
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
        tile(17, 24, c === "i" ? 1 : 0, "wind");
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
