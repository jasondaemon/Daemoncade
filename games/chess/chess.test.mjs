import test from "node:test";
import assert from "node:assert/strict";
import { Match, packet, receive, resign, encode } from "./match.mjs";
import { initial, legal, targets, after, advance, rank, file, attackers } from "./three.mjs";
import { point } from "./board.mjs";

function empty() {
  const state = initial();
  state.board.fill(null);
  return state;
}
function put(state, i, type, seat = 0) {
  state.board[i] = { type, seat };
}
function moves(s, i) {
  return legal(s, i).map((m) => m.to);
}

test("all three sections meet at the same squares that the rules connect", () => {
  for (let s = 0; s < 3; s++)
    for (let f = 0; f < 8; f++) {
      const a = point(s, f + 0.5, 4),
        b = point((s + (f < 4 ? 2 : 1)) % 3, 7.5 - f, 4);
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9);
    }
});
test("free board movement is reversible and bishops preserve square color", () => {
  for (const type of "rnbqk") {
    const paths = Array.from({ length: 96 }, (_, i) => {
      const s = empty();
      put(s, i, type);
      return targets(s.board, i);
    });
    for (const [i, list] of paths.entries())
      for (const j of list) {
        assert.ok(paths[j].includes(i));
        if (type === "b") assert.equal((rank(i) + file(i)) % 2, (rank(j) + file(j)) % 2);
      }
  }
});
test("a central bishop can branch but cannot pass a blocker", () => {
  const s = empty();
  put(s, 27, "b");
  put(s, 91, "p", 1);
  assert.ok(moves(s, 27).includes(91));
  assert.ok(!moves(s, 27).includes(82));
  assert.ok(moves(s, 27).includes(32));
});
test("central pawn has three captures and crosses to a new home rank", () => {
  const s = empty();
  put(s, 27, "p");
  for (const j of [91, 93, 59]) put(s, j, "p", 1);
  assert.deepEqual(moves(s, 27).sort(), [59, 91, 92, 93]);
  s.board = after(s.board, { from: 27, to: 92 });
  assert.ok(moves(s, 92).includes(84));
  put(s, 72, "p");
  assert.deepEqual(
    legal(s, 72)
      .filter((m) => m.to === 64)
      .map((m) => m.promotion),
    [..."qrbn"],
  );
});
test("en passant removes only the pawn that advanced", () => {
  const s = empty();
  put(s, 12, "p");
  put(s, 27, "p", 1);
  s.board = after(s.board, { from: 12, to: 28 });
  s.ep = [{ seat: 0, passed: 20, to: 28 }];
  s.turn = 1;
  const m = legal(s, 27).find((m) => m.to === 20);
  assert.equal(m.take, 28);
  assert.equal(after(s.board, m)[28], null);
});
test("castling respects attacked transit and pinned moves are illegal", () => {
  const s = empty();
  put(s, 4, "k");
  put(s, 7, "r");
  assert.ok(moves(s, 4).includes(6));
  put(s, 21, "r", 2);
  assert.ok(!moves(s, 4).includes(6));
  put(s, 20, "r", 1);
  put(s, 12, "r");
  assert.ok(!moves(s, 12).includes(11));
  assert.ok(moves(s, 12).includes(20));
});
test("checkmate eliminates one army and remaining seats keep playing", () => {
  const s = empty();
  put(s, 0, "k", 1);
  put(s, 9, "q");
  put(s, 19, "k");
  put(s, 68, "k", 2);
  put(s, 74, "p", 2);
  assert.deepEqual(attackers(s.board, 1), [0]);
  const result = advance(
    s,
    legal(s, 19).find((m) => m.to === 18),
  );
  assert.equal(result.winner, undefined);
  assert.deepEqual(s.out, [1]);
  assert.equal(s.turn, 2);
  assert.equal(s.board[0], null);
});
test("classic chess validates moves and detects Fool's Mate", () => {
  const g = new Match(2);
  for (const [a, b] of [
    [13, 21],
    [52, 36],
    [14, 30],
    [59, 31],
  ])
    assert.ok(g.apply(g.turn, [a, b, 0]));
  assert.equal(g.status.winner, 1);
  assert.equal(g.history.at(-1).text, "Qh4#");
  assert.equal(g.apply(1, resign(1)), false);
});
test("no move for another seat, arbitrary promotion, stale snapshot or injected history", () => {
  const host = new Match(3),
    guest = new Match(3);
  for (const bad of [[12, 28, 1], [12, 29, 0], [12, 28, "0"], [12, 28, 0, 0], resign(1), [99, 0, 0]])
    assert.equal(host.apply(0, bad), false);
  assert.equal(host.apply(2, [12, 28, 0]), false);
  for (const i of [0, 1, 2]) assert.ok(host.apply(i, [12 + 32 * i, 28 + 32 * i, 0]));
  const data = packet(host, 1);
  assert.equal(receive(guest, 2, data), false);
  assert.ok(receive(guest, 1, data));
  assert.deepEqual(host.board, guest.board);
  data[5] = 13;
  assert.throws(() => receive(guest, 1, data));
  assert.ok(host.apply(1, resign(1)));
  assert.ok(host.apply(0, resign(0)));
  assert.equal(host.status.winner, 2);
  assert.ok(receive(guest, 1, packet(host, 1)));
  assert.equal(guest.status.winner, 2);
});
test("every opening army has 20 legal moves and repeated play stays synchronized", () => {
  for (const size of [2, 3]) {
    const a = new Match(size),
      b = new Match(size);
    for (let i = 0; i < 85 && !a.done; i++) {
      const moves = a.board.flatMap((_, j) => a.moves(j));
      if (i < size) assert.equal(moves.length, 20);
      assert.ok(a.apply(a.turn, encode(moves[(i * 73 + 7) % moves.length])));
      assert.ok(receive(b, 5, packet(a, 5)));
      assert.deepEqual(b.board, a.board);
      assert.deepEqual(b.status, a.status);
    }
  }
});
