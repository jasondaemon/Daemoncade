import { arcadeResult, nextGoal, objective } from "./progress.js?v=5";
import { trails } from "./trails.js?v=4";
import { journal, checkpoint, complete, total } from "./journal.js?v=4";
import { forest } from "./forest.js?v=4";
import { actionFor, run, tick, score, countRelics, STEP, vineTip } from "./wilds.js?v=4";
import { unlock, mute, chime, percussion } from "./music.js?v=4";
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
const book = journal(read("journal"), read("trail"));
let bank = null;
const bestRun = () => Number(read("arcadeBest")) || 0;
function modeLabel() {
  return state.mode === "expedition" ? "Expedition" : bank ? "Arcade" : "Timed practice";
}
let crowned = total(book) === 15;
function storeCamp() {
  if (state.mode === "expedition") {
    checkpoint(book, state);
    save("journal", book);
  }
}
let state = run(),
  screen = "title",
  frame = 0,
  last = 0,
  acc = 0,
  press = false,
  action = false,
  notice = "",
  until = 0,
  sound = read("music") !== false;
const active = new Map(),
  pad = [...document.querySelectorAll("[data-key]")];
let render,
  catchHeld = false;
function draw(dt = 0) {
  state.crowned = crowned;
  render?.(state, dt, screen === "title" || screen === "map", reduced.matches);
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
  press = action = false;
  pad.forEach((b) => b.classList.remove("down"));
}
function menu(kind, headline, subtitle, info, buttons) {
  $("routes")?.remove();
  screen = kind;
  $("cover").dataset.menu = kind;
  $("cover").scrollTop = 0;
  $("kicker").textContent =
    kind === "title"
      ? "Daemoncade  /  Adventure"
      : kind === "map"
        ? "Expedition journal"
        : kind === "help"
          ? "How to play"
          : modeLabel() + "  /  Trail " + (state.level + 1) + " of " + trails.length;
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
  bank = null;
  state = run();
  state.x = 4.2;
  const i = nextGoal(book),
    allClear = book.entries.every((e) => e.best),
    hasSave = book.saves[i]?.camp > 2;
  const label = allClear ? "Revisit" : i || hasSave ? "Continue" : "Expedition";
  menu(
    "title",
    "Jungle Jumper",
    trails[i].name,
    crowned
      ? "Sun Crown earned · " + book.entries.filter((e) => e.clean).length + " / 5 flawless"
      : total(book) + " / 15 relics · Find them all to earn the Sun Crown.",
    [
      [label, () => resumeTrail(i)],
      ["Arcade", startArcade],
      ["Trail map", () => map(i)],
      ["How to play", help],
    ],
  );
  const descriptions = [
    (label === "Expedition" ? "Saved adventure" : "Expedition · " + trails[i].name) + " · Unlimited retries",
    "3 lives · 5 trails · 110s per trail" + (bestRun() ? " · Best " + bestRun() : ""),
  ];
  for (const [n, detail] of descriptions.entries()) {
    const button = $("actions").children[n],
      name = document.createElement("strong"),
      copy = document.createElement("span");
    name.textContent = button.textContent;
    copy.textContent = detail;
    button.replaceChildren(name, copy);
  }
}
function startArcade() {
  bank = { points: 0, relics: 0, lives: 3 };
  start("arcade");
}
function resumeTrail(i) {
  start("expedition", book.saves[i] || {}, i);
}
function map(i) {
  state = run("expedition", {}, i);
  state.x = 4.2;
  const trail = trails[i],
    r = book.entries[i],
    old = book.saves[i];
  const actions = [[old ? "Resume" : r.best ? "Replay" : "Explore", () => resumeTrail(i)]];
  if (old) actions.push(["Restart", () => start("expedition", {}, i)]);
  actions.push([
    "Timed practice",
    () => {
      bank = null;
      start("arcade", {}, i);
    },
  ]);
  actions.push(["Back", title]);
  menu(
    "map",
    "Trail map",
    total(book) + " / 15 relics · " + book.entries.filter((e) => e.clean).length + " / 5 flawless",
    objective(book, i) + (r.best ? " Best " + r.best + "." : ""),
    actions,
  );
  const list = document.createElement("div");
  list.id = "routes";
  trails.forEach((t, index) => {
    const entry = book.entries[index],
      button = document.createElement("button");
    button.disabled = index > book.frontier;
    button.setAttribute("aria-pressed", index === i);
    const number = document.createElement("b"),
      name = document.createElement("span"),
      marks = document.createElement("small");
    number.textContent = "0" + (index + 1);
    name.textContent = t.name;
    marks.textContent = button.disabled
      ? "Locked"
      : (entry.clean ? "★ " : entry.best ? "✓ " : "") +
        [1, 2, 4].map((bit) => (entry.relics & bit ? "◆" : "◇")).join("");
    button.append(number, name, marks);
    button.onclick = () => {
      map(index);
      $("routes").children[index].focus({ preventScroll: true });
    };
    list.append(button);
  });
  $("area").after(list);
}
function help() {
  menu(
    "help",
    "Trail guide",
    state.trail.name,
    touch.matches
      ? "Move with ◀ ▶. Hold Jump to leap and catch the vine. Release over the far bank. Tap Action by the pink flower to grow a bridge. Flags save your trek. Arcade starts with 3 lives. Clear each trail in 110s. Get all 3 relics for an extra life, up to 5. Leaving ends the run."
      : "Move with A/D or ← →. Hold Space to leap and catch the vine. Release over the far bank. Use Action (E, ↓ or gamepad X) by the flower. Esc pauses. Gamepad uses stick, A and X. Flags save your trek. Arcade starts with 3 lives. Clear each trail in 110s. Get all 3 relics for an extra life, up to 5. Leaving ends the run.",
    [["Back", title]],
  );
}
function start(mode, data = {}, level = 0) {
  $("routes")?.remove();
  if (mode === "expedition") bank = null;
  state = run(mode, data, level);
  if (bank) state.lives = bank.lives;
  document.querySelector("canvas").setAttribute("aria-label", modeLabel() + " · " + state.trail.name);
  state.falls = data.falls || 0;
  state.elapsed = data.elapsed || 0;
  until = 0;
  storeCamp();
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
  storeCamp();
  menu(
    "pause",
    "Paused",
    state.trail.name,
    `Score ${score(state) + (bank?.points || 0)} · ${countRelics(state)} of 3 relics. ` +
      (bank
        ? state.lives + (state.lives === 1 ? " life" : " lives") + " left. Leaving ends this run."
        : state.mode === "arcade"
          ? "One trail only. Your Expedition is safe."
          : "Last flag saved. " + objective(book, state.level)),
    [
      ["Resume", play],
      ["Leave trail", title],
    ],
  );
}
$("pause").onclick = pause;
function record(mode, difficulty, value) {
  try {
    window.GameScores?.record({ game: "jungle-jumper", mode, difficulty, value });
  } catch {}
}
function finish() {
  const s = state,
    i = s.level,
    won = s.status === "won",
    last = i === trails.length - 1,
    n = score(s);
  const summary =
    countRelics(s) +
    " / 3 relics · " +
    Math.floor(s.elapsed) +
    "s · " +
    (s.falls ? s.falls + (s.falls === 1 ? " fall" : " falls") : won ? "★ Flawless" : "No falls");
  const reason = s.lives ? "Time ran out" : "Out of lives";
  if (sound) chime(s.status);
  if (bank) {
    const result = arcadeResult(s, bank),
      old = bestRun();
    save("arcadeBest", Math.max(old, result.points));
    const details = summary + " · +" + n + " pts · Run " + result.points;
    if (result.next !== null) {
      const next = result.next;
      menu(
        "end",
        "Trail clear",
        s.trail.name + " → " + trails[next].name,
        details + " · " + (result.bonus ? "+1 life! " : "") + result.lives + " ♥ · Timer resets to 110s",
        [
          [
            "Next trail",
            () => {
              bank = result;
              start("arcade", {}, next);
            },
          ],
          [
            "End run",
            () => {
              record("arcade", "five-trails", result.points);
              title();
            },
          ],
        ],
      );
    } else {
      record("arcade", "five-trails", result.points);
      menu(
        "end",
        won ? "Run complete" : "Game over",
        won ? "All five trails cleared" : reason + " · " + s.trail.name,
        result.cleared +
          " / 5 trails · " +
          result.relics +
          " / 15 relics · Score " +
          result.points +
          (result.points > old ? " · New best!" : " · Best " + old),
        [
          ["Play again", startArcade],
          ["Title", title],
        ],
      );
    }
    return;
  }
  const actions = [
    ["Play again", () => start(s.mode, {}, i)],
    ["Trail map", () => map(i)],
    ["Title", title],
  ];
  const id = s.mode + "." + i,
    old = Number(read(id) ?? (!i ? read(s.mode) : 0)) || 0;
  save(id, Math.max(old, n));
  record(s.mode, i ? "trail-" + (i + 1) : "default", n);
  if (s.mode === "arcade") {
    menu(
      "end",
      won ? "Practice clear" : "Try again",
      won ? s.trail.name + " complete" : reason,
      summary + " · Score " + n + " · Best " + Math.max(n, old),
      actions,
    );
    return;
  }
  const wasCrowned = crowned;
  complete(book, s);
  crowned = total(book) === 15;
  save("journal", book);
  const goal = nextGoal(book),
    mastered = book.entries.every((e) => e.clean && e.relics === 7);
  const keepGoing = !last && !book.entries.every((e) => e.best);
  if (keepGoing) actions.unshift(["Next trail", () => resumeTrail(i + 1)]);
  else if (!mastered) actions.unshift(["Next goal", () => map(goal)]);
  else actions.unshift(["Arcade", startArcade]);
  const reward =
    crowned && !wasCrowned
      ? "Sun Crown earned!"
      : mastered
        ? "All five trails mastered"
        : last
          ? "All five trails clear"
          : s.trail.name + " complete";
  const target = keepGoing
    ? "Next · " + trails[i + 1].name
    : mastered
      ? "Try all five on three lives."
      : trails[goal].name + " · " + objective(book, goal);
  menu(
    "end",
    last ? "Vault open" : "Trail clear",
    reward,
    summary + " · Score " + n + " · " + total(book) + " / 15 collected. " + target,
    actions,
  );
}
function hint() {
  const { x, y, swing, escape, wait, trail, level } = state;
  const { vine, shrine } = trail;
  if (wait) return "Back to the flag";
  if (bank && state.elapsed < 1.4)
    return trail.name + (level < trails.length - 1 && state.lives < 5 ? " · 3 relics earn a life" : "");
  if (swing && catchHeld) return "Hold Jump again to control the vine";
  if (swing) return vineTip(state.swingTime, vine).x > vine + 2 ? "Release now!" : "Hold for the far bank";
  if (x > vine - 9 && x < vine) return "Hold jump near the edge to catch the vine";
  if (actionFor(state) === "bridge")
    return touch.matches ? "Tap Action to grow a bridge" : "Grow a bridge · Action / E / ↓ / X";
  if (escape) return trail.chase + "! Run right →";
  if (level) {
    if (state.gliding) return "Hold Jump to glide";
    const ledge = trail.ground.find(([a, b, , k]) => k && x >= a - 3 && x <= b);
    if (ledge?.[3] === "spring") return "Run onto the blue lily · Keep moving →";
    if (ledge?.[3] === "wind") return "Hold Jump from the edge to glide";
    if (ledge?.[3] === "crack") return "Amber stone crumbles · Keep moving!";
    if (x < 6) return trail.name;
  }
  if (state.elapsed < until) return notice;
  if (x < 7) return touch.matches ? "Run right · Hold Jump for distance" : "Move → or D · Hold Space to jump";
  if (trail.snakes.some((n) => x > n - 5 && x < n - 1)) return "Leap over the viper";
  if (!level && x > 45 && x < 50) return "A hidden trail lies below";
  if (y < -2) return "Follow the crystals →";
  if (!level && x > 69 && x < 76 && y < 0) return "Jump up the steps →";
  if (x > shrine - 6) return "Beyond the arch, keep moving!";
  return "";
}
function hud() {
  const set = (id, v) => {
    if ($(id).textContent !== v) $(id).textContent = v;
  };
  set("score", String((bank?.points || 0) + score(state)).padStart(5, "0"));
  set(
    "stage",
    bank
      ? "Arcade " + (state.level + 1) + "/5"
      : state.mode === "arcade"
        ? "Practice"
        : "Trail " + (state.level + 1) + "/5",
  );
  set("relics", "◆ " + countRelics(state) + "/3");
  set(
    "clock",
    state.mode === "arcade" ? "♥ " + state.lives + "  ·  " + Math.ceil(110 - state.elapsed) + "s" : "",
  );
  set("hint", hint());
  set(
    "jump",
    state.swing && !catchHeld && state.x > state.trail.vine + 2 ? "Let go" : state.swing ? "Hold" : "Jump",
  );
  const ready = !!actionFor(state);
  $("action").disabled = !ready;
  $("pad").classList.toggle("ready", ready);
  $("progress").style.width = Math.min(100, (100 * state.x) / state.trail.finish) + "%";
}
const held = (k) => [...active.values()].includes(k);
function loop(now) {
  if (screen !== "play") return;
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  acc += dt;
  if (!controller()) return;
  if (sound) percussion(state.escape, state.level);
  const dir = Number(held("right")) - Number(held("left")),
    jump = held("jump") || catchHeld;
  while (acc >= STEP) {
    tick(state, { dir, jump, press, action });
    press = action = false;
    acc -= STEP;
  }
  for (const e of state.events) {
    if (sound) chime(e);
    if (e === "fall") storeCamp();
    if (e === "camp" || ["Sun", "Tide", "Sky"].includes(e)) {
      storeCamp();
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
    ["action", down(2)],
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
  if (key === "action") action = true;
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
// Keyboard or assistive activation emits a click without a pointer press.
$("action").onclick = (e) => {
  if (!e.detail && screen === "play") action = true;
};
const keys = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "jump",
  ArrowUp: "jump",
  KeyW: "jump",
  KeyE: "action",
  KeyX: "action",
  ArrowDown: "action",
};
addEventListener("keydown", (e) => {
  if (rotateRequired.matches || e.altKey || e.metaKey || e.ctrlKey) return;
  if (e.code === "Escape" && !e.repeat) {
    if (screen === "pause") play();
    else if (screen === "help" || screen === "map") title();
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
