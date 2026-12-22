import { ladderAt, slideTarget, piston } from "./crossings.js?v=12";
import { missions, prizes, target } from "./encounters.js?v=12";
function missionLine(i, mask) {
  if (!missions[i]) return "";
  const n = bits(mask);
  return missions[i] + " · " + n + "/5 · " + (n >= 3 ? "★ " + prizes[i] : prizes[i] + " at 3");
}
import { gear, levels, worlds, region, routes, pieces, stageName, width } from "./kingdom.js?v=12";
import {
  passport,
  seals,
  journey,
  enter,
  saveFlag,
  settle,
  earned,
  goal,
  bits,
  outfits,
} from "./adventure.js?v=12";
import { arcadeResult, nextGoal, objective } from "./progress.js?v=12";
import { trails } from "./trails.js?v=12";
import { journal, checkpoint, complete, total } from "./journal.js?v=12";
import { forest } from "./forest.js?v=13";
import { actionFor, run, tick, score, countRelics, STEP, vineTip } from "./wilds.js?v=12";
import { unlock, mute, chime, soundtrack } from "./music.js?v=13";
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
  if (journeyState) return modeNames[state.mode];
  return state.mode === "expedition" ? "Expedition" : bank ? "Arcade" : "Timed practice";
}
let crowned = total(book) === 15;
function storeCamp() {
  if (journeyState) {
    if (state.mode === "adventure") {
      saveFlag(b, journeyState, state);
      persist();
    }
    return;
  }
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
  shoot = false,
  slide = false,
  downPressed = false,
  upPressed = false,
  notice = "",
  until = 0,
  sound = read("music") !== false;
const active = new Map(),
  pad = [...document.querySelectorAll("[data-key]")];
let render,
  catchHeld = false;
function draw(dt = 0) {
  state.crowned = crowned || !!b.entries[20].best;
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
  press = action = shoot = slide = downPressed = upPressed = false;
  pad.forEach((b) => b.classList.remove("down"));
}
function menu(kind, headline, subtitle, info, buttons) {
  $("idol").setAttribute("hidden", "");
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
          ? headline === "Challenges"
            ? "Timed runs"
            : headline === "Field kit" || headline === "Sun idol"
              ? "Expedition camp"
              : "How to play"
          : modeLabel() + "  /  Trail " + (state.level + 1) + " of " + trails.length;
  if (journeyState) $("kicker").textContent = modeNames[state.mode] + " / " + state.trail.name;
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
const passportKey = "lostKingdom";
const b = passport(read(passportKey));
const persist = () => save(passportKey, b);
let journeyState = null;
const modeNames = { adventure: "Adventure", daily: "Daily", rush: "Treasure Rush", arcade: "Arcade" };
const today = () => new Date().toISOString().slice(0, 10);
const high = (name) => Number(read("best." + name)) || 0;
const details = (buttons) => {
  for (const [n, text] of buttons.entries()) {
    const button = $("actions").children[n],
      label = document.createElement("strong"),
      copy = document.createElement("span");
    label.textContent = button.textContent;
    copy.textContent = text;
    button.replaceChildren(label, copy);
  }
};
function title() {
  bank = journeyState = null;
  state = run();
  state.x = 4.2;
  const i = goal(b),
    finished = b.entries[20].best;
  menu(
    "title",
    "Jungle Jumper",
    "The Lost Kingdom",
    finished
      ? "Dawn restored · " + seals(b) + " / 106 seals"
      : b.frontier
        ? "Idol pieces " + Math.floor(b.frontier / 4) + " / 5 · " + stageName(i)
        : "Recover five idol pieces to open the Lost Kingdom.",
    [
      [
        finished ? "Revisit" : b.frontier || b.saves[i] ? "Continue" : "Adventure",
        () => begin("adventure", i),
      ],
      ["Arcade", () => begin("arcade")],
      ["Camp", () => camp(i)],
      ["Challenges", challenges],
      ["Classic", classic],
      ["How to play", guide],
    ],
  );
  details([
    b.frontier || b.saves[i]
      ? "Adventure · Gate " + ((b.saves[i]?.part || 0) + 1)
      : "Saved story · Unlimited retries",
    "5 random trails · 3 lives" + (high("arcade") ? " · Best " + high("arcade") : ""),
  ]);
}
function guide() {
  menu(
    "help",
    "Field guide",
    "Reach the golden arches",
    (touch.matches ? "Move with ◀ ▶. Hold Jump" : "Move with A/D or arrows. Hold Space or gamepad A") +
      " to leap and catch vines. Release past the middle, then hold again for the next vine. " +
      (touch.matches
        ? "Hold ▲ or ▼ to climb, even mid-jump. Release to hang. Jump to leave. Shoot fires a seed. Slide dives in water. Action works bridges and levers. "
        : "Hold ↑/↓ or W/S to climb, even mid-jump. Release to hang. Jump to leave. Shoot X, slide or dive C, interact E. Gamepad X, B, Y. ") +
      "Follow gold arrows. Ride moving platforms to the far end before jumping. Three gold refill one shot. A cyan shield absorbs one hit. With a feather, jump again in the air. Flags save Adventure. Collect a turquoise seal in each section for camp outfits. Each fourth trail awards an idol piece. Arcade allows 110s per trail. Find the seal for an extra life, up to five.",
    [["Back", title]],
  );
}
function challenges() {
  const day = today();
  menu(
    "help",
    "Challenges",
    day + " · UTC",
    "Daily Expedition gives everyone the same two trails, three lives and 160 seconds. Retry to beat your local best. Treasure Rush gives you 60 seconds to grab gold, with unlimited falls.",
    [
      ["Daily Expedition · " + high(day), () => begin("daily")],
      ["Treasure Rush · " + high("rush"), () => begin("rush")],
      ["Back", title],
    ],
  );
}
function camp(i) {
  const w = region(i),
    entry = b.entries[i],
    old = b.saves[i];
  const actions = [[old ? "Resume" : entry.best ? "Replay" : "Explore", () => begin("adventure", i)]];
  if (old) actions.push(["Restart", () => begin("adventure", i, true)]);
  actions.push(["Gear", () => kit(i)], ["Back", title]);
  menu(
    "map",
    "Camp",
    worlds[w] + " · " + Math.floor(b.frontier / 4) + "/5 pieces",
    levels[i][1] +
      " " +
      (missions[i] ? missionLine(i, entry.tasks | (old?.tasks || 0)) + ". " : "") +
      (old ? "Gate " + (old.part + 1) + " saved. " : "") +
      (entry.best ? "Best " + entry.best + " · " + (entry.clean ? "★ Flawless" : "Try a clean run") : ""),
    actions,
  );
  $("kicker").textContent = "The Lost Kingdom / " + seals(b) + " seals";
  const list = document.createElement("div");
  list.id = "routes";
  const move = (name, to) => {
    const el = document.createElement("button");
    el.textContent = name;
    el.onclick = () => camp(to);
    list.append(el);
  };
  if (w) move("‹ " + worlds[w - 1], 4 * w - 1);
  for (let n = w * 4; n < Math.min(w * 4 + 4, 21); n++) {
    const r = b.entries[n],
      el = document.createElement("button"),
      marks = document.createElement("small");
    el.disabled = n > b.frontier;
    el.setAttribute("aria-pressed", i === n);
    el.textContent = stageName(n);
    marks.textContent = el.disabled
      ? "Locked"
      : routes(n)
          .map((_, k) => (r.seals & (1 << k) ? "◆" : "◇"))
          .join("");
    el.append(marks);
    el.onclick = () => camp(n);
    list.append(el);
  }
  if (w < 5 && b.frontier >= 4 * w + 4) move(worlds[w + 1] + " ›", 4 * w + 4);
  $("area").after(list);
}
function kit(i) {
  const next = outfits.find((o) => o[2] > seals(b)),
    owned = earned(b);
  const goals = [
    b.entries.some((e) => e.clean) ? "★ Flawless" : "Clear without falling",
    seals(b) >= 5 ? "★ Collector" : "Find five seals",
    b.entries[20].best ? "★ Dawn keeper" : "Restore the idol",
  ];
  menu(
    "help",
    "Field kit",
    seals(b) + " seals · " + outfits[b.outfit][0],
    (owned.map((g) => g[1] + " · " + g[2]).join(" ") || "Finish The sleeping face to earn Explorer gloves.") +
      " " +
      (next ? next[0] + " outfit at " + next[2] + " seals. " : "") +
      goals.join(" · ") +
      " " +
      [
        "Macaw guard · Start shielded.",
        "Cloudstep · Always double jump.",
        "Golden sling · Start with five seeds.",
      ]
        .filter((_, n) => bits(b.entries[n].tasks) >= 3)
        .join(" ") +
      (b.frontier >= 3 ? " Revisit the falls and wall-kick up to a hidden chest." : ""),
    [
      [
        "Change outfit",
        () => {
          b.outfit = (b.outfit + 1) % outfits.filter((o) => o[2] <= seals(b)).length;
          persist();
          kit(i);
        },
      ],
      ["Artifacts", () => museum(i)],
      ["Camp", () => camp(i)],
    ],
  );
  $("actions").firstChild.disabled = seals(b) < 3;
}
function reveal() {
  const idol = $("idol"),
    found = Math.floor(b.frontier / 4);
  idol.removeAttribute("hidden");
  idol.setAttribute("aria-label", "Sun idol · " + found + " of 5 pieces");
  Array.from(idol.querySelectorAll("[data-piece]")).forEach((p, i) => {
    p.classList.toggle("inlaid", i < found);
  });
}
function museum(i) {
  menu(
    "help",
    "Sun idol",
    "Temple collection",
    pieces.map((p, n) => worlds[n] + " · " + (b.frontier >= (n + 1) * 4 ? p : "Sealed")).join("   /   "),
    [["Back", () => kit(i)]],
  );
  reveal();
}
function begin(mode, i = 0, restart = false) {
  bank = null;
  const day = today();
  journeyState = journey(
    b,
    mode,
    i,
    mode === "daily" ? Number(day.replaceAll("-", "")) : Math.floor(Math.random() * 1e8),
    restart,
  );
  journeyState.key = mode === "daily" ? day : mode;
  gate();
}
function gate(continuous = false) {
  const j = journeyState;
  state = enter(b, j);
  $("world")
    .querySelector("canvas")
    .setAttribute("aria-label", modeNames[j.mode] + " · " + state.trail.name);
  notice =
    j.mode === "adventure"
      ? stageName(j.i) + " · Gate " + (j.part + 1)
      : modeNames[j.mode] + " · " + state.trail.name;
  until = state.elapsed + 1.65;
  storeCamp();
  if (continuous) {
    press = action = shoot = slide = downPressed = upPressed = false;
    acc = 0;
    last = performance.now();
    hud();
    draw();
    frame = requestAnimationFrame(loop);
  } else play();
}
function resolveGate() {
  const j = journeyState,
    { i, mode, key } = j,
    previous = b.frontier,
    old = high(key),
    outfitsBefore = seals(b);
  const result = settle(b, j, state);
  if (sound) chime(state.status);
  if (result === "gate") {
    gate(true);
    return;
  }
  if (result === "next") {
    menu(
      "end",
      "Trail clear",
      worlds[j.part - 1] + " → " + worlds[j.part],
      j.points + " points · " + (j.bonus ? "+1 life! " : "") + j.lives + " ♥ · Fresh 110s",
      [
        ["Next trail", () => gate()],
        [
          "End run",
          () => {
            save("best." + key, Math.max(old, j.points));
            record(mode, "remix", j.points);
            title();
          },
        ],
      ],
    );
    return;
  }
  if (result === "clear") {
    persist();
    record(mode, "stage-" + (i + 1), j.points);
    const upgrade = gear.find(([n]) => n > previous && n <= b.frontier);
    const suit = outfits.find((o) => o[2] > outfitsBefore && o[2] <= seals(b));
    const text = [
      j.points + " pts",
      missionLine(i, b.entries[i].tasks),
      bits(j.mask) + " / " + routes(i).length + " seals",
      j.falls ? j.falls + (j.falls === 1 ? " fall" : " falls") : "★ Flawless",
      upgrade ? upgrade[1] + "! " + upgrade[2] : "",
      suit ? suit[0] + " outfit at camp" : "",
      i < 20
        ? "Next · " + stageName(i + 1)
        : seals(b) === 106
          ? "Dawn returns. Every seal is home!"
          : "The sun rises over the kingdom. Find the missing seals at camp.",
    ]
      .filter(Boolean)
      .join(" · ");
    menu(
      "end",
      i === 20 ? "Dawn restored" : i % 4 === 3 ? "Idol piece" : "Trail clear",
      pieces[region(i)] && i % 4 === 3
        ? pieces[region(i)] + " · " + Math.floor(b.frontier / 4) + " / 5"
        : levels[i][0],
      text,
      [
        i < 20 ? ["Next trail", () => begin("adventure", i + 1)] : ["Next goal", () => camp(goal(b))],
        ["Camp", () => camp(i)],
        ["Title", title],
      ],
    );
    if (i % 4 === 3 || i === 20) reveal();
    return;
  }
  save("best." + key, Math.max(old, j.points));
  record(mode, mode === "daily" ? key : "remix", j.points);
  menu(
    "end",
    state.status === "won" ? "Run complete" : mode === "rush" ? "Time up" : "Game over",
    modeNames[mode] + " · " + j.points + " points",
    (j.points > old ? "New best!" : "Best " + old) +
      " · " +
      j.part +
      " trails clear · " +
      bits(j.mask) +
      " seals",
    [
      ["Play again", () => begin(mode)],
      ["Title", title],
    ],
  );
}

function classic() {
  journeyState = null;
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
      ["Guide", help],
      ["Main menu", title],
    ],
  );
  $("kicker").textContent = "Classic · The Five Trails";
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
  actions.push(["Back", classic]);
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
      ? "Move with ◀ ▶. Hold Jump to leap and catch the vine. Release over the far bank. Shoot fires seeds. Slide moves you forward. Tap Action by the pink flower to grow a bridge. Flags save your trek. Arcade starts with 3 lives. Clear each trail in 110s. Get all 3 relics for an extra life, up to 5. Leaving ends the run."
      : "Move with A/D or ← →. Hold Space to leap and catch the vine. Release over the far bank. Use Action (E or gamepad Y) by the flower. Esc pauses. Shoot X, slide C. Gamepad A jumps, X shoots and B slides. Flags save your trek. Arcade starts with 3 lives. Clear each trail in 110s. Get all 3 relics for an extra life, up to 5. Leaving ends the run.",
    [["Back", classic]],
  );
}
function start(mode, data = {}, level = 0) {
  $("idol").setAttribute("hidden", "");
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
    journeyState
      ? state.mode === "adventure"
        ? levels[journeyState.i][1] + " Last flag saved."
        : "Leaving ends the run. " +
          (state.mode === "rush"
            ? "Collect as much treasure as possible."
            : "Find the seal for an extra life in Arcade.")
      : `Score ${score(state) + (bank?.points || 0)} · ${countRelics(state)} of 3 relics. ` +
          (bank
            ? state.lives + (state.lives === 1 ? " life" : " lives") + " left. Leaving ends this run."
            : state.mode === "arcade"
              ? "One trail only. Your Expedition is safe."
              : "Last flag saved. " + objective(book, state.level)),
    [
      ["Resume", play],
      ["Leave trail", journeyState ? title : classic],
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
  if (journeyState) return resolveGate();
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
              classic();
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
          ["Title", classic],
        ],
      );
    }
    return;
  }
  const actions = [
    ["Play again", () => start(s.mode, {}, i)],
    ["Trail map", () => map(i)],
    ["Title", classic],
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
  const { shrine } = trail;
  const vine = swing ? state.anchor : (trail.ropes?.find((v) => v > x) ?? trail.vine);
  if (wait) return "Back to the flag";
  if (!state.ammo && state.elapsed < until && notice.startsWith("Out of seeds")) return notice;
  if (trail.kingdom && !swing) {
    if (state.climbing) return "Hold ▲ / ▼ to climb · Jump to leave";
    if (ladderAt(state)) return "Hold ▲ to climb";
    if (ladderAt(state, true) && !trail.props.some((p) => p.left && p.y === y && Math.abs(p.x - x) < 3))
      return "Hold ▼ to descend";
    const rung = trail.props.find(
      (p) => p.kind === "ladder" && Math.abs(p.base - y) < 0.1 && Math.abs(p.x - x) < 6,
    );
    if (rung) {
      return x > rung.x ? "← Back to the ladder" : "Ladder ahead →";
    }
    if (trail.props.some((p) => p.left && y === p.y && Math.abs(p.x - x) < 3))
      return "← Jump back to the second ladder";
    const trap = trail.props.find(
      (p) => (p.kind === "shutter" || p.kind === "sluice") && p.x - x > 0 && p.x - x < 8,
    );
    if (trap?.kind === "sluice") return state.dive ? "Stay low until clear" : "Dive under the teeth!";
    if (trap) return piston(trap, state.t).safe ? "Gate up · Run!" : "Wait near the gate · Run on green";
    if (state.raft?.[3] === "ferry") return "Ride right · Jump at the far end";
    if (state.standing && trail.ground.some(([a, b, h, k]) => k === "crack" && y === h && x >= a && x <= b))
      return "Crumbling! Jump right →";
    if (trail.ground.some(([a, , h, k]) => k === "ferry" && a > x && a - x < 10 && y === h))
      return "Wait for the platform · Jump aboard";
  }
  if (journeyState && !swing && actionFor(state) === "bridge")
    return touch.matches ? "Tap Action to grow the bridge" : "Grow a bridge · E / gamepad Y";
  if (journeyState && state.elapsed < until && notice.startsWith("★") && !swing && !escape) return notice;
  if (journeyState && !swing) {
    if (state.ammo && target(state)?.kind === "cage")
      return touch.matches ? "Tap Shoot to free the macaw" : "X · Free the macaw";
    if (
      state.elapsed < 1.6 &&
      journeyState.part === 0 &&
      level === 0 &&
      journeyState.mode === "adventure" &&
      journeyState.i === 0
    )
      return touch.matches ? "Run right · Hold Jump before the gap" : "Run right · Hold Space before the gap";
    if (journeyState.mode === "adventure" && x < 6 && journeyState.part === 0)
      return levels[journeyState.i][1];

    const a = actionFor(state);
    if (slideTarget(state)) {
      const spikes = trail.props.some((p) => p.kind === "bar" && Math.abs(x - p.x) <= 6);
      if (spikes) return touch.matches ? "Deadly spikes! Tap Slide" : "Deadly spikes! Slide · C / ↓";
      return touch.matches ? "Tap Slide under the bird" : "Slide under the bird · C / ↓";
    }
    if (state.cart) return "Jump the red barriers!";
    if (a === "lever") return "Action · Raise the gate";
    if (state.swim) return touch.matches ? "Dive · Jump to surface" : "C to dive · Jump to surface";
    if (escape) return trail.chase + "! Run right →";
    if (
      y < 1.2 &&
      trail.walkers.some((p) => {
        const enemy = state.enemies.get(p.x);
        return enemy?.mode === "windup" && !state.out.has(p.x) && (enemy.x - x) * state.face < 0;
      })
    )
      return "Boar behind you! Jump!";
    const p = state.ammo && !state.shot && target(state);
    if (p) {
      const key = touch.matches ? "Shoot" : "X";
      if (p.kind === "cage") return key + " · Free the macaw";
      if (p.mark) return key + " · Stop the crowned thief!";
      if (p.kind === "beetle")
        return touch.matches ? "Bounce on the beetle or throw a seed" : "Bounce or throw · " + key;
      if (p.kind === "boar" && y < 1.3)
        return touch.matches ? "Boar! Jump or throw" : "Boar! Jump or throw · " + key;
    }
    if (trail.mission === 1 && !state.task) {
      const dist = trail.props.find((p) => p.kind === "ring").x - x;
      if (dist < 13 && dist > 0) return "Leap high · Tap Jump again for the ring";
    }
    if (state.elapsed < until) return notice;
    const pos = x % width,
      k = trail.pattern[Math.floor(x / width)];
    if (pos < 10) {
      const tip = {
        A: "Take the high path or slide below",
        B: "Jump up the waterfall ledges",
        C: "Slide · Jump · Slide",
        D: "Jump the snakes · Grow the bridge",
        E: "Dive beneath the sluice",
        F: "Run onto both lilies · Jump from the ledge",
        G: "Jump across the reeds",
        H: "Run on green · Bounce from the edge",
        I: "Keep jumping up the amber stairs",
        J: trail.chapter >= 3 ? "Jump · Slide · Jump" : "Slide · Jump · Slide",
        K: "Jump the rocks and the gap",
        L: "Bounce onto amber · Keep moving",
        M: "Climb to the white wind · Hold Jump",
        N: "Glide to the island · Jump to the vine",
        O: "Duck the birds · Jump the fence",
        P: "Glide to amber · Jump again",
        Q: "Swing to amber · Jump off quickly",
        R: trail.chapter >= 3 ? "Run on green · Slide under the beam" : "Run on green · Jump the fence",
        S: "Climb quickly · Run onto the spring",
        T: "Run on green · Glide to amber",
        U: "Jump twice · Catch the last vine",
        d: "Release, then hold Jump again",
        q: "Hold Jump to grapple · Chain both rings",
        w: "Jump twice at the striped wall",
        f: "Try the upper path for gold",
        o: "Rolling stone! Leap over it",
        c: "Jump across their backs",
        u: "Swim right · Dive for treasure",
        r: "Ride the cart · Jump the barriers",
        k: "Amber steps crumble",
        g: "Hold Jump from the edge",
        i: "Glide from both edges",
        l: "Run onto the blue lily",
        m: "Slide, then dodge the thief",
        t: "Slide, then jump the boar",
      };
      if (tip[k]) return tip[k];
    }
  }
  if (bank && state.elapsed < 1.4)
    return trail.name + (level < trails.length - 1 && state.lives < 5 ? " · 3 relics earn a life" : "");
  if (swing && catchHeld) return "Hold Jump again to control the vine";
  if (swing) return vineTip(state.swingTime, vine).x > vine + 2 ? "Release now!" : "Hold for the far bank";
  if (journeyState && x > trail.finish - 9) return "Through the arch →";
  if (x > vine - 9 && x < vine) return "Hold jump near the edge to catch the vine";
  if (actionFor(state) === "bridge")
    return touch.matches ? "Tap Action to grow a bridge" : "Grow a bridge · E / gamepad Y";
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
  if (!journeyState && !level && x > 45 && x < 50) return "A hidden trail lies below";
  if (!journeyState && y < -2) return "Follow the crystals →";
  if (!journeyState && !level && x > 69 && x < 76 && y < 0) return "Jump up the steps →";
  if (x > shrine - 6) return "Beyond the arch, keep moving!";
  return "";
}
function hud() {
  const set = (id, v) => {
    if ($(id).textContent !== v) $(id).textContent = v;
  };
  set("score", String((journeyState?.points || bank?.points || 0) + score(state)).padStart(5, "0"));
  set(
    "stage",
    journeyState
      ? state.mode === "adventure"
        ? region(journeyState.i) +
          1 +
          "–" +
          ((journeyState.i % 4) + 1) +
          " · " +
          (journeyState.part + 1) +
          "/" +
          routes(journeyState.i).length
        : modeNames[state.mode] + (state.mode === "arcade" ? " " + (journeyState.part + 1) + "/5" : "")
      : bank
        ? "Arcade " + (state.level + 1) + "/5"
        : state.mode === "arcade"
          ? "Practice"
          : "Trail " + (state.level + 1) + "/5",
  );
  set("relics", journeyState ? (countRelics(state) ? "◆" : "◇") : "◆ " + countRelics(state) + "/3");
  set(
    "clock",
    state.limit
      ? (state.mode === "rush" ? "" : "♥ " + state.lives + " · ") +
          Math.ceil(state.limit - state.elapsed) +
          "s"
      : state.mode === "arcade"
        ? "♥ " + state.lives + "  ·  " + Math.ceil(110 - state.elapsed) + "s"
        : "",
  );
  set("pack", "● " + state.ammo + (state.guard ? "  ⛨" : "") + (state.feather ? "  ↑↑" : ""));
  set(
    "task",
    journeyState && state.trail.mission >= 0
      ? (state.task ? "★ " : "") +
          ["Rescues", "Rings", "Thieves"][journeyState.i] +
          " " +
          bits(journeyState.tasks | (state.task ? 1 << journeyState.part : 0)) +
          "/5"
      : "",
  );
  set("hint", hint());
  set(
    "jump",
    state.swing && !catchHeld && state.x > state.anchor + 2 ? "Let go" : state.swing ? "Hold" : "Jump",
  );
  set("slide", state.swim ? "Dive" : "Slide");
  set("action", actionFor(state) === "lever" ? "Lever" : "Action");
  const actionName = $("action").textContent;
  if ($("action").getAttribute("aria-label") !== actionName)
    $("action").setAttribute("aria-label", actionName);
  $("down").hidden = $("up").hidden = !state.trail.props?.some((p) => p.kind === "ladder");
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
  if (sound) soundtrack(state.escape, state.trail.world ?? state.level);
  const dir = Number(held("right")) - Number(held("left")),
    jump = held("jump") || catchHeld;
  while (acc >= STEP) {
    tick(state, {
      dir,
      jump,
      press,
      action,
      shoot,
      slide,
      up: upPressed || held("up"),
      down: downPressed || held("down"),
    });
    press = action = shoot = slide = downPressed = upPressed = false;
    acc -= STEP;
  }
  for (const e of state.events) {
    if (sound) chime(e);
    if (["rescue", "thief", "ring", "feather", "guard", "saved", "loaded"].includes(e)) {
      const msg = {
        rescue: "Macaw freed · Shield up!",
        thief: "Thief stopped · Shield up!",
        ring: "Sky ring · Shield up!",
        feather: "Feather · Jump twice until the arch",
        guard: "Shield · Blocks one hit",
        saved: "Shield broke!",
        loaded: "Seed ready",
      };
      if (e !== "loaded") {
        notice = "★ " + msg[e];
        until = state.elapsed + 1.2;
        storeCamp();
      }
    }
    if (e === "cache") {
      notice = "Hidden chest · +500";
      until = state.elapsed + 1.6;
      storeCamp();
    }
    if (e === "theft") {
      notice = "The monkey took a coin!";
      until = state.elapsed + 1;
    }
    if (e === "fall") {
      until = 0;
      storeCamp();
    }
    if (e === "camp" && state.elapsed < until && notice.startsWith("★")) {
      storeCamp();
      continue;
    }
    if (e === "camp" || ["Sun", "Tide", "Sky", "Seal"].includes(e)) {
      storeCamp();
      notice = e === "camp" ? "Checkpoint" : e === "Seal" ? "Seal recovered!" : e + " relic found!";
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
    ["up", down(12) || gamepad?.axes[1] < -0.55],
    ["jump", down(0)],
    ["shoot", down(2)],
    ["slide", down(1)],
    ["down", down(13) || gamepad?.axes[1] > 0.55],
    ["action", down(3)],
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
  if (key === "up") upPressed = true;
  if (key === "down") downPressed = true;
  if (key === "shoot") {
    shoot = true;
    if (!state.ammo) {
      notice = "Out of seeds · Collect three gold";
      until = state.elapsed + 1.4;
    }
  }
  if (key === "slide") slide = true;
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
    if (!active.has(e.pointerId) || !["left", "right", "up", "down"].includes(b.dataset.key)) return;
    const key = document.elementFromPoint(e.clientX, e.clientY)?.dataset.key;
    setKey(
      e.pointerId,
      key === "left" || key === "right" || key === "up" || key === "down" ? key : "neutral",
    );
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    b.addEventListener(type, (e) => release(e.pointerId));
}
// Keyboard or assistive activation emits a click without a pointer press.
for (const b of pad)
  b.onclick = (e) => {
    if (!e.detail && screen === "play") {
      setKey("assist", b.dataset.key);
      release("assist");
    }
  };
const keys = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "jump",
  ArrowUp: "up",
  KeyW: "up",
  KeyE: "action",
  KeyX: "shoot",
  KeyC: "slide",
  KeyS: "down",
  ArrowDown: "down",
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
    const key = keys[e.code];
    if (!e.repeat) {
      setKey(e.code, key);
      if (e.code === "ArrowDown" && state.standing && !ladderAt(state, true)) slide = true;
    }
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
