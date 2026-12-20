import { Chess } from "./vendor/chess.js";
import { after, legal, targets, attackers } from "./three.mjs";
import { encode } from "./match.mjs";
const price = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 0 };
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const priority = (m) => (price[m.captured] || 0) + (price[m.promotion] || 0);
const strength = { easy: 1, medium: 2, hard: 3 };

function classic(fen, level) {
  const game = new Chess(fen);
  const moves = game.moves({ verbose: true });
  if (level === "easy" && Math.random() < 0.7) return pick(moves);
  const deadline = performance.now() + (level === "hard" ? 950 : 380);
  // Iterative deepening keeps a fully scored fallback even on a slow phone.
  const timeout = Symbol();
  function search(depth, alpha, beta) {
    if (performance.now() > deadline) throw timeout;
    if (game.isCheckmate()) return -100000 - depth;
    if (game.isDraw()) return 0;
    if (!depth) {
      let score = 0;
      for (const row of game.board())
        for (const p of row)
          if (p) {
            const center =
              7 - Math.abs(p.square.charCodeAt(0) - 100.5) - Math.abs(Number(p.square[1]) - 4.5);
            score +=
              (game.turn() === p.color ? 1 : -1) * (price[p.type] + (p.type === "k" ? -1 : 2) * center);
          }
      return score;
    }
    for (const m of game.moves({ verbose: true }).sort((a, b) => priority(b) - priority(a))) {
      game.move(m);
      const score = -search(depth - 1, -beta, -alpha);
      game.undo();
      alpha = Math.max(alpha, score);
      if (alpha >= beta) break;
    }
    return alpha;
  }
  let best = pick(moves);
  try {
    for (let depth = 1; depth <= strength[level]; depth++) {
      let top = -Infinity,
        candidate;
      for (const m of moves) {
        game.move(m);
        const score = -search(depth - 1, -Infinity, Infinity) + Math.random() * 3;
        game.undo();
        if (score > top) {
          candidate = m;
          top = score;
        }
      }
      best = candidate;
    }
  } catch (e) {
    if (e !== timeout) throw e;
  }
  return best;
}
function triple(state, level) {
  const moves = state.board.flatMap((p, i) => legal(state, i));
  if (level === "easy") return pick(moves);
  let best,
    high = -Infinity;
  for (const m of moves) {
    const board = after(state.board, m);
    let score = priority(m) + Math.random() * 15;
    if (level === "hard") {
      for (const s of [0, 1, 2]) if (s !== state.turn && attackers(board, s).length) score += 45;
      if (board.some((p, i) => p && p.seat !== state.turn && targets(board, i).includes(m.to)))
        score -= price[board[m.to].type] * 0.8;
    }
    if (score > high) {
      high = score;
      best = m;
    }
  }
  return best;
}
self.onmessage = ({ data: { fen, state, level } }) => {
  const m = fen ? classic(fen, level) : triple(state, level);
  const idx = (s) => s.charCodeAt(0) - 97 + 8 * (s[1] - 1);
  postMessage(fen ? encode({ ...m, from: idx(m.from), to: idx(m.to) }) : encode(m));
};
