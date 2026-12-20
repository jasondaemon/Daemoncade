import { openLobby } from "../../arcade/rooms/lobby.mjs?v=stable-batch-1";
import { puzzle, normalize, letter, validBoard, finished, misses } from "./rules.mjs";

export function openMatch(action, draw) {
  let host,
    setter,
    rival,
    net,
    leave,
    result,
    answer = "",
    board = null,
    pending = "",
    waiting = "",
    ended = false;
  function render() {
    draw({ board, setter, waiting, pending, opponent: net.display(rival), round: net.round, ended });
    if (!ended && board && finished(board)) {
      ended = true;
      const solved = misses(board) < 6,
        won = solved !== setter;
      result(
        won ? "You win!" : net.display(rival) + " wins",
        board[0] + " · " + misses(board) + " misses · Swap roles on rematch",
        won ? "win" : "loss",
      );
    }
  }
  function send(data) {
    if (host) net.state(data);
    else net.input(data);
  }
  function sync() {
    if (!net || waiting) return;
    if (setter && board) send(board);
    if (!setter && pending) send([board[1], pending]);
  }
  function receive(data) {
    if (ended || waiting) return;
    if (setter) {
      if (!board || !Array.isArray(data) || data.length !== 2) return;
      const [history, k] = data;
      if (!letter(k)) return;
      if (history === board[1] && !history.includes(k)) {
        board = puzzle(answer, board[2], history + k);
        sync();
        render();
      } else if (history + k === board[1]) sync();
    } else if (validBoard(data, board, pending)) {
      if (!board && data[1]) return;
      if (board && board[1] === data[1]) return;
      board = data;
      pending = "";
      render();
    }
  }
  openLobby(action, {
    slug: "hangman",
    version: "1.1.0",
    maxPlayers: 2,
    // On even rounds the guest sets the secret. Only the setter's tab
    // checkpoints the private answer. It is never included in sync().
    guestCheckpoint: true,
    checkpoint() {
      return { answer, board, pending };
    },
    start(self, players, transport, exit, finish, saved) {
      if (players.length !== 2) throw Error("Two players required");
      host = self.role === "host";
      net = transport;
      leave = exit;
      result = finish;
      setter = host === (net.round % 2 === 1);
      rival = players.find((p) => p.slot !== self.slot).slot;
      waiting = "";
      ended = false;
      answer = saved?.answer ?? "";
      board = saved?.board ?? null;
      pending = saved?.pending ?? "";
      if (
        (board !== null && !validBoard(board)) ||
        (setter && board
          ? normalize(answer) !== answer || puzzle(answer, board[2], board[1])[0] !== board[0]
          : answer !== "") ||
        (pending !== "" &&
          (setter || !letter(pending) || !board || finished(board) || board[1].includes(pending)))
      )
        throw Error("Invalid round");
      render();
      sync();
    },
    names: render,
    wait(text) {
      waiting = text;
      render();
    },
    stop() {
      ended = true;
      answer = "";
      board = null;
      pending = "";
      waiting = "Room closed";
      if (net) render();
    },
    roster(players, reason) {
      if (players.length < 2) {
        if (!ended) {
          ended = true;
          render();
          result("Opponent left", "The other player left the room.", null);
        }
        return;
      }
      waiting = reason;
      render();
      sync();
    },
    sync,
    frame() {},
    input(slot, data) {
      if (slot === rival) receive(data);
    },
    state: receive,
  });
  return {
    set(phrase, theme) {
      if (!setter || waiting || ended || board || normalize(phrase) !== phrase) return;
      answer = phrase;
      board = puzzle(answer, theme);
      sync();
      render();
    },
    guess(k) {
      if (setter || waiting || ended || pending || !board || !letter(k) || board[1].includes(k)) return;
      pending = k;
      sync();
      render();
    },
    exit() {
      if (leave && confirm(host ? "End this room for both players?" : "Leave this match?")) leave();
    },
  };
}
