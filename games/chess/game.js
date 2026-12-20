import { Match, encode, resign, packet, receive } from "./match.mjs";
import { Board } from "./board.mjs";

const $ = (id) => document.getElementById(id);
const board = new Board($("board"), choose);
const action =
  ["https://dev.jasondaemon.net", "https://arcade.jasondaemon.net"].includes(location.origin) && /^\?room=(host|join)$/.exec(location.search)?.[1];
let game,
  room,
  worker,
  selected = -1,
  view = 0,
  waiting = "",
  pending = false,
  finished = false;
const computer = () => !room && ["cpu", "bots"].includes($("mode").value);
const colors = () => (game.size === 3 ? ["Ivory", "Black", "Ruby"] : ["White", "Black"]);
const player = (i) => (room ? room.net.display(room.slots[i]) : colors()[i]);
const myTurn = () =>
  !game.done &&
  !waiting &&
  !pending &&
  !worker &&
  (room ? game.turn === room.me : !computer() || game.turn === 0);
const statsKey = "jasondaemon.chess.stats.v1";
function stats() {
  const data = { wins: 0, losses: 0, draws: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(statsKey));
    for (const k of Object.keys(data))
      if (Number.isSafeInteger(saved?.[k]) && saved[k] >= 0) data[k] = saved[k];
  } catch {}
  return data;
}
function save(winner) {
  const data = stats(),
    result = winner === -1 ? "draws" : computer() && winner !== 0 ? "losses" : "wins";
  data[result]++;
  try {
    localStorage.setItem(statsKey, JSON.stringify(data));
    window.GameScores.record({
      game: "chess",
      mode: $("mode").value,
      difficulty: $("difficulty").value,
      value: data.wins,
      meta: { result },
    });
  } catch {}
}
function render(animate = false) {
  const labels = colors(),
    tri = game.size === 3;
  board.render(game, view, labels, selected, game.moves(selected), animate);
  $("variant").textContent = tri ? "Three-player" : "Classic";
  $("classic-help").hidden = tri;
  $("tri-help").hidden = !tri;
  $("difficulty").hidden = !computer();
  $("undo").disabled = game.done || !game.actions.length;
  $("resign").disabled = !!waiting || pending || game.done || game.out.includes(room?.me);
  $("copy").textContent = tri ? "Copy moves" : "Copy PGN";
  $("players").replaceChildren(
    ...labels.map((color, i) => {
      const row = document.createElement("div"),
        name = document.createElement("b"),
        tag = document.createElement("small");
      const out = game.out.includes(i);
      row.className = "player" + (out ? " out" : !game.done && game.turn === i ? " active" : "");
      name.dir = "auto";
      name.textContent = player(i);
      tag.textContent = out
        ? "Out"
        : room
          ? color + (i === room.me ? " · You" : "")
          : computer()
            ? i
              ? "CPU"
              : "You"
            : "Player " + (i + 1);
      row.title = name.textContent + " · " + tag.textContent;
      row.append(name, tag);
      return row;
    }),
  );
  const { label, winner } = game.status;
  $("turn").textContent = waiting
    ? ""
    : game.done
      ? winner === -1
        ? "Draw"
        : player(winner) + " wins"
      : worker
        ? "Thinking…"
        : room && game.turn === room.me
          ? "Your turn · " + labels[game.turn]
          : labels[game.turn] + " to move";
  $("result").textContent = waiting || (pending ? "Sending…" : label === "In play" ? "" : label);
  $("count").textContent = game.actions.length;
  if ($("history").childElementCount !== game.history.length) {
    $("history").replaceChildren(
      ...game.history.map(({ seat, text }) => {
        const li = document.createElement("li");
        li.textContent = labels[seat] + " · " + text;
        return li;
      }),
    );
    $("history").scrollTop = $("history").scrollHeight;
  }
  if (room) $("stats").textContent = "Round " + room.net.round + " · You play " + labels[room.me];
  else {
    const s = stats();
    $("stats").textContent =
      "Local · " + s.wins + " wins · " + s.losses + " losses · " + s.draws + " draws";
  }
}
function complete() {
  if (!game.done || finished) return;
  finished = true;
  const { winner, label } = game.status;
  if (!room) return save(winner);
  const outcome =
    winner === room.me ? "win" : winner === -1 && !game.out.includes(room.me) ? "draw" : "loss";
  for (const d of [$("help"), $("promotion")]) if (d.open) d.close();
  room.result(
    winner === -1 ? "Draw" : winner === room.me ? "You win" : player(winner) + " wins",
    label + " · " + game.history.length + " turns",
    outcome,
  );
}
function publish() {
  if (room?.host && !waiting) room.net.publish(packet(game, room.net.round));
}
function updated() {
  if ($("promotion").open) $("promotion").close();
  selected = -1;
  pending = false;
  publish();
  if (!game.done && computer() && game.turn !== 0) startCPU();
  complete();
  render(true);
}
function send(cmd) {
  if (!myTurn() || !cmd) return;
  if (room && !room.host) {
    room.net.input([game.actions.length, ...cmd]);
    pending = true;
    selected = -1;
    render();
  } else if (game.apply(game.turn, cmd)) updated();
}
function choose(i) {
  if (!myTurn()) return;
  const candidates = game.moves(selected).filter((m) => m.to === i);
  if (candidates.length > 1) {
    const dialog = $("promotion"),
      position = game,
      ply = game.actions.length;
    dialog.returnValue = "";
    dialog.onclose = () => {
      if (position !== game || game.actions.length !== ply) return;
      const choice = candidates.find((m) => m.promotion === dialog.returnValue);
      if (choice) send(encode(choice));
    };
    dialog.showModal();
  } else if (candidates.length) send(encode(candidates[0]));
  else {
    selected = selected !== i && game.board[i]?.seat === game.turn ? i : -1;
    render();
  }
}
function stopCPU() {
  worker?.terminate();
  worker = null;
}
function startCPU() {
  const cpu = new Worker(new URL("./cpu.mjs", import.meta.url), { type: "module" });
  worker = cpu;
  cpu.onmessage = ({ data }) => {
    if (worker !== cpu) return;
    stopCPU();
    if (game.apply(game.turn, data)) updated();
  };
  cpu.onerror = () => {
    if (worker !== cpu) return;
    stopCPU();
    render();
    $("result").textContent = "Computer unavailable. Undo to retry.";
  };
  cpu.postMessage({ fen: game.classic?.fen(), state: game.variant, level: $("difficulty").value });
}
function zoom(on) {
  const area = $("board");
  area.classList.toggle("zoomed", on);
  $("zoom").textContent = on ? "Fit" : "Zoom";
  $("zoom").setAttribute("aria-pressed", String(on));
  if (on) {
    const cell = board.cells[selected]?.g;
    const r = area.getBoundingClientRect(),
      c = cell?.getBoundingClientRect();
    area.scrollLeft = c
      ? c.left + c.width / 2 - r.left - r.width / 2
      : (area.scrollWidth - area.clientWidth) / 2;
    area.scrollTop = c
      ? c.top + c.height / 2 - r.top - r.height / 2
      : area.scrollHeight - area.clientHeight;
  }
}
$("zoom").onclick = () => zoom(!$("board").classList.contains("zoomed"));
function reset() {
  zoom(false);
  stopCPU();
  game = new Match(room ? room.slots.length : ["bots", "three"].includes($("mode").value) ? 3 : 2);
  view = room?.me || 0;
  selected = -1;
  pending = finished = false;
  waiting = "";
  $("setup").hidden = $("undo").hidden = !!room;
  $("resign").hidden = !room;
  $("new").textContent = room ? "Leave" : "New game";
  render();
}
$("new").onclick = () => {
  if (room) {
    if (confirm(room.host ? "End the room for everyone?" : "Leave this room?")) room.leave();
  } else reset();
};
$("mode").onchange = reset;
$("rules").onclick = () => $("help").showModal();
$("flip").onclick = () => {
  view = (view + 1) % game.size;
  render();
};
$("undo").onclick = () => {
  if (room || game.done || !game.actions.length) return;
  stopCPU();
  const moves = game.actions.slice();
  do {
    moves.pop();
  } while (computer() && moves.length % game.size);
  game = new Match(game.size);
  for (const move of moves) game.apply(game.turn, move);
  selected = -1;
  render();
};
$("copy").onclick = async () => {
  const text =
    game.classic?.pgn() ?? game.history.map(({ seat, text }) => colors()[seat] + " " + text).join("\n");
  try {
    await navigator.clipboard.writeText(text);
    $("result").textContent = "Copied";
  } catch {
    $("result").textContent = "Clipboard unavailable";
  }
};
$("resign").onclick = () => {
  if (!room || !confirm("Resign this round?")) return;
  const cmd = resign(room.me);
  if (room.host) {
    if (game.apply(room.me, cmd)) updated();
  } else {
    pending = true;
    room.net.input([game.actions.length, ...cmd]);
    render();
  }
};
reset();
if (action) {
  const { openLobby } = await import("../../arcade/rooms/lobby.mjs?v=stable-batch-1");
  openLobby(action, {
    slug: "chess",
    version: "1.1.0",
    maxPlayers: 3,
    checkpoint(){return Array.from(packet(game,room.net.round))},
    start(self, players, net, leave, result, checkpoint) {
      const slots = players.map((p) => p.slot);
      // Alternate the first move across rematches without changing relay roles.
      slots.push(...slots.splice(0, (net.round - 1) % slots.length));
      room = { me: slots.indexOf(self.slot), host: self.role === "host", slots, net, leave, result };
      reset();
      if(room.host&&checkpoint){
        if(!Array.isArray(checkpoint)||checkpoint.length>6150||!receive(game,net.round,new Uint8Array(checkpoint)))throw new Error("Invalid chess checkpoint");
        render();complete();
      }
      publish();
    },
    names() {
      if (room) render();
    },
    wait(text) {
      waiting = text;
      render();
    },
    stop() {
      waiting = "Room closed";
      stopCPU();
    },
    roster(players, reason) {
      waiting = reason;
      pending = false;
      if (room.host) {
        for (const [i, slot] of room.slots.entries()) {
          if (!players.some((p) => p.slot === slot) && game.apply(i, resign(i))) {
            selected = -1;
            if ($("promotion").open) $("promotion").close();
          }
        }
        publish();
        complete();
      }
      render();
    },
    sync: publish,
    input(slot, cmd) {
      if (waiting || !Array.isArray(cmd) || cmd.length !== 4 || cmd[0] !== game.actions.length) return;
      const seat = room.slots.indexOf(slot);
      if (game.apply(seat, cmd.slice(1))) updated();
    },
    frame(bytes) {
      try {
        const before = game.actions.length;
        if (!receive(game, room.net.round, bytes)) return;
        if (before !== game.actions.length) updated();
        else if (pending) {
          pending = false;
          render();
        }
      } catch {
        room.net.leave();
      }
    },
  });
}
