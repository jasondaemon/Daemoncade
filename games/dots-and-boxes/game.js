import { Board, sizes } from "./rules.mjs";

const $ = (id) => document.getElementById(id);
const grid = $("board");
const action =
  ["https://arcade.jasondaemon.net", "https://dev.jasondaemon.net"].includes(location.origin) &&
  /^\?room=(host|join)$/.exec(location.search)?.[1];
const key = "jasondaemon.dots-boxes.stats.v1";
const labels = ["A", "B"];
let game, room, timer, stroke;
const edges = [],
  boxes = [];
const cpu = () => !action && $("mode").value === "cpu" && game.turn === 1;
const playable = () => game && game.winner === null && (action ? room?.myTurn() : !cpu());
function stats() {
  const data = { wins: 0, losses: 0, draws: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const field of Object.keys(data))
      if (Number.isSafeInteger(saved?.[field])) data[field] = saved[field];
  } catch {}
  return data;
}
function save() {
  const s = stats(),
    mode = $("mode").value;
  const result = game.winner === -1 ? "draws" : mode === "cpu" && game.winner === 1 ? "losses" : "wins";
  s[result]++;
  try {
    localStorage.setItem(key, JSON.stringify(s));
    GameScores.record({
      game: "dots-and-boxes",
      mode,
      difficulty: game.n + "x" + game.n,
      value: s.wins,
      meta: { result },
    });
  } catch {}
}

function build() {
  const { n } = game;
  const width = 2 * n + 1;
  grid.style.setProperty("--tracks", width);
  const nodes = [];
  edges.length = boxes.length = 0;
  for (let y = 0; y < width; y++)
    for (let x = 0; x < width; x++) {
      const row = Math.floor(y / 2),
        col = Math.floor(x / 2);
      const line = x % 2 !== y % 2;
      const node = document.createElement(line ? "button" : "div");
      if (line) {
        const horizontal = x % 2 === 1;
        const id = horizontal ? row * n + col : game.half + row * (n + 1) + col;
        node.className = "edge " + (horizontal ? "h" : "v");
        node.dataset.edge = id;
        node.setAttribute(
          "aria-label",
          (horizontal ? "Horizontal" : "Vertical") + " line, row " + (row + 1) + ", column " + (col + 1),
        );
        node.onclick = () => choose(id);
        edges[id] = node;
      } else if (x % 2) {
        node.className = "box";
        boxes.push(node);
      } else {
        node.className = "dot";
        node.dataset.dot = row * (n + 1) + col;
      }
      nodes.push(node);
    }
  grid.replaceChildren(...nodes);
}
function hint() {
  return game.gain
    ? (game.gain === 2 ? "Two boxes!" : "Box claimed!") + " Draw again."
    : "Tap a line or drag between dots.";
}
function render() {
  const { turn, score, winner, last } = game;
  grid.dataset.turn = labels[turn];
  edges.forEach((node, i) => {
    node.disabled = game.edges[i] !== null || winner !== null || cpu();
    node.classList.toggle("latest", last === i);
    if (game.edges[i] !== null) node.dataset.owner = labels[game.edges[i]];
  });
  boxes.forEach((node, i) => {
    if (game.boxes[i] === null || node.dataset.owner) return;
    node.textContent = node.dataset.owner = labels[game.boxes[i]];
  });
  $("turn").textContent = winner === null ? labels[turn] : "Done";
  $("turn").closest(".status").dataset.active = winner !== null ? "done" : turn === 0 ? "first" : "second";
  $("turn").dataset.owner = winner === null ? labels[turn] : "";
  $("a").textContent = "A " + score[0];
  $("b").textContent = "B " + score[1];
  if (action) return;
  $("message").textContent =
    winner !== null
      ? winner === -1
        ? "Draw!"
        : (winner === 1 && $("mode").value === "cpu" ? "Computer" : "Player " + labels[winner]) + " wins!"
      : cpu()
        ? "Computer is drawing…"
        : hint();
  const s = stats();
  $("stats").textContent =
    "Local record · " + s.wins + " wins · " + s.losses + " losses · " + s.draws + " draws";
}
function play(id) {
  if (!game.play(id)) return false;
  if (!action && game.winner !== null) save();
  render();
  if (cpu() && game.winner === null) timer = setTimeout(() => play(game.computer()), 420);
  return true;
}
function choose(id) {
  if (!playable() || game.edges[id] !== null) return;
  if (action) room.send(id);
  else play(id);
}
function reset(n) {
  clearTimeout(timer);
  cancelStroke();
  game = new Board(n);
  build();
  render();
}

// Start a stroke only on a dot. A diagonal, occupied or skipped edge cancels it.
function cancelStroke() {
  if (!stroke) return;
  stroke.dot.classList.remove("start");
  edges[stroke.edge]?.classList.remove("preview");
  stroke = null;
}
function target(event) {
  const rect = grid.getBoundingClientRect();
  const tracks = 2 * game.n + 1;
  const x = (((event.clientX - rect.left) / rect.width) * tracks - 0.5) / 2;
  const y = (((event.clientY - rect.top) / rect.height) * tracks - 0.5) / 2;
  const c = Math.round(x),
    r = Math.round(y);
  if (c < 0 || c > game.n || r < 0 || r > game.n || Math.hypot(x - c, y - r) > 0.45) return -1;
  const id = game.between(Number(stroke.dot.dataset.dot), r * (game.n + 1) + c);
  return game.edges[id] === null ? id : -1;
}
grid.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || !playable() || !e.target.matches(".dot")) return;
  grid.setPointerCapture(e.pointerId);
  stroke = { dot: e.target, id: e.pointerId, edge: -1 };
  stroke.dot.classList.add("start");
};
grid.onpointermove = (e) => {
  if (stroke?.id !== e.pointerId) return;
  edges[stroke.edge]?.classList.remove("preview");
  stroke.edge = target(e);
  edges[stroke.edge]?.classList.add("preview");
};
grid.onpointerup = (e) => {
  if (stroke?.id !== e.pointerId) return;
  const id = target(e);
  cancelStroke();
  choose(id);
};
grid.onlostpointercapture = grid.onpointercancel = (e) => {
  if (e.target === grid && stroke?.id === e.pointerId) cancelStroke();
};
window.addEventListener("resize", cancelStroke);
grid.addEventListener("playcancel", cancelStroke);

const size = $("size");
if (action) {
  const { duel } = await import("../../arcade/rooms/duel.mjs?v=stable-batch-1");
  const settings = document.createElement("label");
  settings.id = "size-choice";
  settings.append("Board size", size);
  settings.hidden = action !== "host";
  $("room-body").before(settings);
  room = duel(action, {
    slug: "dots-and-boxes",
    labels,
    sizes,
    chooseSize: () => Number(size.value),
    reset(me, n) {
      settings.hidden = true;
      reset(n);
    },
    turn: () => game.turn,
    winner: () => game.winner,
    hint,
    play,
    reason: () => "A " + game.score[0] + " · B " + game.score[1],
  });
} else {
  const restart = () => reset(Number(size.value));
  $("new").onclick = $("mode").onchange = size.onchange = restart;
  restart();
}
