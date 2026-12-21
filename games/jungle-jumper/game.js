import { forest } from "./forest.js?v=3";
import { run, tick, score, countRelics, snapshot, STEP, FINISH, vineTip } from "./wilds.js?v=3";
import { unlock, mute, chime, percussion } from "./music.js?v=2";
const $ = (id) => document.getElementById(id);
const touch = matchMedia("(pointer: coarse) and (hover: none)"),
  rotateRequired = matchMedia("(pointer: coarse) and (hover: none) and (orientation: portrait)"),
  reduced = matchMedia("(prefers-reduced-motion:reduce)");
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem("emerald2." + k));
  } catch {
    return null;
  }
};
const save = (k, v) => {
  try {
    localStorage.setItem("emerald2." + k, JSON.stringify(v));
  } catch {}
};
let state = run(),
  screen = "title",
  frame = 0,
  last = 0,
  acc = 0,
  press = false,
  power = false,
  notice = "",
  until = 0,
  sound = read("music") !== false;
const active = new Map(),
  pad = [...document.querySelectorAll("[data-key]")];
let render,
  catchHeld = false;
function draw(dt = 0) {
  render?.(state, dt, screen === "title", reduced.matches);
}
function audio() {
  if (sound) unlock();
  else mute();
}
function soundIcon() {
  $("sound").textContent = sound ? "♫" : "×";
  $("sound").setAttribute("aria-pressed", sound);
}
soundIcon();
$("sound").onclick = () => {
  sound = !sound;
  save("music", sound);
  soundIcon();
  audio();
  if (sound) chime("seed");
};
$("full").hidden = !document.fullscreenEnabled;
$("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen();
      if (touch.matches) await window.screen.orientation?.lock?.("landscape");
    }
  } catch {}
};
function clear() {
  active.clear();
  press = power = false;
  pad.forEach((b) => b.classList.remove("down"));
}
function menu(kind, headline, subtitle, info, buttons) {
  screen = kind;
  clear();
  cancelAnimationFrame(frame);
  $("hud").hidden = $("pause").hidden = true;
  $("cover").hidden = false;
  $("heading").replaceChildren();
  for (const word of headline.split(" ")) {
    $("heading").append(word, document.createElement("br"));
  }
  $("area").textContent = subtitle;
  $("info").textContent = info;
  $("actions").replaceChildren(
    ...buttons.map(([name, fn]) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = fn;
      return b;
    }),
  );
  draw();
}
function title() {
  const old = read("trail"),
    has = old && old.camp > 2;
  state = run();
  state.x = 4.2;
  const buttons = [
    [has ? "Continue" : "Expedition", () => start("expedition", has ? old : {})],
    ["Arcade", () => start("arcade")],
    ["How to play", help],
  ];
  if (has) buttons.push(["New trek", () => start("expedition")]);
  menu(
    "title",
    "Jungle Jumper",
    "Emerald Wilds",
    "Wake the jungle, find three lost relics and outrun the flood.",
    buttons,
  );
}
function help() {
  menu(
    "help",
    "Trail guide",
    "Emerald Wilds",
    touch.matches
      ? "Move with ◀ ▶. Hold Jump to leap and catch the vine. Release over the far bank. Tap Bloom at the pink flower. Flags save your trek. Arcade gives you 3 lives and 110 seconds."
      : "Move with A/D or ← →. Hold Space to leap and catch the vine. Release over the far bank. Press E to bloom. Esc pauses. Gamepad uses stick, A and X. Flags save your trek. Arcade gives you 3 lives and 110 seconds.",
    [["Back", title]],
  );
}
function start(mode, data = {}) {
  state = run(mode, data);
  until = 0;
  if (mode === "expedition") save("trail", snapshot(state));
  play();
}
function play() {
  if (rotateRequired.matches) return;
  clear();
  catchHeld = state.swing;
  audio();
  screen = "play";
  $("cover").hidden = true;
  $("pause").hidden = $("hud").hidden = false;
  last = performance.now();
  acc = 0;
  hud();
  draw();
  frame = requestAnimationFrame(loop);
}
function pause() {
  clear();
  mute();
  if (screen !== "play") return;
  menu(
    "pause",
    "Paused",
    "Emerald Wilds",
    `Score ${score(state)} · ${countRelics(state)} of 3 relics. ` +
      (state.mode === "arcade" ? "Leaving ends this run." : "Your last flag is saved."),
    [
      ["Resume", play],
      ["Leave trail", title],
    ],
  );
}
$("pause").onclick = pause;
function finish() {
  const won = state.status === "won",
    n = score(state),
    mode = state.mode,
    record = Number(read(mode)) || 0;
  if (mode === "expedition") save("trail", null);
  save(mode, Math.max(record, n));
  try {
    window.GameScores?.record({ game: "jungle-jumper", mode, value: n });
  } catch {}
  if (sound) chime(state.status);
  menu(
    "end",
    won ? "Trail clear" : "Try again",
    won ? "Emerald Wilds complete" : state.lives ? "Time ran out" : "Out of lives",
    `${countRelics(state)} / 3 relics · ${Math.floor(state.elapsed)}s · ${state.falls} falls. Score ${n} · Best ${Math.max(n, record)}`,
    [
      ["Play again", () => start(mode)],
      ["Title", title],
    ],
  );
}
function hint() {
  const { x, y, swing, t, awake, escape, wait } = state;
  if (wait) return "Back to the flag";
  if (swing && catchHeld) return "Hold Jump again to control the vine";
  if (swing) return vineTip(state.swingTime).x > 38 ? "Release now!" : "Hold for the far bank";
  if (x > 26.8 && x < 36) return "Hold jump near the edge to catch the vine";
  if (x > 78 && !awake && x < 94)
    return touch.matches ? "Tap Bloom to grow a bridge" : "Press E to grow a bridge";
  if (escape) return "Flood! Run right →";
  if (state.elapsed < until) return notice;
  if (x < 7) return touch.matches ? "Run right · Hold Jump for distance" : "Move → or D · Hold Space to jump";
  if (x > 11 && x < 14.6) return "Leap over the viper";
  if (x > 45 && x < 50) return "A hidden trail lies below";
  if (y < -2) return "Follow the crystals →";
  if (x > 69 && x < 76 && y < 0) return "Jump up the steps →";
  if (x > 119) return "Beyond the arch, keep moving!";
  return "";
}
function hud() {
  const set = (id, v) => {
    if ($(id).textContent !== v) $(id).textContent = v;
  };
  set("score", String(score(state)).padStart(5, "0"));
  set("relics", "◆ " + countRelics(state) + "/3");
  set(
    "clock",
    state.mode === "arcade" ? "♥ " + state.lives + "  ·  " + Math.ceil(110 - state.elapsed) + "s" : "",
  );
  set("hint", hint());
  set("jump", state.swing && !catchHeld && state.x > 38 ? "Let go" : state.swing ? "Hold" : "Jump");
  $("power").hidden = state.awake || state.x < 78 || state.x > 94;
  $("progress").style.width = Math.min(100, (100 * state.x) / FINISH) + "%";
}
const held = (k) => [...active.values()].includes(k);
function loop(now) {
  if (screen !== "play") return;
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  acc += dt;
  if (!controller()) return;
  if (sound) percussion(state.escape);
  const dir = Number(held("right")) - Number(held("left")),
    jump = held("jump") || catchHeld;
  while (acc >= STEP) {
    tick(state, { dir, jump, press, power });
    press = power = false;
    acc -= STEP;
  }
  for (const e of state.events) {
    if (sound) chime(e);
    if (e === "camp" || ["Sun", "Tide", "Sky"].includes(e)) {
      if (state.mode === "expedition") save("trail", snapshot(state));
      notice = e === "camp" ? "Checkpoint" : e + " relic found!";
      until = state.elapsed + 1.4;
    }
  }
  state.events.length = 0;
  if (state.status !== "play") {
    finish();
    return;
  }
  hud();
  draw(dt);
  frame = requestAnimationFrame(loop);
}
function controller() {
  let gamepad;
  try {
    gamepad = Array.from(navigator.getGamepads?.() || []).find((g) => g?.mapping === "standard");
  } catch {
    return true;
  }
  const down = (n) => gamepad?.buttons[n]?.pressed;
  for (const [key, on] of [
    ["left", down(14) || gamepad?.axes[0] < -0.35],
    ["right", down(15) || gamepad?.axes[0] > 0.35],
    ["jump", down(0)],
    ["power", down(2)],
  ]) {
    if (on) setKey("pad" + key, key);
    else if (active.has("pad" + key)) release("pad" + key);
  }
  if (down(9)) {
    pause();
    return false;
  }
  return true;
}
function setKey(id, key) {
  if (screen !== "play" || active.get(id) === key) return;
  active.set(id, key);
  if (key === "jump") {
    press = true;
    catchHeld = false;
  }
  if (key === "power") power = true;
  pad.forEach((b) => b.classList.toggle("down", held(b.dataset.key)));
}
function release(id) {
  active.delete(id);
  pad.forEach((b) => b.classList.toggle("down", held(b.dataset.key)));
}
for (const b of pad) {
  b.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    setKey(e.pointerId, b.dataset.key);
  };
  b.onpointermove = (e) => {
    if (!active.has(e.pointerId) || !["left", "right"].includes(b.dataset.key)) return;
    const key = document.elementFromPoint(e.clientX, e.clientY)?.dataset.key;
    setKey(e.pointerId, key === "left" || key === "right" ? key : "neutral");
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    b.addEventListener(type, (e) => release(e.pointerId));
}
const keys = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "jump",
  ArrowUp: "jump",
  KeyW: "jump",
  KeyE: "power",
  ArrowDown: "power",
};
addEventListener("keydown", (e) => {
  if (rotateRequired.matches || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.code === "Escape" && !e.repeat) {
    if (screen === "pause") play();
    else if (screen === "help") title();
    else if (screen === "play") pause();
    return;
  }
  if (e.code === "Enter" && screen !== "play" && !e.repeat && e.target.tagName !== "BUTTON") {
    $("actions").firstChild?.click();
    return;
  }
  if (screen === "play" && keys[e.code]) {
    e.preventDefault();
    if (!e.repeat) setKey(e.code, keys[e.code]);
  }
});
addEventListener("keyup", (e) => release(e.code));
$("world").addEventListener("playcancel", pause);
rotateRequired.addEventListener("change", () => {
  if (rotateRequired.matches) pause();
  else draw();
});
addEventListener("message", (e) => {
  if (e.origin === location.origin && e.source === parent && e.data?.type === "daemoncade:suspend") pause();
});
const canvas = document.querySelector("canvas");
canvas.addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  pause();
  $("info").textContent = "Graphics interrupted. Waiting for recovery…";
});
canvas.addEventListener("webglcontextrestored", () => {
  draw();
  $("info").textContent = "Graphics restored.";
});
try {
  render = forest(canvas, draw);
  title();
} catch (error) {
  console.error(error);
  menu("error", "Jungle Jumper", "Graphics unavailable", "Enable WebGL 2 to open the trail.", [
    ["Retry", () => location.reload()],
  ]);
}
