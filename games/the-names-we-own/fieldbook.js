"use strict";

const book = document.querySelector("#book"),
  pages = document.querySelector("#pages");
const fieldKey = "daemoncade:names:preferences",
  endKey = "daemoncade:names:endings";
const latest = document.querySelector("#latest");
let prefs = { mode: "guided", size: "normal", font: "terminal", music: 0, ambient: 0, motion: true };
try {
  const old = JSON.parse(localStorage.getItem(fieldKey) || "{}");
  for (const key of Object.keys(prefs)) if (typeof old[key] === typeof prefs[key]) prefs[key] = old[key];
} catch {}
function prefSync() {
  clearHintMarks();
  document.body.dataset.mode = prefs.mode;
  document.body.dataset.font = prefs.font;
  document.body.dataset.size = prefs.size;
  motionPaused = !prefs.motion;
  syncSceneMotion();
  try {
    localStorage.setItem(fieldKey, JSON.stringify(prefs));
  } catch {}
}
function normalizeCourier(raw) {
  const line = raw
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.?!]$/, "");
  if (
    raw.trim() === "?" ||
    [
      "hints",
      "clue",
      "stuck",
      "i am stuck",
      "i'm stuck",
      "what next",
      "what do i do",
      "what do i do next",
    ].includes(line)
  )
    return "hint";
  if (/^(save|load|delete|undo|restart|new game)\b/.test(line)) return raw;
  if (campaignChoices.some((c) => c.room === player.loc && c.command === line)) return line;
  const clean = line
    .replace(/^x /, "examine ")
    .replace(/^go (north|east|south|west)$/, "$1")
    .replace(/^(look at|inspect) /, "examine ")
    .replace(/^(examine|read|take|talk to) the /, "$1 ");
  const alt = storyAliases.get(player.loc + "/" + clean);
  if (alt) return alt;
  const key = clean
    .replace(/^read (ledger|tags|milepost|charter|invitation|note|drawer|basket|pass)$/, "examine $1")
    .replace(/^speak (?:with|to) /, "talk to ")
    .replace(/^ask fen about the tally$/, "ask fen about tally")
    .replace(/^ask (?:orra|keeper) about (?:the )?(plank|bell)$/, "ask orra about $1");
  const common = {
    bag: "mailbag",
    "open mailbag": "mailbag",
    letters: "mailbag",
    "review mail": "mailbag",
    "journal map": "map",
    "read invitation": "examine invitation",
    "go inside": "deliver the letters",
    "enter hall": "deliver the letters",
    "deliver letters": "deliver the letters",
    "light two lights": "light the beacon",
    "examine brass pass": "examine pass",
  };
  return Object.hasOwn(common, key) ? common[key] : key;
}
function noteVisit() {
  const seen = new Set(player.routeLog.split(",").filter(Boolean));
  seen.add(player.loc);
  player.routeLog = [...seen].join(",");
}
function visitedPlaces() {
  return new Set([...player.routeLog.split(","), player.loc].filter((x) => Object.hasOwn(chapterTitles, x)));
}
function knownEndings() {
  try {
    const keys = JSON.parse(localStorage.getItem(endKey) || "[]");
    return Array.isArray(keys) ? keys.filter((k) => typeof k === "string" && Object.hasOwn(endings, k)) : [];
  } catch {
    return [];
  }
}
function rememberEnding() {
  const found = new Set(knownEndings());
  found.add(player.hearingDecision);
  try {
    localStorage.setItem(endKey, JSON.stringify([...found]));
  } catch {}
}
function updateLatest() {
  latest.hidden = output.scrollHeight - output.clientHeight - output.scrollTop < 18;
}
function revealText(before) {
  // QuestJS rebuilds the contents of #output on each message.
  const first = output.children[before] || output.firstElementChild;
  if (!first || book.open) return;
  // Anchor on the first unread line even when a passage is taller than the pane.
  output.scrollTop += first.getBoundingClientRect().top - output.getBoundingClientRect().top - 8;
  updateLatest();
  // On a phone the matching action can be below the art and the transcript.
  // Keep the hint and its controls together when revealing the exact step.
  const target = commandBar.querySelector(".hinted");
  if (target && target.getBoundingClientRect().bottom > innerHeight) {
    document.querySelector(".reading").scrollIntoView({ block: "start" });
    return;
  }
  const box = output.getBoundingClientRect();
  if (box.top < 0 || box.top > innerHeight * 0.62) output.scrollIntoView({ block: "start" });
}
function el(tag, line, parent = pages) {
  const n = document.createElement(tag);
  n.textContent = line;
  parent.append(n);
  return n;
}
function bookButton(label, fn, parent = pages) {
  const b = el("button", label, parent);
  b.type = "button";
  b.onclick = fn;
  return b;
}
function closeBook() {
  book.close();
}
function listNotes(lines) {
  for (const line of lines) el("p", line);
}
function openBook(page) {
  pages.replaceChildren();
  document.querySelector("#book-title").textContent = page;
  if (!book.open) book.showModal();
  if (page === "Journal") {
    el("h3", chapterTitles[player.loc].join(" · "));
    el("p", recapLead());
    bookButton("Show next step", () => {
      closeBook();
      const before = output.childElementCount;
      showHint(true);
      revealText(before);
    });
    el("h3", "Decisions");
    listNotes([
      player.resolution === "paid"
        ? "Six fares repaid with the bell."
        : player.resolution
          ? "Bellwick holds the tolls."
          : "The bridge account remains open.",
      ...expeditionNotes(),
    ]);
    bookButton("Journey & endings", () => openBook("Journey"));
  } else if (page === "Evidence") {
    const notes = caseFile();
    listNotes(notes.length ? notes : ["The ledger lies open on the tollhouse desk."]);
    if (player.loc === "hall" && !player.hearingDecision && player.counterseal) {
      const needs = specialVerdicts();
      el("h3", "A copy in every kitchen");
      el(
        "p",
        needs.length ? "Still needed · " + needs.join(", ") : "You have the witnesses and the returns.",
      );
    }
  } else if (page === "Map") {
    const seen = visitedPlaces();
    el("p", "◆ Here   • Visited   · Unexplored");
    for (const [chapter, rooms] of chapters) {
      const row = rooms.split(" ");
      if (!row.some((id) => seen.has(id))) continue;
      el("h3", chapter);
      el(
        "p",
        row
          .map((id) => (id === player.loc ? "◆ " + w[id].alias : seen.has(id) ? "• " + w[id].alias : "· ?"))
          .join("   "),
      );
    }
    el("h3", "Paths from here");
    for (const way of ["north", "east", "south", "west"]) {
      const exit = w[player.loc][way];
      if (!exit?.name) continue;
      const locked = exit.isLocked();
      bookButton(way + " · " + w[exit.name].alias + (locked ? " · closed" : ""), () => {
        closeBook();
        submit(way);
      }).disabled = locked || runFailed;
    }
  } else if (page === "Mailbag") {
    el("h3", "Tools");
    el("p", [w.brass_pass.loc === player.name ? "Brass pass" : "No pass", ...bagItems()].join(" · "));
    for (const [name, done, line] of mailRows()) {
      el("h3", (done ? "✓ " : "◇ ") + name);
      el("p", done ? "Delivered" : line);
    }
  } else if (page === "Journey") {
    const known = new Set(knownEndings());
    if (player.completed) {
      known.add(player.hearingDecision);
      el("h3", endingTitle());
      el("p", roadHome());
    }
    const tally = (rows) => rows.filter((x) => x[1]).length + "/" + rows.length;
    listNotes([
      "Letters delivered · " + tally(mailRows()),
      "Places visited · " + visitedPlaces().size + "/" + Object.keys(chapterTitles).length,
      "Secrets · " + secrets().filter(([yes]) => yes).length + "/" + secrets().length,
      "Names restored · " +
        [
          player.resolution && "Bellwick",
          player.address && "Rill",
          (player.child === "kit" || ["nameless", "last"].includes(player.hearingDecision)) && "Kit",
          player.firstName && "Ada",
        ]
          .filter(Boolean)
          .join(", "),
      "Witnesses · " +
        (player.trustBroken
          ? "Iven withdrew"
          : player.oath === "exposed"
            ? "The keeper’s trust was lost"
            : player.oath
              ? "Private names protected"
              : "Undecided"),
    ]);
    el("h3", "Discoveries");
    listNotes(
      secrets()
        .filter(([yes]) => yes)
        .map(([, name]) => name),
    );
    el("h3", "Endings found · " + known.size + "/6");
    for (const [key, title] of Object.entries(endings))
      el("p", known.has(key) ? "✓ " + title : "◇ Undiscovered");
    bookButton("Saves & new journey", () => openBook("Saves"));
  } else if (page === "Options" || page === "Welcome") {
    if (page === "Welcome") {
      el("h3", "Bellwick · the night mail");
      el(
        "p",
        "You are a courier with three letters and a road that has forgotten where it goes. Choose how you’d like to play. You can switch in Options at any time.",
      );
      bookButton("Guided adventure", () => selectMode("guided"));
      el(
        "p",
        "New to text adventures? Pick a button to act. Use Hint once for a clue and twice to highlight your next move. You can ask as often as you like.",
      );
      bookButton("Classic adventure", () => selectMode("classic"));
      el("p", "Type commands like LOOK or SOUTH. Type HINT twice to see exactly what to enter next.");
    } else {
      for (const [k, label, choices] of [
        ["mode", "Adventure", { guided: "Guided", classic: "Classic" }],
        ["size", "Text size", { normal: "Normal", large: "Large", larger: "Extra large" }],
        ["font", "Story type", { terminal: "Terminal", book: "Book" }],
      ]) {
        const l = el("label", label),
          sel = el("select", "", l);
        for (const [v, name] of Object.entries(choices)) sel.add(new Option(name, v));
        sel.value = prefs[k];
        sel.onchange = () => {
          prefs[k] = sel.value;
          prefSync();
          updateCommands();
          updateLatest();
        };
      }
      for (const [k, name] of [
        ["music", "Music"],
        ["ambient", "River & rain"],
      ]) {
        const l = el("label", name),
          range = el("input", "", l);
        range.type = "range";
        range.min = 0;
        range.max = 100;
        range.value = prefs[k];
        range.oninput = () => {
          prefs[k] = Number(range.value);
          prefSync();
          wakeAudio();
        };
      }
      el(
        "p",
        "Set either slider to zero to mute. Music starts after a tap or keypress. The scene controls below the artwork also pause motion.",
      );
      bookButton("How to play", () => {
        closeBook();
        submit("help");
      });
    }
  } else if (page === "Saves") savePage();
  book.scrollTop = 0;
}
function selectMode(mode) {
  prefs.mode = mode;
  prefSync();
  updateCommands();
  closeBook();
}
function savePage() {
  el("p", "Progress saves automatically in this browser. Keep a separate copy before a decision.");
  const field = el("label", "Save name"),
    name = el("input", "", field);
  name.maxLength = 28;
  name.placeholder = "Before the hearing";
  const status = el("p", "");
  status.role = "status";
  bookButton("Save a copy", () => {
    const key = name.value.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9 -]{0,27}$/.test(key)) {
      status.textContent = "Use letters, digits, spaces and hyphens.";
      return;
    }
    try {
      if (localStorage.getItem(saveLoad.getName(key)) && !confirm("Replace this save?")) return;
      saveLoad.saveGame(key, true);
      openBook("Saves");
    } catch {
      status.textContent = "This browser couldn’t store the save.";
    }
  }).disabled = runFailed;
  el("h3", "Load a copy");
  try {
    const prefix = saveLoad.getName("");
    for (const k of Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix))
      .sort()) {
      const slot = k.slice(prefix.length);
      if (!/^[\p{L}\p{N} _-]{1,100}$/u.test(slot)) continue;
      bookButton(slot, () => {
        if (!confirm("Resume this save and replace current progress?")) return;
        try {
          runFailed = false;
          saveLoad.loadGameFromLS(slot);
          closeBook();
          revealText(null);
        } catch {
          status.textContent = "This save could not be opened.";
        }
      });
    }
  } catch {
    el("p", "Local storage is unavailable.");
  }
  el("h3", "New journey");
  bookButton("Restart from Bellwick", () => {
    if (!confirm("Replace your current journey? Named saves and discoveries will stay.")) return;
    closeBook();
    runFailed = false;
    parser.override = null;
    submit("restart");
    submit("yes");
    output.scrollTop = 0;
    openBook("Welcome");
  });
}
let audio,
  river,
  theme,
  melodyTimer,
  beat = 0;
