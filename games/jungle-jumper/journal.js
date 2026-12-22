import { trails } from "./trails.js?v=12";
import { score, snapshot } from "./wilds.js?v=12";

const nat = (x) => (Number.isSafeInteger(x) && x >= 0 ? x : 0);
export function journal(data, legacy) {
  const saves = trails.map((trail, i) => {
    const old = data?.saves?.[i] ?? (!i && !data ? legacy : null);
    if (!trail.camps.includes(old?.camp)) return null;
    return {
      camp: old.camp,
      ammo: Math.min(5, nat(old.ammo ?? 2)),
      charge: Math.min(2, nat(old.charge)),
      out: trail.snakes.filter((x) => Array.isArray(old.out) && old.out.includes(x)),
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
  book.saves[s.level] = {
    ...snapshot(s),
    ammo: s.ammo,
    charge: s.charge,
    out: [...s.out],
    falls: s.falls,
    elapsed: Math.ceil(s.elapsed),
  };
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
