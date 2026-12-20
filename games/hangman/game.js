import { drawBag, themes, normalize, letter, misses, finished, puzzle } from "./rules.mjs";
import { isRoomOrigin } from "../../arcade/rooms/environment.mjs?v=multiplayer-1";
import { roomRecord } from "../../arcade/profile.mjs";

const $ = (id) => document.getElementById(id);
const action = isRoomOrigin(location.origin) && /^\?room=(host|join)$/.exec(location.search)?.[1];
const next = drawBag(),
  statsKey = "jasondaemon.hangman.stats.v1";
let answer,
  current,
  match,
  local = false,
  unlocked = false;
function readStats() {
  try {
    const s = JSON.parse(localStorage.getItem(statsKey));
    if ([s.wins, s.losses].every((n) => Number.isSafeInteger(n) && n >= 0 && n < 1e9)) return s;
  } catch {}
  return { wins: 0, losses: 0 };
}
function save() {
  const s = readStats(),
    result = misses(current) === 6 ? "losses" : "wins";
  s[result]++;
  try {
    localStorage.setItem(statsKey, JSON.stringify(s));
    GameScores.record({ game: "hangman", mode: local ? "local" : "cpu", value: s.wins, meta: { result } });
  } catch {}
}
for (const name of themes) $("theme").add(new Option(name, name));
for (const k of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
  const key = document.createElement("button");
  key.textContent = k;
  key.onclick = () => guess(k);
  $("letters").append(key);
}
for (let i = 0; i < 6; i++) $("marks").append(document.createElement("i"));

function spell(mask) {
  const groups = mask.split(" ").map((token) => {
    const group = document.createElement("div");
    for (const char of token) {
      const cell = document.createElement("span");
      cell.textContent = char === "_" ? "\u00a0" : char;
      if (char === "'" || char === "-") cell.className = "free";
      group.append(cell);
    }
    return group;
  });
  $("word").replaceChildren(...groups);
  $("word").classList.toggle("long", mask.length > 18 || groups.some((g) => g.children.length > 10));
  $("word").setAttribute(
    "aria-label",
    mask
      .split("")
      .map((c) => (c === "_" ? "blank" : c === " " ? "next word" : c))
      .join(" "),
  );
}
function render({ board, setter = false, waiting = "", pending = "", opponent = "", round, ended = false }) {
  current = board;
  const [mask, used, theme] = board || ["", "", ""];
  const wrong = board ? misses(board) : 0,
    done = board && finished(board);
  unlocked = !!board && !setter && !waiting && !pending && !done && !ended;
  const last = used.at(-1);
  $("identity").textContent =
    action && round
      ? "Round " + round + " · " + (setter ? "Setting for " : "Guessing against ") + opponent
      : "";
  $("category").textContent = theme === "Custom" ? "Mystery phrase" : theme;
  spell(mask);
  [...$("figure").children].forEach((part, i) => (part.style.display = i < wrong ? "" : "none"));
  [...$("marks").children].forEach((part, i) => part.classList.toggle("spent", i < wrong));
  for (const key of $("letters").children) {
    const k = key.textContent,
      played = used.includes(k);
    key.disabled = !unlocked || played;
    key.className = played ? (mask.includes(k) ? "hit" : "miss") : "";
    key.setAttribute("aria-label", played ? k + (mask.includes(k) ? ", correct" : ", missed") : k);
  }
  $("misses").textContent = wrong + " of 6";
  $("result").textContent = done
    ? wrong === 6
      ? "Out of guesses"
      : "Solved!"
    : action
      ? setter
        ? "Your puzzle"
        : "Your guesses"
      : "In play";
  $("again").hidden = !!action || !done;
  $("message").textContent =
    waiting ||
    (pending
      ? "Checking " + pending + "…"
      : done
        ? wrong === 6
          ? "The answer was “" + mask + "”."
          : "You found the whole phrase!"
        : !board
          ? setter
            ? "Choose a secret phrase."
            : "Waiting for " + opponent + " to set a phrase…"
          : last
            ? mask.includes(last)
              ? last + " is in the phrase."
              : "No " + last + " · " + (6 - wrong) + " " + (wrong === 5 ? "miss" : "misses") + " left."
            : setter
              ? "Waiting for " + opponent + " to guess."
              : "Choose a letter.");
  if (action) {
    const s = roomRecord("hangman");
    $("stats").textContent = "Online · " + s.win + " wins · " + s.loss + " losses";
    $("send").disabled = !!waiting;
    $("directions").textContent = waiting || "Only you can see this phrase until the round ends.";
    if (setter && !board && !ended && !$("setup").open) setup();
    else if ((board || ended) && $("setup").open) closeSetup();
  } else {
    const s = readStats();
    $("stats").textContent = "Local · " + s.wins + " solved · " + s.losses + " missed";
  }
}
function start(phrase, theme) {
  answer = phrase;
  render({ board: puzzle(answer, theme) });
}
function guess(k) {
  if (!unlocked || !letter(k) || current[1].includes(k)) return;
  if (action) return match.guess(k);
  current = puzzle(answer, current[2], current[1] + k);
  if (finished(current)) save();
  render({ board: current });
}
function setup() {
  $("phrase").value = "";
  $("theme").value = "Custom";
  $("validation").textContent = "Use letters A–Z, spaces, apostrophes or hyphens. Up to 48 characters.";
  $("setup").showModal();
}
function closeSetup() {
  $("phrase").value = "";
  $("setup").close();
}
$("suggest").onclick = () => {
  const [phrase, theme] = next();
  $("phrase").value = phrase;
  $("theme").value = theme;
};
// The installed launcher deliberately sandboxes HTML form submissions.
$("phrase").onkeydown = (event) => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    $("send").click();
  }
};
$("send").onclick = () => {
  const phrase = normalize($("phrase").value),
    theme = $("theme").value;
  if (!phrase) {
    $("validation").textContent = "Use A–Z words with spaces, single apostrophes or hyphens between letters.";
    $("phrase").focus();
    return;
  }
  if (action) {
    match.set(phrase, theme);
    return;
  }
  closeSetup();
  local = true;
  start(phrase, theme);
};
$("cancel").onclick = () => {
  if (action) return match.exit();
  closeSetup();
  $("mode").value = local ? "local" : "cpu";
};
$("setup").oncancel = (e) => {
  e.preventDefault();
  $("cancel").click();
};
$("new").onclick = () => {
  if (action) return match?.exit();
  if ($("mode").value === "local") setup();
  else {
    local = false;
    start(...next());
  }
};
$("mode").onchange = $("again").onclick = () => $("new").click();
document.addEventListener("keydown", (e) => {
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    e.repeat ||
    e.isComposing ||
    e.target.matches("input,select,textarea,[contenteditable]") ||
    document.querySelector("dialog[open],:popover-open")
  )
    return;
  if (/^[a-zA-Z]$/.test(e.key)) guess(e.key.toUpperCase());
});
if (action) {
  $("mode").hidden = true;
  $("new").textContent = "Leave";
  $("cancel").textContent = "Leave room";
  $("send").textContent = "Send puzzle";
  render({ board: null, waiting: "Connecting…" });
  const { openMatch } = await import("./room.mjs?v=room-batch-2");
  match = openMatch(action, render);
} else start(...next());
