import { deck } from "./deck.mjs?v=1";
export const options = {
  goal: [30, 15, 50],
  seconds: [0, 15, 30, 60],
  side: ["Mixed", "left", "right"],
  level: ["Standard", "Family", "Challenging"],
  reveal: ["Sequential", "Together"],
  matching: ["Forgiving", "Strict"],
};
export const defaults = Object.fromEntries(Object.entries(options).map(([k, a]) => [k, a[0]]));
export function clean(raw) {
  if (typeof raw !== "string" || raw.length > 64 || /[\p{C}\p{Default_Ignorable_Code_Point}]/u.test(raw))
    return "";
  const word = raw.normalize("NFKC").trim().replace(/[’‘]/g, "'").replace(/[‐‑–]/g, "-");
  return word.length <= 24 &&
    /^[\p{L}\p{N}]+(?:['-][\p{L}\p{N}]+)*[.!?]?$/u.test(word) &&
    [...key(word)].length > 1
    ? word
    : "";
}
export const key = (w) => w.toLowerCase().replace(/[-'.!?]/g, "");
export function similar(a, b) {
  a = key(a);
  b = key(b);
  if (a === b || Math.min(a.length, b.length) < 3 || Math.abs(a.length - b.length) > 1) return false;
  if (b.length > a.length) [a, b] = [b, a];
  let i = 0;
  while (a[i] === b[i]) i++;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}
export function create(ids, settings = {}, used = []) {
  const config = { ...defaults };
  for (const k in options) if (options[k].includes(settings[k])) config[k] = settings[k];
  return {
    ids,
    config,
    used,
    phase: "setup",
    round: 0,
    card: -1,
    answers: {},
    groups: {},
    shown: 0,
    remaining: 0,
    stats: ids.map((id) => ({ id, score: 0, pairs: 0, alone: 0, crowd: 0, paired: {}, with: {} })),
  };
}
export function draw(s, rng = Math.random) {
  const { level, side } = s.config,
    used = new Set(s.used);
  const pool = deck
    .map((_, i) => i)
    .filter((i) => deck[i].level === level && (side === "Mixed" || deck[i].side === side));
  let choices = pool.filter((i) => !used.has(i));
  if (!choices.length) {
    const reset = new Set(pool);
    s.used = s.used.filter((i) => !reset.has(i));
    choices = pool.filter((i) => i !== s.card);
  }
  // Keep both orientations in circulation and avoid adjacent reverse cues.
  const filtered = choices.filter((i) => deck[i].word !== deck[s.card]?.word);
  if (filtered.length) choices = filtered;
  if (side === "Mixed" && s.round % 2 === 1) {
    const opposite = choices.filter((i) => deck[i].side !== deck[s.card]?.side);
    if (opposite.length) choices = opposite;
  }
  s.delta = [];
  s.card = choices[Math.floor(rng() * choices.length)];
  s.used.push(s.card);
  s.phase = "write";
  s.round++;
  s.answers = {};
  s.groups = {};
  s.shown = 0;
  s.remaining = s.config.seconds;
}
export function submit(s, id, cmd) {
  if (
    s.phase !== "write" ||
    !s.ids.includes(id) ||
    Object.hasOwn(s.answers, id) ||
    !Array.isArray(cmd) ||
    cmd.length !== 2 ||
    cmd[0] !== s.round
  )
    return false;
  const a = clean(cmd[1]);
  if (!a) return false;
  s.answers[id] = a;
  if (s.ids.every((i) => s.answers[i])) reveal(s);
  return true;
}
export function reveal(s) {
  if (s.phase !== "write") return;
  s.remaining = 0;
  s.groups = Object.fromEntries(s.ids.map((i) => [i, key(s.answers[i] || "")]));
  s.phase = s.config.reveal === "Together" ? "review" : "reveal";
  s.shown = s.phase === "review" ? s.ids.length : 1;
}
export function uncover(s) {
  if (s.phase !== "reveal") return;
  if (++s.shown >= s.ids.length) s.phase = "review";
}
export function merge(s, i, j) {
  if (
    s.phase !== "review" ||
    i === j ||
    !s.ids.includes(i) ||
    !s.ids.includes(j) ||
    !s.groups[i] ||
    !s.groups[j]
  )
    return;
  const from = s.groups[j];
  for (const k of s.ids) if (s.groups[k] === from) s.groups[k] = s.groups[i];
}
export function calculate(s) {
  return s.ids.map((id) => {
    const group = s.groups[id];
    const others = group ? s.ids.filter((i) => i !== id && group === s.groups[i]) : [];
    const p = s.stats.find((r) => r.id === id);
    const bonus = others.length === 1 && p.pairs > 0 && !p.paired[others[0]];
    return { id, others, points: others.length === 1 ? (bonus ? 5 : 4) : others.length ? 1 : 0, bonus };
  });
}
export function score(s) {
  if (s.phase !== "review") return;
  s.delta = calculate(s).map((r) => r.points);
  for (const { id, others, points } of calculate(s)) {
    const p = s.stats.find((r) => r.id === id);
    p.score += points;
    if (others.length === 1) {
      p.pairs++;
      p.paired[others[0]] = true;
    } else if (others.length) p.crowd++;
    else if (s.answers[id]) p.alone++;
    for (const other of others) p.with[other] = (p.with[other] || 0) + 1;
  }
  s.phase = s.stats.some((r) => r.score >= s.config.goal) ? "done" : "scored";
}
export function leaders(rows, field = "score") {
  const high = Math.max(...rows.map((r) => r[field]));
  return rows.filter((r) => r[field] === high).map((r) => r.id);
}
// No unshown words, canonical keys or future cue order leave the referee.
export function visible(s) {
  const shown = s.ids.slice(0, s.shown);
  const rows = s.stats.map(({ paired, ...r }) => ({ ...r, locked: !!s.answers[r.id] }));
  const answers = shown.map((id) => ({
    id,
    word: s.answers[id] || "",
    group: shown.find((i) => s.groups[i] === s.groups[id]),
  }));
  return {
    phase: s.phase,
    card: s.card,
    config: s.config,
    round: s.round,
    remaining: s.remaining,
    rows,
    answers,
    points: s.phase === "review" ? calculate(s).map((p) => p.points) : s.delta || [],
  };
}
export function valid(v, ids) {
  return (
    v &&
    ["setup", "write", "reveal", "review", "done", "scored"].includes(v.phase) &&
    Number.isSafeInteger(v.round) &&
    v.round >= 0 &&
    Number.isInteger(v.card) &&
    (v.phase === "setup" || !!deck[v.card]) &&
    Number.isFinite(v.remaining) &&
    Object.keys(options).every((k) => options[k].includes(v.config?.[k])) &&
    Array.isArray(v.rows) &&
    v.rows.length === ids.length &&
    v.rows.every(
      (r, i) =>
        r?.id === ids[i] &&
        typeof r.locked === "boolean" &&
        ["score", "pairs", "alone", "crowd"].every((k) => Number.isSafeInteger(r[k]) && r[k] >= 0) &&
        ids.every((k) => Number.isSafeInteger(r.with?.[k] ?? 0)),
    ) &&
    Array.isArray(v.answers) &&
    v.answers.length <= ids.length &&
    v.answers.every(
      (a, i) =>
        a?.id === ids[i] && ids.includes(a.group) && typeof a.word === "string" && clean(a.word) === a.word,
    ) &&
    Array.isArray(v.points) &&
    v.points.length <= ids.length &&
    v.points.every((p) => [0, 1, 4, 5].includes(p))
  );
}
