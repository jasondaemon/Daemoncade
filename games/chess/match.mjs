import { Chess } from "./vendor/chess.js";
import * as tri from "./three.mjs";

const choices = " qrbn";
export const notation = (i, size) =>
  (size === 3 ? "IBR"[tri.sector(i)] + ":" : "") +
  "abcdefgh"[i % 8] +
  (1 + (size === 3 ? tri.rank(i) : i >> 3));
const index = (s) => "abcdefgh".indexOf(s[0]) + 8 * (Number(s[1]) - 1);
export const encode = (m) => [m.from, m.to, choices.indexOf(m.promotion || " ")];
export const resign = (seat) => [96, seat, 0];

export class Match {
  constructor(size) {
    this.size = size;
    this.actions = [];
    this.history = [];
    this.status = { label: "In play" };
    this.out = [];
    if (size === 3) {
      this.variant = tri.initial();
      this.seen = new Map([[tri.position(this.variant), 1]]);
      this.out = this.variant.out;
    } else this.classic = new Chess();
    this.refresh();
  }
  refresh() {
    if (this.variant) {
      this.board = this.variant.board;
      this.turn = this.variant.turn;
    } else {
      this.turn = Number(this.classic.turn() === "b");
      this.board = Array.from({ length: 64 }, (_, i) => {
        const p = this.classic.get(notation(i, 2));
        return p ? { type: p.type, seat: Number(p.color === "b") } : null;
      });
    }
  }
  get done() {
    return this.status.winner !== undefined;
  }
  moves(i) {
    if (this.done || this.board[i]?.seat !== this.turn) return [];
    if (this.variant) return tri.legal(this.variant, i);
    return this.classic.moves({ square: notation(i, 2), verbose: true }).map((m) => ({
      from: i,
      to: index(m.to),
      promotion: m.promotion,
      captured: m.captured,
    }));
  }
  // Commands have a fixed numeric shape. Always re-derive the move locally.
  apply(seat, cmd) {
    if (
      this.done ||
      !Number.isInteger(seat) ||
      seat < 0 ||
      seat >= this.size ||
      this.out.includes(seat) ||
      !Array.isArray(cmd) ||
      cmd.length !== 3 ||
      !cmd.every(Number.isInteger)
    )
      return false;
    const [from, to, promo] = cmd,
      quit = from === 96;
    if (
      quit
        ? to !== seat || promo !== 0
        : seat !== this.turn || from < 0 || from >= this.board.length || promo < 0 || promo > 4
    )
      return false;
    const m = quit ? null : this.moves(from).find((x) => x.to === to && encode(x)[2] === promo);
    if (!quit && !m) return false;
    let text = "Resigned";
    if (this.variant) {
      if (m)
        text =
          notation(from, 3) +
          (m.captured ? " × " : " – ") +
          notation(to, 3) +
          (m.promotion ? "=" + m.promotion.toUpperCase() : "");
      this.status = tri.advance(this.variant, m, seat);
      const id = tri.position(this.variant),
        times = (this.seen.get(id) || 0) + 1;
      this.seen.set(id, times);
      if (!this.done && times >= 3) this.status = { winner: -1, label: "Repetition" };
    } else if (quit) this.status = { winner: 1 - seat, label: "Resignation" };
    else {
      const c = this.classic;
      text = c.move({ from: notation(from, 2), to: notation(to, 2), promotion: m.promotion }).san;
      this.status = c.isCheckmate()
        ? { winner: seat, label: "Checkmate" }
        : c.isDraw()
          ? { winner: -1, label: "Draw" }
          : c.isCheck()
            ? { label: "Check", check: true }
            : { label: "In play" };
    }
    this.actions.push(cmd);
    this.history.push({ seat, text });
    if (!this.done && this.actions.length >= 2048) this.status = { winner: -1, label: "Move limit" };
    this.refresh();
    return true;
  }
}

// A complete round fits in one frame. Reconnects replay only the missing
// suffix. A host cannot replace a move that the guest already accepted.
export function packet(match, round) {
  const bytes = new Uint8Array(5 + match.actions.length * 3);
  new DataView(bytes.buffer).setUint32(0, round);
  bytes[4] = match.size;
  match.actions.forEach((a, i) => bytes.set(a, 5 + i * 3));
  return bytes;
}
export function receive(match, round, bytes) {
  if (
    bytes.length < 5 ||
    bytes.length > 6149 ||
    (bytes.length - 5) % 3 ||
    bytes[4] !== match.size ||
    new DataView(bytes.buffer, bytes.byteOffset).getUint32(0) !== round
  )
    return false;
  if (bytes.length < 5 + 3 * match.actions.length) return false;
  for (let i = 5; i < bytes.length; i += 3) {
    const cmd = Array.from(bytes.subarray(i, i + 3)),
      old = match.actions[(i - 5) / 3];
    if (old ? old.some((n, j) => n !== cmd[j]) : !match.apply(cmd[0] === 96 ? cmd[1] : match.turn, cmd))
      throw Error("Invalid chess history");
  }
  return true;
}
