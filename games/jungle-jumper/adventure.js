import { levels, routes, course, region, remix, gear } from "./kingdom.js?v=6";
import { run, score, countRelics, snapshot } from "./wilds.js?v=6";
const nat = (n) => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
export const outfits = [
  ["Marigold", 0xffad35, 0],
  ["Kingfisher", 0x21deef, 3],
  ["Orchid", 0xee408e, 12],
  ["Moonstone", 0xfaf9e5, 25],
  ["Royal jade", 0x50fd98, 50],
];
export function passport(data) {
  const entries = levels.map((_, i) => {
    const r = data?.entries?.[i];
    return {
      best: nat(r?.best),
      seals: nat(r?.seals) & ((1 << routes(i).length) - 1),
      clean: r?.clean === true,
    };
  });
  const first = entries.findIndex((r) => !r.best);
  const frontier = first < 0 ? levels.length - 1 : first;
  const saves = entries.map((_, i) => {
    const old = data?.saves?.[i];
    if (!old || i > frontier || nat(old.part) >= routes(i).length) return null;
    return {
      part: nat(old.part),
      points: nat(old.points),
      mask: nat(old.mask) & ((1 << nat(old.part)) - 1),
      falls: nat(old.falls),
      elapsed: nat(old.elapsed),
      camp: nat(old.camp),
      found: Array.isArray(old.found) ? old.found : [],
    };
  });
  const book = { entries, frontier, saves, outfit: nat(data?.outfit) };
  if (!(outfits[book.outfit]?.[2] <= seals(book))) book.outfit = 0;
  return book;
}
export const bits = (n) => n.toString(2).split("1").length - 1;
export const seals = (b) => b.entries.reduce((n, r) => n + bits(r.seals), 0);
export function goal(b) {
  const next = b.entries.findIndex((e) => !e.best);
  if (next >= 0) return next;
  const missed = b.entries.findIndex((e, i) => bits(e.seals) < routes(i).length);
  return missed >= 0
    ? missed
    : Math.max(
        0,
        b.entries.findIndex((e) => !e.clean),
      );
}
export function journey(book, mode, i = 0, seed = 0, restart = false) {
  const saved = mode === "adventure" && !restart ? book.saves[i] : null;
  return { i, mode, seed, part: 0, points: 0, mask: 0, falls: 0, elapsed: 0, lives: 3, ...saved };
}
export function enter(b, j) {
  const { mode, i, part, seed } = j,
    story = mode === "adventure";
  const world = story ? region(i) : mode === "arcade" ? part : (seed + part) % 5;
  const line = story ? routes(i)[part] : remix(seed + part * 571, world);
  const hunt = story ? part === routes(i).length - 1 && (i % 4 === 3 || i === 20) : mode !== "rush";
  const trail = course(
    world,
    line,
    part,
    hunt,
    story ? i : world * 4 + (part % 4),
    story ? b.frontier : 20,
    story,
  );
  trail.coat = outfits[b.outfit][1];
  const s = run(mode, j, world, trail);
  s.lives = j.lives;
  s.falls = j.falls;
  s.elapsed = j.elapsed;
  s.limit = mode === "rush" ? 60 : mode === "daily" ? 160 : mode === "arcade" ? 110 : 0;
  return s;
}
export function saveFlag(b, j, s) {
  if (j.mode !== "adventure") return;
  b.saves[j.i] = {
    part: j.part,
    mask: j.mask,
    points: j.points,
    falls: s.falls,
    elapsed: Math.ceil(s.elapsed),
    ...snapshot(s),
  };
}
export function settle(b, j, s) {
  const { i, part, mode } = j;
  const win = s.status === "won",
    seal = countRelics(s) > 0;
  j.points += score(s);
  j.lives = s.lives;
  j.elapsed = s.elapsed;
  j.falls = s.falls;
  if (seal) j.mask |= 1 << part;
  if (!win) return "end";
  j.part++;
  delete j.camp;
  delete j.found;
  if (mode === "adventure") {
    if (j.part < routes(i).length) return "gate";
    b.saves[i] = null;
    const r = b.entries[i];
    r.best = Math.max(r.best, j.points);
    r.clean ||= !j.falls;
    r.seals |= j.mask;
    b.frontier = Math.max(b.frontier, Math.min(20, i + 1));
    return "clear";
  }
  if (mode === "arcade") {
    if (j.part === 5) return "end";
    j.bonus = seal && j.lives < 5;
    if (j.bonus) j.lives++;
    j.elapsed = 0;
    return "next";
  }
  return mode === "daily" && j.part === 2 ? "end" : "gate";
}
export const earned = (b) => gear.filter(([n]) => n <= b.frontier);
