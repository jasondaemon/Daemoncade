import { view, fit, $ } from "./view.mjs?v=2";
import { controls } from "./controls.mjs?v=2";
import { sparks } from "./art.mjs";
const { default: g } = await import(new URL("game.js?v=retro-2", document.baseURI));
view(g);
await import("../play-input.js?v=1");
const screen = $("screen"),
  c = screen.getContext("2d"),
  action = new URLSearchParams(location.search).get("room");
const online = g.online && ["host", "join"].includes(action),
  paddle = g.kind === "paddle",
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const r = { active: false, paused: false, wait: "", me: 0, playing: () => r.active && !r.paused && !r.wait };
const key = "daemoncade.retro." + g.slug;
let settings = {},
  audio,
  room,
  best = 0,
  previous = 0,
  elapsed = 0;
try {
  settings = JSON.parse(localStorage.getItem(key)) || {};
} catch {}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {}
}
function tone(freq, len = 0.09, music = false) {
  if (settings.muted || !audio) return;
  const o = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  o.type = music ? "square" : "triangle";
  o.frequency.value = freq;
  if (!music) o.frequency.exponentialRampToValueAtTime(freq * 0.52, t + len);
  gain.gain.value = music ? 0.018 : 0.12;
  gain.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(gain).connect(audio.destination);
  o.start();
  o.stop(t + len);
}
function enable() {
  if (!settings.muted && window.AudioContext) {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  }
}
$("music").checked = settings.music === true;
$("music").onchange = () => {
  settings.music = $("music").checked;
  if (settings.music) {
    settings.muted = false;
    enable();
    tone(440, 0.14, true);
  }
  save();
  render();
};
let lastBeat = -1,
  lastEffect = -1;
