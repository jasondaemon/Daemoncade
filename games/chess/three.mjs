// Three joined 8×4 half-boards. Each army sees file a at its own left.
// Sections run counterclockwise: ivory at the bottom, black at right, ruby at left.
export const sector = (i) => Math.floor(i / 32);
export const rank = (i) => (i >> 3) & 3;
export const file = (i) => i & 7;
export const cell = (s, x, y) => 32 * s + 8 * y + x;

// Across a seam both file and rank directions reverse. A diagonal through
// the six-way intersection has two continuations, one per order of crossing.
function steps(i, dx, dy) {
  const s = sector(i),
    x = file(i),
    y = rank(i),
    u = x + dx,
    v = y + dy;
  if (u < 0 || u > 7 || v < 0) return [];
  if (v < 4) return [[cell(s, u, v), dx, dy]];
  const side = (f) => (f < 4 ? 2 : 1);
  return [...new Set([side(x), side(u)])].map((d) => [cell((s + d) % 3, 7 - u, 7 - v), -dx, -dy]);
}

function rays(i, dx, dy) {
  return steps(i, dx, dy).flatMap(([j, a, b]) => {
    const more = rays(j, a, b);
    return more.length ? more.map((tail) => [j, ...tail]) : [[j]];
  });
}
const orthogonal = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const diagonal = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];
const paths = Array.from({ length: 96 }, (_, i) => {
  const r = orthogonal.flatMap((d) => rays(i, ...d)),
    b = diagonal.flatMap((d) => rays(i, ...d));
  const n = diagonal.flatMap(([x, y]) => [...steps(i, 2 * x, y), ...steps(i, x, 2 * y)]);
  return { r, b, q: r.concat(b), k: r.concat(b).map(([j]) => [j]), n: n.map(([j]) => [j]) };
});
const pawnTargets = (i, dir) => [-1, 1].flatMap((dx) => steps(i, dx, dir).map(([j]) => j));
export function targets(board, i) {
  const { type, seat } = board[i];
  if (type === "p") return pawnTargets(i, seat === sector(i) ? 1 : -1);
  const found = new Set();
  for (const ray of paths[i][type])
    for (const j of ray) {
      found.add(j);
      if (board[j]) break;
    }
  return [...found];
}
export function attackers(board, seat) {
  const king = board.findIndex((p) => p?.seat === seat && p.type === "k");
  if (king < 0) return [];
  const result = [];
  board.forEach((p, i) => {
    if (p && p.seat !== seat && targets(board, i).includes(king)) result.push(p.seat);
  });
  return result;
}
export function initial() {
  const board = Array(96).fill(null);
  for (let s = 0; s < 3; s++)
    [..."rnbqkbnrpppppppp"].forEach((type, j) => {
      board[32 * s + j] = { seat: s, type };
    });
  return { board, turn: 0, out: [], ep: [], quiet: 0 };
}
export function after(board, m) {
  const next = board.slice(),
    p = board[m.from];
  next[m.from] = null;
  if (m.take !== undefined) next[m.take] = null;
  if (m.rook !== undefined) {
    next[(m.from + m.to) / 2] = { ...next[m.rook], moved: true };
    next[m.rook] = null;
  }
  next[m.to] = { seat: p.seat, type: m.promotion || p.type, moved: true };
  return next;
}
export function legal(state, from) {
  const { board, turn, ep } = state,
    p = board[from];
  if (!p || p.seat !== turn) return [];
  const moves = [];
  function add(to, extra = {}) {
    if (board[to]?.seat === turn || board[to]?.type === "k") return;
    const m = { from, to, captured: board[extra.take ?? to]?.type, ...extra };
    if (attackers(after(board, m), turn).length) return;
    if (p.type === "p" && rank(to) === 0 && sector(to) !== turn)
      for (const promotion of "qrbn") moves.push({ ...m, promotion });
    else moves.push(m);
  }
  if (p.type === "p") {
    const d = sector(from) === turn ? 1 : -1;
    const next = steps(from, 0, d)[0]?.[0];
    if (next !== undefined && !board[next]) {
      add(next);
      if (!p.moved && d === 1 && rank(from) === 1 && !board[from + 16]) add(from + 16, { passed: next });
    }
    for (const to of pawnTargets(from, d)) {
      if (board[to]) add(to);
      else {
        const victim = ep.find(
          (e) => e.passed === to && e.seat !== turn && board[e.to]?.seat === e.seat,
        );
        if (victim) add(to, { take: victim.to });
      }
    }
  } else {
    targets(board, from).forEach((j) => add(j));
    if (p.type === "k" && !p.moved && from === cell(turn, 4, 0) && !attackers(board, turn).length) {
      for (const dir of [1, -1]) {
        const rook = from + (dir === 1 ? 3 : -4),
          r = board[rook];
        if (r?.seat !== turn || r.type !== "r" || r.moved) continue;
        if (board[from + dir] || board[from + dir * 2] || (dir < 0 && board[from - 3])) continue;
        if (!attackers(after(board, { from, to: from + dir }), turn).length)
          add(from + dir * 2, { rook });
      }
    }
  }
  return moves;
}

export function position(state) {
  return (
    state.turn +
    "|" +
    state.board
      .map((p) => (p ? p.seat + p.type + (!p.moved && "kr".includes(p.type) ? "+" : "") : "."))
      .join("") +
    "|" +
    state.ep.map((e) => e.to).join(",")
  );
}
export function advance(state, m, resign) {
  const { turn, board } = state;
  if (m) {
    state.quiet = m.captured || board[m.from].type === "p" ? 0 : state.quiet + 1;
    state.board = after(board, m);
    if (m.passed !== undefined) state.ep.push({ seat: turn, to: m.to, passed: m.passed });
  }
  function remove(s) {
    state.out.push(s);
    state.board = state.board.map((p) => (p?.seat === s ? null : p));
    state.ep = state.ep.filter((e) => e.seat !== s);
  }
  if (!m) remove(resign);
  if (m || resign === turn) state.turn = (turn + 1) % 3;
  while (state.out.length < 2) {
    while (state.out.includes(state.turn)) state.turn = (state.turn + 1) % 3;
    state.ep = state.ep.filter((e) => e.seat !== state.turn && state.board[e.to]?.seat === e.seat);
    const check = attackers(state.board, state.turn).length > 0;
    if (state.board.some((p, i) => p?.seat === state.turn && legal(state, i).length)) {
      if (state.quiet >= 150 || state.board.every((p) => !p || p.type === "k"))
        return { winner: -1, label: "Draw" };
      return { label: check ? "Check" : "In play", check };
    }
    if (!check) return { winner: -1, label: "Stalemate" };
    remove(state.turn);
  }
  return {
    winner: [0, 1, 2].find((s) => !state.out.includes(s)),
    label: m ? "Checkmate" : "Resignation",
  };
}
