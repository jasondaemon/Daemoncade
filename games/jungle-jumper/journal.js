import { trails } from "./trails.js?v=8";
import { score, snapshot } from "./wilds.js?v=10";

const nat = (x) => (Number.isSafeInteger(x) && x >= 0 ? x : 0);
export function journal(data, legacy) {
  const saves = trails.map((trail, i) => {
    const old = data?.saves?.[i] ?? (!i && !data ? legacy : null);
    if (!trail.camps.includes(old?.camp)) return null;
    return {
      camp: old.camp,
      found: Array.isArray(old.found) ? old.found.filter((n) => nat(n) === n && n < trail.items.length) : [],
      falls: nat(old.falls),
      elapsed: nat(old.elapsed),
    };
  });
  const entries = trails.map((_, i) => {
    const r = data?.entries?.[i];
    return { best: nat(r?.best), relics: nat(r?.relics) & 7, clean: r?.clean === true };
  });
  let frontier = 0;
  while (frontier < trails.length - 1 && entries[frontier].best) frontier++;
  return { saves, entries, frontier };
}
export function checkpoint(book, s) {
  if (s.mode !== "expedition") return;
  book.saves[s.level] = { ...snapshot(s), falls: s.falls, elapsed: Math.ceil(s.elapsed) };
}
export function complete(book, s) {
  if (s.mode !== "expedition" || s.status !== "won") return;
  const r = book.entries[s.level];
  r.best = Math.max(r.best, score(s));
  r.clean ||= s.falls === 0;
  s.trail.items.forEach(({ relic }, i) => {
    if (relic && s.found.has(i)) r.relics |= 1 << ["Sun", "Tide", "Sky"].indexOf(relic);
  });
  book.saves[s.level] = null;
  book.frontier = Math.max(book.frontier, Math.min(s.level + 1, trails.length - 1));
}
export const total = (book) =>
  book.entries.reduce((sum, r) => sum + [1, 2, 4].filter((bit) => r.relics & bit).length, 0);
