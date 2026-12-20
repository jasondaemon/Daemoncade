import { shuffle, deal, deck, correct, cleanGuess } from "./deck.mjs?v=resume-1";

import { packs } from "./packs.mjs";

export const STEAL = 12;
export const teams = ["Tangerines", "Blueberries"];
export function split(slots, random = Math.random) {
  const mixed = shuffle(slots, random);
  return mixed.length < 4
    ? [mixed, []]
    : [mixed.filter((_, i) => i % 2 === 0), mixed.filter((_, i) => i % 2 === 1)];
}
export function validTeams(groups, slots) {
  if (!Array.isArray(groups) || groups.length !== 2 || !groups.every(Array.isArray)) return false;
  const ids = groups.flat();
  return (
    slots.length >= 2 &&
    ids.length === slots.length &&
    new Set(ids).size === ids.length &&
    ids.every((i) => slots.includes(i)) &&
    (slots.length < 4 ? groups[1].length === 0 : groups.every((g) => g.length >= 2))
  );
}
export const side = (s, id) => s.groups.findIndex((g) => g.includes(id));
export const teamTurn = (s) => (s.groups[1].length ? s.index % 2 : 0);
export const artist = (s) =>
  s.groups[teamTurn(s)][Math.floor(s.index / (s.groups[1].length ? 2 : 1)) % s.groups[teamTurn(s)].length];
export const guessing = (s) => (s.phase === "steal" ? 1 - teamTurn(s) : teamTurn(s));
export const canGuess = (s, id) =>
  ["draw", "steal"].includes(s.phase) && id !== artist(s) && side(s, id) === guessing(s);
export const total = (s) =>
  Math.max(...s.groups.map((g) => g.length)) * s.cycles * (s.groups[1].length ? 2 : 1);
export const goal = (s) => Math.ceil(total(s) * 1.5);
export function initial(slots) {
  return {
    phase: "setup",
    groups: split(slots),
    cycles: 1,
    seconds: 60,
    forgiving: true,
    mode: "typed",
    pack: "classic",
    index: 0,
    score: [0, 0],
    left: 0,
    points: 0,
    category: "",
    word: "",
    award: 0,
    won: -1,
    by: -1,
    guesses: [],
  };
}
export function winner(s) {
  if (!s.groups[1].length) return s.score[0] >= goal(s) ? 0 : 1;
  return s.score[0] === s.score[1] ? -1 : Number(s.score[1] > s.score[0]);
}
// Public state never contains an unrevealed word. Only the artist receives
// the two prompt IDs. The host acts as the referee in private family games.
export class Referee {
  constructor(slots, local = false) {
    this.slots = slots;
    this.s = initial(slots);
    this.local = local;
    if (local) this.s.mode = "spoken";
    this.lastGuess = new Map();
  }
  start() {
    if (this.s.phase !== "setup" || !validTeams(this.s.groups, this.slots)) return false;
    this.deal = deal(Math.random, this.s.pack);
    this.prepare();
    return true;
  }
  prepare() {
    this.choices = this.deal();
    this.answer = -1;
    Object.assign(this.s, {
      phase: "pick",
      left: 0,
      category: "",
      points: 0,
      word: "",
      award: 0,
      won: -1,
      by: -1,
      guesses: [],
    });
    this.lastGuess.clear();
  }
  finish(won = -1, by = -1) {
    const s = this.s;
    s.award = won < 0 ? 0 : s.phase === "steal" ? 1 : s.points;
    if (won >= 0) s.score[won] += s.award;
    s.phase = "reveal";
    s.word = deck[this.answer].word;
    s.left = 0;
    s.won = won;
    s.by = by;
  }
  expire() {
    const s = this.s;
    if (s.phase === "draw" && s.groups[1].length) {
      s.phase = "steal";
      s.left = STEAL;
      s.guesses = [];
    } else this.finish();
  }
  tick(dt) {
    const s = this.s;
    if (!["draw", "steal"].includes(s.phase)) return false;
    s.left = Math.max(0, s.left - dt);
    if (!s.left) this.expire();
    return true;
  }
  act(id, cmd, now = performance.now()) {
    const s = this.s;
    if (!this.slots.includes(id) || !Array.isArray(cmd) || cmd.length !== 3 || cmd[0] !== s.index)
      return false;
    const [, type, data] = cmd;
    if (type === "pick" && s.phase === "pick" && id === artist(s) && (data === 0 || data === 1)) {
      this.answer = this.choices[data];
      const clue = deck[this.answer];
      const count = clue.word.split(" ").length;
      const category =
        clue.category + (clue.pack === "classic" ? "" : " · " + count + (count === 1 ? " word" : " words"));
      const points = clue.points;
      Object.assign(s, { phase: "draw", category, points, left: s.seconds });
    } else if (type === "guess" && !this.local && s.mode === "typed" && canGuess(s, id)) {
      const text = cleanGuess(data);
      if (!text || now - (this.lastGuess.get(id) ?? -Infinity) < 350) return false;
      this.lastGuess.set(id, now);
      if (correct(this.answer, text, s.forgiving)) this.finish(guessing(s), id);
      else s.guesses = [[id, text], ...s.guesses].slice(0, 4);
    } else if (
      type === "give" &&
      ["draw", "steal"].includes(s.phase) &&
      (this.local || id === artist(s) || id === 0)
    ) {
      if (s.mode === "spoken" && data !== s.phase) return false;
      this.finish(guessing(s));
    } else if (type === "pass" && id === artist(s) && s.phase === "draw") {
      this.expire();
    } else if (type === "next" && (this.local || id === 0) && s.phase === "reveal") {
      if (s.index + 1 >= total(s)) s.phase = "done";
      else {
        s.index++;
        this.prepare();
      }
    } else return false;
    return true;
  }
}

export function validState(s, slots) {
  const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  if (
    !s ||
    !["setup", "pick", "draw", "steal", "reveal", "done"].includes(s.phase) ||
    !Array.isArray(s.groups) ||
    s.groups.length !== 2 ||
    !s.groups.every(Array.isArray) ||
    ![45, 60, 90].includes(s.seconds) ||
    (s.mode !== undefined && !["typed", "spoken"].includes(s.mode)) ||
    (s.pack !== undefined && !packs.includes(s.pack)) ||
    (s.forgiving !== undefined && typeof s.forgiving !== "boolean") ||
    !int(s.cycles, 1, 3)
  )
    return false;
  const ids = s.groups.flat();
  if (
    ids.length !== slots.length ||
    new Set(ids).size !== slots.length ||
    !ids.every((i) => slots.includes(i))
  )
    return false;
  return (
    (s.phase === "setup" || validTeams(s.groups, slots)) &&
    int(s.index, 0, total(s) - 1) &&
    Array.isArray(s.score) &&
    s.score.length === 2 &&
    s.score.every((n) => int(n, 0, 300)) &&
    Number.isFinite(s.left) &&
    s.left >= 0 &&
    s.left <= 90 &&
    int(s.points, 0, 3) &&
    typeof s.category === "string" &&
    s.category.length <= 30 &&
    typeof s.word === "string" &&
    s.word.length <= 48 &&
    int(s.award, 0, 3) &&
    int(s.won, -1, 1) &&
    (s.by === -1 || slots.includes(s.by)) &&
    Array.isArray(s.guesses) &&
    s.guesses.length <= 4 &&
    s.guesses.every((g) => Array.isArray(g) && g.length === 2 && slots.includes(g[0]) && !!cleanGuess(g[1]))
  );
}
