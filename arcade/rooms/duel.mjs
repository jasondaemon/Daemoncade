import { openLobby } from "./lobby.mjs?v=resume-1";
import { roomRecord } from "../profile.mjs";

const $ = (id) => document.getElementById(id);

// The host orders moves. Both clients run the same local game rules. Only
// append to an agreed history, including each hop of a forced capture.
export function duel(action, game) {
  let match,
    waiting = "",
    pending = null,
    moves,
    ended,
    positions, replaying=false, recovering=false;
  const label = (seat) => match.net.display(match.slots[seat]);
  const myTurn = () => !!match && !waiting && pending === null && !ended && match.me === game.turn();
  function update() {
    if (!match) return;
    const { me, net } = match;
    const mine = myTurn();
    $("board").inert = !mine;
    $("resign").disabled = !!waiting || pending !== null || ended;
    $("board").classList.toggle("watch", !mine);
    $("identity").textContent =
      "You · " + game.labels[me] + "     vs     " + label(1 - me) + " · " + game.labels[1 - me];
    $("message").textContent =
      waiting ||
      (ended
        ? "Round complete"
        : pending !== null
          ? "Sending move…"
          : mine
            ? "Your turn · " + game.hint()
            : label(1 - me) + " is playing " + game.labels[1 - me] + ".");
    $("message").classList.toggle("mine", mine);
    const record = roomRecord(game.slug);
    $("stats").textContent =
      "Round " +
      net.round +
      " · Online record · " +
      record.win +
      " wins · " +
      record.loss +
      " losses · " +
      record.draw +
      " draws";
  }
  function sync() {
    if (match?.host && !waiting && !replaying) match.net.state(moves);
  }
  function finish(winner, reason) {
    if (ended) return;
    ended = true;
    const outcome = winner < 0 ? "draw" : winner === match.me ? "win" : "loss";
    match.result(
      winner < 0 ? "Draw" : winner === match.me ? "You win!" : label(winner) + " wins",
      reason + " · You played " + game.labels[match.me],
      outcome,
    );
  }
  function apply(seat, code) {
    if (ended || !Number.isInteger(code) || seat < 0 || seat > 1) return false;
    const resign = code === -1 - seat;
    if (!resign && (code < 0 || seat !== game.turn() || !game.play(code))) return false;
    moves.push(code);
    pending = null;
    sync();
    if (resign) finish(1 - seat, label(seat) + " resigned");
    else if (game.winner() !== null) finish(game.winner(), game.reason());
    else if (game.position) {
      const key = game.position();
      const count = (positions.get(key) || 0) + 1;
      positions.set(key, count);
      if (count === 3) finish(-1, "Threefold repetition");
      else if (moves.length === 512) finish(-1, "Move limit reached");
    }
    update();
    return true;
  }
  function send(code) {
    if (!match || ended || waiting || pending !== null) return;
    if (match.host) apply(match.me, code);
    else {
      pending = code;
      match.net.input([moves.length, code]);
      update();
    }
  }
  $("mode").value = "local";
  $("mode").hidden = true;
  $("new").textContent = "Leave";
  $("new").onclick = () => {
    if (match && confirm(match.host ? "End the room for both players?" : "Leave this room?")) match.leave();
  };
  $("resign").hidden = false;
  $("resign").onclick = () => {
    if (match && confirm("Resign this round?")) send(-1 - match.me);
  };
  document.body.classList.add("online");
  $("board").inert = true;
  openLobby(action, {
    slug: game.slug,
    version: "1.1.0",
    maxPlayers: 2,
    checkpoint(){return moves?.slice()||[]},
    start(self, players, net, leave, result, checkpoint) {
      const slots = players.map((p) => p.slot);
      if (net.round % 2 === 0) slots.reverse();
      match = { me: slots.indexOf(self.slot), host: self.role === "host", slots, net, leave, result };
      moves = [];
      pending = null;
      waiting = "";
      ended = false;
      game.reset(match.me);
      positions = new Map();
      if (game.position) positions.set(game.position(), 1);
      recovering=!!net.resuming;
      if(match.host&&checkpoint){
        if(!Array.isArray(checkpoint)||checkpoint.length>512)throw new Error("Invalid checkpoint");
        replaying=true;
        for(const code of checkpoint){
          const seat=code===-1?0:code===-2?1:game.turn();
          if(!apply(seat,code))throw new Error("Invalid checkpoint move");
        }
        replaying=false;
      }
      update();
      sync();
    },
    names: update,
    wait(text) {
      waiting = text;
      update();
    },
    stop() {
      waiting = "Room closed";
      update();
    },
    roster(players, reason) {
      waiting = reason;
      if (players.length === 1 && match.host) finish(match.me, "Opponent left");
      update();
      sync();
    },
    sync,
    input(slot, cmd) {
      if (waiting || !Array.isArray(cmd) || cmd.length !== 2) return;
      if (cmd[0] !== moves.length || !apply(match.slots.indexOf(slot), cmd[1])) sync();
    },
    state(history) {
      if (
        !Array.isArray(history) ||
        history.length > 512 ||
        history.length < moves.length ||
        moves.some((code, i) => history[i] !== code)
      )
        return;
      for (const code of history.slice(moves.length)) {
        const seat = code === -1 ? 0 : code === -2 ? 1 : game.turn();
        if ((!recovering && seat === match.me && code !== pending) || !apply(seat, code)) {
          match.net.leave();
          return;
        }
      }
      pending = null;
      recovering=false;
      update();
    },
    frame() {},
  });
  return { myTurn, send };
}