const melody = [
  0, 7, 12, 14, 15, 14, 10, 7, 3, 10, 15, 17, 15, 10, 7, 5, 0, 7, 12, 19, 17, 15, 14, 10, 5, 12, 14, 15, 12,
  10, 7, 2,
];
function pluck(offset, duration) {
  if (!audio || audio.state !== "running" || !prefs.music) return;
  const t = audio.currentTime,
    osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.value = 146.832 * 2 ** (offset / 12);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.14, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(theme);
  osc.start(t);
  osc.stop(t + duration);
}
function travelChime() {
  pluck(24, 2.1);
}
function wakeAudio() {
  if (!window.AudioContext || document.hidden) return;
  if (!audio && (prefs.ambient || prefs.music)) {
    try {
      audio = new AudioContext();
      river = audio.createGain();
      theme = audio.createGain();
      river.gain.value = theme.gain.value = 0;
      river.connect(audio.destination);
      theme.connect(audio.destination);
      const buf = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate),
        samples = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < samples.length; i++) samples[i] = prev = prev * 0.96 + (Math.random() - 0.5) * 0.12;
      const noise = audio.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      noise.connect(river);
      noise.start();
    } catch {
      return;
    }
  }
  if (!audio) return;
  if (!prefs.ambient && !prefs.music) {
    audio.suspend();
    clearInterval(melodyTimer);
    melodyTimer = null;
    return;
  }
  audio.resume().catch(() => {});
  river.gain.setTargetAtTime(Math.min(1, Math.max(0, prefs.ambient / 100)) * 0.5, audio.currentTime, 0.08);
  theme.gain.setTargetAtTime(Math.min(1, Math.max(0, prefs.music / 100)), audio.currentTime, 0.08);
  if (!melodyTimer && prefs.music)
    melodyTimer = setInterval(() => {
      if (document.hidden || audio.state !== "running") return;
      const i = beat++ % melody.length;
      if (i % 8 === 0) pluck(melody[i] - 12, 4);
      if (i % 8 !== 7) pluck(melody[i], 2.6);
    }, 680);
  if (!prefs.music) {
    clearInterval(melodyTimer);
    melodyTimer = null;
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) audio?.suspend();
  else if (audio) wakeAudio();
});
const groups = new Map();
function initFieldbook() {
  for (const b of document.querySelectorAll("[data-page]")) b.onclick = () => openBook(b.dataset.page);
  document.querySelector("#shut").onclick = closeBook;
  for (const label of ["Decide", "Mail", "Explore", "Talk", "Travel", "Tools"]) {
    const group = el("section", "", commandBar);
    group.setAttribute("aria-label", label);
    el("strong", label, group);
    groups.set(label, group);
  }
  for (const b of commandButtons) {
    const cmd = b.dataset.command,
      choice = campaignChoices.find((c) => c.command === cmd);
    if (cmd === "hint") {
      document.querySelector(".reading").append(b);
      continue;
    }
    const group =
      choice?.group ||
      (/^(north|east|south|west)$/.test(cmd)
        ? "Travel"
        : /^(look|inventory|help)$/.test(cmd)
          ? "Tools"
          : cmd.startsWith("talk")
            ? "Talk"
            : cmd.startsWith("examine") || cmd === "review evidence"
              ? "Explore"
              : "Decide");
    groups.get(group).append(b);
    b.title = cmd;
  }
  output.addEventListener("scroll", updateLatest);
  latest.onclick = () => {
    output.scrollTop = output.scrollHeight;
    updateLatest();
  };
  new ResizeObserver(updateLatest).observe(output);
  motionButton.addEventListener("click", () => {
    prefs.motion = !motionPaused;
    prefSync();
  });
  prefSync();
  if (!player.routeLog && !player.sawLedger && !player.resolution && player.loc === "tollhouse")
    openBook("Welcome");
  document.addEventListener("pointerdown", wakeAudio, { passive: true });
  document.addEventListener("keydown", wakeAudio, { passive: true });
}
function refreshFieldbook() {
  if (!groups.size) return;
  document.querySelector("#place").textContent = w[player.loc].alias;
  document.querySelector("#results").hidden = !player.completed;
  for (const [title, group] of groups) {
    group.hidden =
      (prefs.mode === "classic" && title !== "Tools") || !group.querySelector("button:not([hidden])");
  }
}
