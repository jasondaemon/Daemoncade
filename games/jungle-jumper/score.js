// Original score. Each row is four bars of bass roots and four bars of
// eighth-note melody in scale degrees. A dot leaves space, a/b/c = 10/11/12.
const major = [0, 2, 4, 5, 7, 9, 11],
  minor = [0, 2, 3, 5, 7, 8, 10],
  dorian = [0, 2, 3, 5, 7, 9, 10];
export const themes = [
  {
    name: "Mango Relay",
    bpm: 116,
    tonic: 220,
    scale: major,
    voice: "wood",
    swing: 0.09,
    bass: "1..5.1.3",
    drums: "K..t.K.t",
    rows: [
      "1465 145.8.65 6.86..45 38.5.321 2.5.7.65",
      "6145 6.a.98.6 .538.53. 468.6.45 7.9..875",
      "2536 .246.642 5.27.9.. .357.a75 6..8a.98",
      "4251 8.64.868 9.64.246 57.92.75 8...5.31",
    ],
  },
  {
    name: "Lotus Ferry",
    bpm: 98,
    tonic: 246.94,
    scale: dorian,
    voice: "reed",
    swing: 0.16,
    bass: "1..3..5.",
    drums: "K.t..K..",
    rows: [
      "1471 .3.5..87 6..4.268 7..5.742 3...1.23",
      "3741 a..9.785 9.7..542 .4.6.898 5...3..5",
      "2547 2..462.4 .57..957 8.64..68 9...7..9",
      "3411 a.75..35 6.8..a96 5..3.231 1.....23",
    ],
  },
  {
    name: "Understone",
    bpm: 104,
    tonic: 196,
    scale: minor,
    voice: "bell",
    swing: 0,
    bass: "1...5..1",
    drums: "K..t..t.",
    rows: [
      "1167 58..3..2 1..5..87 6..8a..6 7...2..3",
      "3645 3.57..a. 8..6.38. 4.68..b. 9..75...",
      "7163 2..479.. a..853.. 6.38..a9 7..35...",
      "4671 b..8.64. a.68..36 7..429.7 8.....35",
    ],
  },
  {
    name: "Kites Aloft",
    bpm: 124,
    tonic: 261.63,
    scale: major,
    voice: "pipe",
    swing: 0.04,
    bass: "1.5..31.",
    drums: "K.t.K..t",
    rows: [
      "1354 1358..53 57a..975 279..752 46.8.6..",
      "6251 68a.98.6 429..642 579.b.97 8..53.21",
      "4146 4.6.8.b8 5.3.8.a5 864.6.8. 3.6.98..",
      "2531 9..64.29 b.97.52. a..75.37 8...135.",
    ],
  },
  {
    name: "Furnace Feet",
    bpm: 132,
    tonic: 164.81,
    scale: minor,
    voice: "brass",
    swing: 0,
    bass: "1.15.1.5",
    drums: "K..KK.t.",
    rows: [
      "1765 1.15.38. 77.2.47. 66.3.68. 5..25.75",
      "1467 8.53.158 4.68.b86 3.68a.86 7.429..7",
      "3114 357.3.a7 8..58.31 3.58.a85 6.4.8.b.",
      "6751 a..86.36 9..74.27 57.9.75. 81..1..5",
    ],
  },
  {
    name: "Daybreak Parade",
    bpm: 120,
    tonic: 233.08,
    scale: major,
    voice: "chime",
    swing: 0.08,
    bass: "1..51.3.",
    drums: "K.ttK..t",
    rows: [
      "1541 1.358.5. 7.52.579 86.46.8b a..8.531",
      "6415 38a..986 48b..864 58a.c.a8 9..75.27",
      "2364 2469.642 357a.753 68a..ca8 b..8.646",
      "2511 9.64.246 7.9b..97 8.a.c.a5 8...3.51",
    ],
  },
];

// Two four-bar phrases per section. Reprises change register, rhythm,
// harmony parts and endings. The middle eight gives the lead a rest.
const form = ["AB", "AC", "BD", "CA", "DC", "CB", "AD", "BD"];
export const bars = 64;
const arrangements = themes.map(({ rows }) => rows.map((row) => row.split(" ")));
export function scoreStep(world, pulse, chase, play) {
  const song = themes[world];
  const bar = Math.floor(pulse / 8) % bars,
    slot = pulse % 8;
  const section = bar >> 3,
    measure = bar % 4;
  const row = arrangements[world][form[section].charCodeAt((bar >> 2) % 2) - 65];
  const root = Number(row[0][measure]);
  const seconds = 30 / (song.bpm * (chase ? 1.19 : 1));
  const time = seconds * (1 + (slot % 2 ? -song.swing : song.swing));
  const pitch = (degree) =>
    song.tonic * 2 ** ((song.scale[(degree - 1) % 7] + 12 * Math.floor((degree - 1) / 7)) / 12);
  const breakBar = section === 4 && bar % 8 < 4;
  const fill = bar % 8 === 7 && slot >= 5;
  const lifted = section === 3 || section === 6;
  const lead = row[measure + 1];
  const symbol = lead[slot];
  if (symbol !== "." && !breakBar && !(fill && section === 7)) {
    const n = parseInt(symbol, 16);
    const hold = lead[slot + 1] === "." ? 2 : 1;
    play(song.voice, pitch(n), seconds * hold, slot % 2 ? 0.049 : 0.063);
    if (lifted && slot % 2 === 0) play("wood", pitch(n + 2), seconds, 0.019);
    if (world === 2 && hold === 2) play("echo", pitch(n), seconds * 1.8, 0.018, seconds * 1.5);
  }
  if (fill && section === 7) play("bell", pitch([5, 3, 1][slot - 5]), seconds, 0.043);
  // Bass walks up to the fifth in the bridge, then returns to the groove.
  const bass = (breakBar ? "1.3.5.3." : song.bass)[slot];
  if (bass !== ".") play("bass", pitch(root + Number(bass) - 1) / (root > 4 ? 4 : 2), seconds * 1.6, 0.064);
  if (!breakBar && section !== 0 && (slot === 2 || slot === 6)) {
    for (const interval of [2, 4])
      play("chord", pitch(root + interval), seconds * (section === 2 ? 2.2 : 0.85), 0.018);
  }
  if (breakBar || section === 5 || (section === 7 && !fill)) {
    const note = [0, 4, 2, 7, 4, 2, 7, 4][slot];
    play("bell", pitch(root + note), seconds * 1.2, breakBar ? 0.042 : 0.017);
  }
  const drum = song.drums[slot];
  if (drum === "K" || (chase && slot % 2 === 0)) play("kick", 142, 0.18, 0.098);
  if ((drum === "t" && !breakBar) || fill) play("tom", fill ? 310 - (slot - 5) * 52 : 244, 0.105, 0.048);
  if ((slot % 2 && section !== 0 && !breakBar) || chase) play("shaker", 0, 0.062, slot === 3 ? 0.027 : 0.015);
  if (chase || (fill && section % 2)) play("tom", 380, 0.065, 0.026, time / 2);
  return time;
}