function soundtrack(s) {
  if (!audio || settings.muted) return;
  const beat = Math.floor(s.age / 10);
  if (settings.music && beat !== lastBeat) {
    lastBeat = beat;
    const root = [0, -5, -2, -7][Math.floor(beat / 8) % 4],
      note = [0, 12, 19, 15, 0, 12, 22, 19][beat % 8];
    tone((g.W === 480 ? 110 : 130.81) * 2 ** ((root + note) / 12), 0.15, true);
  }
  const fx = s.fx.at(-1);
  if (fx && fx.at !== lastEffect && s.age - fx.at < 5) {
    lastEffect = fx.at;
    tone(420 + fx.tone * 90);
  }
}
const options = { mode: Object.keys(g.modes)[0], level: "normal", points: "5", ramp: "On" };
function choice(k, label, values) {
  const l = document.createElement("label"),
    sel = document.createElement("select");
  sel.id = k;
  for (const [v, t] of Object.entries(values)) sel.add(new Option(t, v));
  sel.value = Object.hasOwn(values, settings[k]) ? settings[k] : options[k];
  options[k] = sel.value;
  sel.onchange = () => {
    settings[k] = options[k] = sel.value;
    save();
    preview();
  };
  l.append(label, sel);
  $("choices").append(l);
}
if (!online) {
  if (Object.keys(g.modes).length > 1) choice("mode", "Mode", g.modes);
  choice("level", paddle ? "CPU skill" : "Difficulty", { easy: "Easy", normal: "Normal", hard: "Hard" });
  for (const [k, v] of Object.entries(g.extra || {}))
    choice(k, k === "points" ? "Play to" : "Speed ramp", Object.fromEntries(v.map((x) => [x, x])));
} else options.mode = "online";
const control = controls(g, r, play, () => pause(!r.paused));
function record(i) {
  const m = options.mode;
  return {
    game: g.slug,
    difficulty: options.level,
    mode: m === "local" ? "local-" + (i + 1) : g.slug === "snake" && m === "wrap" ? "solo" : m,
  };
}
function setup(demo) {
  const opts = { ...options, level: ["easy", "normal", "hard"].indexOf(options.level) };
  r.s = {
    opts,
    age: 0,
    stage: 1,
    score: [0, 0],
    lives: opts.mode === "online" || opts.mode === "local" ? 4 : 3,
    done: false,
    fx: [],
    ...g.make(opts, demo),
  };
  const rec = record(r.me);
  best = GameScores.game(g.slug).best?.[rec.mode + ":" + rec.difficulty + ":score"]?.value || 0;
  control.clear();
  control.buttons();
  r.paused = false;
  elapsed = 0;
  previous = performance.now();
  if (paddle && !online) {
    $("level").parentElement.hidden = opts.mode !== "cpu";
    $("points").parentElement.hidden = opts.mode === "solo";
  }
}
function preview() {
  r.active = false;
  setup(true);
  render();
}
function begin() {
  setup(false);
  r.active = true;
  render();
  screen.focus({ preventScroll: true });
  tone(660);
}
function pause(value) {
  if (!r.active || r.wait) return;
  if (online) room?.setPause(value);
  else {
    control.clear();
    r.paused = value;
    render();
  }
  if (!value) screen.focus({ preventScroll: true });
}
function play() {
  if (document.querySelector("dialog[open]")) return;
  enable();
  if (r.active) pause(!r.paused);
  else if (!online) begin();
}
function finish() {
  if (!r.active) return;
  r.active = false;
  control.clear();
  tone(165, 0.4);
  const s = r.s,
    [a, b] = s.score,
    dual = options.mode === "local" || online || options.mode === "cpu",
    winner = s.rival ? s.winner : a === b ? -1 : Number(b > a),
    win = winner === r.me;
  const msg = dual
    ? winner === -1
      ? "Draw"
      : online
        ? win
          ? "You win!"
          : r.name(1 - r.me) + " wins"
        : options.mode === "local"
          ? "Player " + (winner + 1) + " wins"
          : win
            ? "You win!"
            : "CPU wins"
    : s.snake?.length === 400
      ? "You win!"
      : "Game over";
  const detail =
    (s.rival ? "Fruit points " : "") +
    (dual ? a + " – " + b : "Score " + a) +
    " · " +
    (g.summary?.(s) || (g.kind === "grid" ? "Run " : "Wave ") + s.stage);
  for (const i of options.mode === "local" ? [0, 1] : [r.me]) {
    try {
      GameScores.record({ ...record(i), value: s.score[i] });
    } catch {}
  }
  const high = s.score[r.me] > best;
  best = Math.max(best, s.score[r.me]);
  $("settings").close();
  render();
  banner(msg, detail + (high && !dual ? " · New best!" : ""));
  if (online) r.result(msg, detail, winner === -1 ? "draw" : win ? "win" : "loss");
}
function banner(msg, detail = "") {
  $("banner").hidden = !msg;
  set("message", msg);
  set("detail", detail);
}
function set(id, val) {
  const el = $(id);
  if (el.textContent !== String(val)) el.textContent = val;
}
function draw() {
  const demo = !r.active && !r.s.done,
    s = r.me && room && r.playing() ? room.interpolate() : r.s;
  g.draw(c, s, demo);
  if (!reduced.matches) sparks(c, s);
  const dual = online || ["local", "cpu"].includes(options.mode);
  set("left", online ? (r.me ? "" : "You · ") + (r.name?.(0) || "Host") : dual ? "Player 1" : "Score");
  set(
    "right",
    online
      ? (r.me ? "You · " : "") + (r.name?.(1) || "Guest")
      : options.mode === "cpu"
        ? "CPU"
        : dual
          ? "Player 2"
          : "Best",
  );
  set("one", String(s.score[0]).padStart(dual ? 2 : 5, "0"));
  set("two", String(dual ? s.score[1] : best).padStart(dual ? 2 : 5, "0"));
  set("status", demo ? g.modes[options.mode] || "Private room" : g.hud(s));
  if (g.actions)
    Array.from($("pad").children).forEach((b, i) => {
      const id = online ? r.me : Math.floor(i / 2),
        p = s.players[id],
        n = i % 2 ? p.bombs : p.missiles;
      const label = (options.mode === "local" ? "P" + (id + 1) + " " : "") + g.actions[i % 2] + " " + n;
      if (b.textContent !== label) b.textContent = label;
    });
}
function render() {
  draw();
  if (!r.s.done) banner(r.wait || (r.paused ? "Paused" : ""));
  set("play", r.active ? (r.paused ? "▶ Resume" : "Ⅱ Pause") : r.s.done ? "▶ Again" : "▶ Start");
  $("play").disabled = !!r.wait || (!!online && !r.active);
  set("options", r.active ? "Help" : "Setup");
  set("sound", settings.muted ? "Muted" : "Sound");
  $("sound").setAttribute("aria-pressed", String(!settings.muted));
  let hint = g.hint;
  if (paddle && options.mode !== "solo")
    hint =
      (online
        ? "You play " + (r.rotate ? (r.me ? "top" : "bottom") : r.me ? "right" : "left")
        : r.rotate
          ? "P1 bottom"
          : "P1 left") +
      " · First to " +
      options.points +
      " · Drag to move";
  else if (g.slug === "road-hopper" && options.mode === "road")
    hint = "Hop past nine lanes of traffic. Rest on grass.";
  else if (r.s.rival)
    hint = online
      ? "You are " + (r.me ? "pink" : "teal") + " · Avoid both tails and walls"
      : "Swipe on your half or turn with ↶ ↷ · Last survivor wins";
  else if (r.s.angles?.length === 2)
    hint = online
      ? "You fly " + (r.me ? "pink" : "teal") + " · Shared lives, separate scores"
      : "P1 teal · P2 pink · Hold to turn or use A/D and ←/→";
  else if (r.s.players?.length === 2)
    hint = online
      ? "You fly " + (r.me ? "pink" : "teal") + " · Drag to move · Shared hulls"
      : "Split WASD and arrows or start a drag on each half.";
  set("hint", hint);
}
$("play").onclick = play;
$("sound").onclick = () => {
  settings.muted = !settings.muted;
  save();
  enable();
  tone(810);
  render();
};
$("options").onclick = () => {
  if (r.playing()) pause(true);
  $("choices").hidden = r.active || online;
  $("reset").hidden = !r.active;
  set("reset", online ? "Leave room" : "End run & change setup");
  $("settings").showModal();
};
$("close").onclick = () => $("settings").close();
$("reset").onclick = () => {
  if (online) return room.exit();
  if (confirm("End this run and return to setup?")) {
    preview();
    $("choices").hidden = false;
    $("reset").hidden = true;
  }
};
function interrupt() {
  control.clear();
  if (r.playing()) pause(true);
}
screen.addEventListener("playcancel", interrupt);
addEventListener("message", (e) => {
  if (e.source === parent && e.origin === location.origin && e.data?.type === "daemoncade:suspend")
    interrupt();
});
new ResizeObserver(() => {
  control.clear();
  r.rotate = fit(g);
  render();
}).observe($("field"));
r.rotate = fit(g);
preview();
function frame(now) {
  const dt = Math.max(0, Math.min(100, now - previous));
  previous = now;
  if (r.playing()) {
    room?.update(now);
    if (!r.me) {
      elapsed += dt;
      if (elapsed < 1000 / 60) {
        requestAnimationFrame(frame);
        return;
      }
      while (elapsed >= 1000 / 60 && r.playing()) {
        elapsed -= 1000 / 60;
        const s = r.s;
        s.age++;
        g.tick(s, control.inputs);
        for (const p of control.inputs) p.a = p.b = false;
        soundtrack(s);
        if (s.done) {
          room?.sync();
          finish();
        }
      }
    }
    if (r.playing()) {
      if (r.me) soundtrack(r.s);
      draw();
    }
  }
  requestAnimationFrame(frame);
}
if (online) {
  $("room-dialog").addEventListener("click", enable);
  const { match } = await import("./match.mjs?v=room-batch-2");
  room = match(action, g, r, control, begin, render, finish);
}
requestAnimationFrame(frame);
