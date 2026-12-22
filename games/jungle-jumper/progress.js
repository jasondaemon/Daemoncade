import { trails } from "./trails.js?v=12";
import { score, countRelics } from "./wilds.js?v=12";

export function arcadeResult(s, bank) {
  const cleared = s.status === "won",
    last = s.level === trails.length - 1;
  const bonus = cleared && !last && countRelics(s) === 3 && s.lives < 5 ? 1 : 0;
  return {
    points: bank.points + score(s),
    relics: bank.relics + countRelics(s),
    lives: s.lives + bonus,
    bonus,
    cleared: s.level + Number(cleared),
    next: cleared && !last ? s.level + 1 : null,
  };
}
const clues = [
  [
    "Leap onto the high bank before the vine.",
    "Drop into the cave after the vine. Follow the crystals.",
    "Jump from the high shelf past the bridge.",
  ],
  [
    "Run onto the first lily without jumping.",
    "Leap from the far end of the high ledge after the second lily.",
    "Ride the final lily during the flood.",
  ],
  [
    "Leap between the first two amber shelves.",
    "Jump high from the first amber shelf after the vine.",
    "Leap between the last two crumbling shelves.",
  ],
  [
    "Hold Jump across the first air current.",
    "Ride the blue lily past the bridge.",
    "Glide across the first gap after the storm begins.",
  ],
  [
    "Run over the first lily.",
    "Hold Jump across the current beyond the flower.",
    "Ride the final lily as the lava rises.",
  ],
];
export function objective(book, i) {
  const r = book.entries[i],
    names = ["Sun", "Tide", "Sky"],
    missing = names.findIndex((_, n) => !(r.relics & (1 << n)));
  if (!r.best) return trails[i].description;
  if (missing !== -1) return names[missing] + " relic · " + clues[i][missing];
  return r.clean
    ? "★ Flawless · All relics recovered."
    : "Earn a star by clearing this trail without falling.";
}
export function nextGoal(book) {
  for (const test of [(r) => !r.best, (r) => r.relics !== 7, (r) => !r.clean]) {
    const i = book.entries.findIndex(test);
    if (i !== -1) return i;
  }
  return 0;
}
