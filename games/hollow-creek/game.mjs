import { Creek, cast, crew, modes, extras } from "./moderator.mjs?v=1";
import { nickname, readName, recordRound } from "../../arcade/profile.mjs";
import { label } from "../../arcade/rooms/party.mjs";
import { isRoomOrigin } from "../../arcade/rooms/environment.mjs?v=multiplayer-1";
const $ = (id) => document.getElementById(id);
const make = (tag, text = "", cls = "") => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = cls;
  return e;
};
const scene = $("scene");
function add(tag, text, cls) {
  const n = make(tag, text, cls);
  scene.append(n);
  return n;
}
function btn(title, fn, cls = "", id = "") {
  const b = make("button", title, cls);
  b.onclick = fn;
  if (id) b.id = id;
  return b;
}
function action(title, fn, id) {
  scene.append(btn(title, fn, "primary", id));
}
function title(t, sub) {
  add("h2", t);
  if (sub) add("p", sub);
}
const jobs = {
  Neighbor: "Blend in. Choose a neighbor to light a candle for. It has no effect. Find the Mafia by day.",
  Mafia: "Agree on a person to take out of town. The most popular Mafia choice wins. Ties are random.",
  Doctor: "Protect one person tonight. You may choose yourself.",
  Detective: "Investigate one person. Check your notes at dawn. A Godfather looks clear.",
  Mayor: "Reveal yourself during a meeting to make your vote count twice. At night, light a harmless candle.",
  Bodyguard: "Guard another person. If attacked, you go in their place unless the Doctor saves them.",
  Godfather: "Lead the Mafia. Choose a target with your team. You look clear to the Detective.",
  Trickster: "Get voted out to win alone. If taken at night you lose. Choose a harmless candle at night.",
  Informant:
    "Check for activity. A Mafia attack, protection or investigation counts as activity. You learn no allegiance.",
  Medium: "Hear a random ghost prediction in your notes. It may be wrong. Choose a harmless candle at night.",
};
const hints = {
  Classic: "Mafia, Doctor, Detective and neighbors. A good first game.",
  Family: "A gentle mystery. Everyone gets a safe first night and departing roles are public.",
  "Quick Play": "No Doctor. Shorter debate and a first-night attack.",
  "After Dark": "Extra roles join as the town grows. Start with a Mayor.",
  Custom: "Choose special roles and house rules.",
};
for (const [r, t] of Object.entries(jobs)) $("guide").append(make("h3", r), make("p", t));
let local,
  net,
  me = 0,
  v,
  names = new Map(),
  key = "",
  picked = -1,
  open = false,
  last = 0,
  ends = 0,
  held = null,
  blocked = false;
const who = (i) => label(names, i);
const host = () => local || me === 0;
const living = () => v.alive.includes(me);
const active = () => ["deal", "night", "vote", "runoff"].includes(v.phase);
const mode = isRoomOrigin(location.origin) && /^\?room=(host|join)$/.exec(location.search)?.[1];
$("online").hidden = !isRoomOrigin(location.origin);
function guide() {
  hide();
  $("help").showModal();
  $("help").scrollTop = 0;
}
$("rules").onclick = $("lobbyHelp").onclick = guide;
let sound = false,
  audio;
function speak(t) {
  if (!sound || document.hidden) return;
  const voice = window.speechSynthesis?.getVoices().find((v) => v.localService && v.lang.startsWith("en"));
  if (voice) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.voice = voice;
    u.rate = 0.92;
    speechSynthesis.speak(u);
  }
  if (audio)
    for (const [j, f] of [293.66, 440, 587.33].entries()) {
      const o = audio.createOscillator(),
        g = audio.createGain(),
        at = audio.currentTime + j * 0.16;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.055, at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 1.2);
      o.connect(g).connect(audio.destination);
      o.start(at);
      o.stop(at + 1.3);
    }
}
$("sound").onclick = () => {
  sound = !sound;
  $("sound").textContent = sound ? "Mute" : "Audio off";
  if (sound) {
    if (window.AudioContext) {
      audio ??= new AudioContext();
      audio.resume();
    }
    speak("Welcome to Hollow Creek.");
  } else {
    window.speechSynthesis?.cancel();
    audio?.suspend();
  }
};
// Original portrait medallions, built only from a fixed role palette.
function portrait(r) {
  const ns = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 140 140");
  svg.setAttribute("aria-hidden", "true");
  const shape = (tag, attrs) => {
    const e = document.createElementNS(ns, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    svg.append(e);
  };
  const path = (d, fill) => shape("path", { d, fill }),
    dot = (cx, cy, r, fill) => shape("circle", { cx, cy, r, fill });
  const i = Object.keys(jobs).indexOf(r),
    ink = "#1a1835",
    gold = "#ffdb91",
    skin = ["#c97b55", "#e6ae89", "#965139", "#f8bf84"][i % 4],
    coat = ["#448681", "#b64454", "#d2c9b6", "#be7341", "#6453a1"][i % 5];
  dot(70, 70, 67, gold);
  dot(70, 70, 64, ink);
  dot(70, 70, 60, "#55436a");
  dot(70, 57, 49, "#eb9974");
  path("M14 126Q16 96 55 90L85 90Q123 94 126 126Z", coat);
  path("M46 90L70 129L94 90Z", ink);
  path("M54 95H86L70 116Z", gold);
  path("M35 51Q35 18 70 21Q108 20 105 56L98 88L78 101H63L41 86Z", skin);
  path("M34 79Q15 19 67 17Q114 12 107 77L87 43L62 56L70 44L40 62Z", ink);
  for (const x of [54, 85]) {
    dot(x, 67, 4, ink);
    dot(x - 1, 66, 1.5, gold);
  }
  path("M60 83Q70 87 81 82Q71 94 60 83", ink);
  if (crew(r) || r === "Detective" || r === "Mayor") {
    path("M20 48L39 41L44 13L95 13L102 40L121 48L70 54Z", ink);
    path("M39 41H102L100 35H40Z", coat);
  }
  if (r === "Detective" || r === "Informant") {
    dot(85, 67, 12, gold);
    dot(85, 67, 10, ink);
    dot(83, 65, 4, "#b5ece8");
  }
  if (r === "Doctor") {
    path("M39 45V21H101V45Z", "#fff2d7");
    path("M66 23H74V29H81V36H74V42H66V36H59V29H66Z", "#ca4445");
  }
  if (r === "Trickster" || r === "Medium") {
    path("M34 48L22 12L58 33L70 5L83 32L118 14L103 50Z", coat);
    dot(70, 18, 6, gold);
  }
  if (r === "Bodyguard" || r === "Godfather") path("M43 75L64 88H79L96 74L88 100L69 111L48 97Z", ink);
  return svg;
}
const notes = () =>
  v.notes
    .slice(-2)
    .map(
      ([day, t, k]) =>
        "Night " +
        day +
        " · " +
        who(t) +
        " " +
        {
          Mafia: "is Mafia",
          clear: "looks clear",
          active: "was active",
          quiet: "was quiet",
          whisper: "was named by a ghost",
        }[k],
    )
    .join(" • ");
function hide() {
  $("secret")?.remove();
  held = null;
}
function signals() {
  return v.suspects.map(([i, t]) => who(i) + " → " + (t < 0 ? "…" : who(t))).join(" · ");
}
function peek(e) {
  if (!v?.role || held !== null || blocked || $("card").hidden || document.hidden) return;
  const box = make("div"),
    paper = make("div");
  box.id = "secret";
  box.setAttribute("role", "status");
  paper.append(
    portrait(v.role),
    make("small", who(me) + " · " + (crew(v.role) ? "Mafia" : v.role === "Trickster" ? "Solo" : "Town")),
    make("h2", v.role),
    make("p", jobs[v.role]),
  );
  if (v.team.length) paper.append(make("p", "Crew · " + v.team.map(who).join(", ")));
  if (!local && v.suspects.length > 1) {
    const proposals = make("p", signals());
    proposals.id = "signals";
    paper.append(proposals);
  }
  if (v.notes.length) paper.append(make("p", notes()));
  box.append(paper);
  $("board").append(box);
  held = e.pointerId ?? "key";
}
const card = $("card");
card.onpointerdown = (e) => {
  if (e.isPrimary && e.button === 0) {
    card.setPointerCapture(e.pointerId);
    peek(e);
  }
};
for (const t of ["pointerup", "pointercancel", "lostpointercapture"])
  card.addEventListener(t, (e) => {
    if (held === e.pointerId) hide();
  });
card.onkeydown = (e) => {
  if ([" ", "Enter"].includes(e.key)) {
    e.preventDefault();
    if (!e.repeat) peek(e);
  }
};
card.onkeyup = card.onblur = hide;
function interrupt() {
  hide();
  if (local && open) {
    open = false;
    render();
  }
}
for (const t of ["pagehide", "blur", "orientationchange"]) window.addEventListener(t, interrupt);
window.addEventListener("resize", hide);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    interrupt();
    window.speechSynthesis?.cancel();
    audio?.suspend();
  } else if (sound) audio?.resume();
});
function send(op, x = -1) {
  if (blocked) return;
  hide();
  const cmd = [v.serial, op, x];
  if (!local) {
    net.command(cmd);
    return;
  }
  const player = op === "start" || op === "next" ? 0 : me;
  if (op === "again") {
    for (const id of local.ids) local.command(id, cmd);
  } else if (!local.command(player, cmd)) return;
  open = false;
  refresh();
}
function refresh() {
  me = local.eligible().find((i) => !Object.hasOwn(local.actions, i)) ?? 0;
  receive(local.view(me));
}
function receive(data) {
  v = data;
  names = new Map(v.ids.map((i) => [i, v.names[i] || ""]));
  ends = v.left ? Date.now() + v.left : 0;
  blocked = v.paused;
  $("status").textContent = blocked ? "Waiting for a player to reconnect · up to 60 seconds" : "";
  $("board").inert = blocked;
  const next = v.serial + "-" + me + "-" + v.locked;
  const changed = next !== key;
  if (changed) {
    hide();
    picked = -1;
    key = next;
    window.scrollTo(0, 0);
    $("ledger").close();
  }
  if (blocked) hide();
  // Keep pointer capture and keyboard focus when a teammate proposes a target.
  if (!changed && !local && active()) {
    if ($("signals")) $("signals").textContent = signals();
    if (v.locked || !v.eligible) {
      const waiting = scene.querySelector("p");
      if (waiting && v.phase !== "night") waiting.textContent = v.waiting + " still deciding.";
    }
    return;
  }
  if (!changed && v.phase === "setup" && host() && $("mode")) {
    $("roster").textContent = v.ids.map(who).join(" · ");
    return;
  }
  render(changed);
}
function roomSetup() {
  title("Gather the town", "Enter a name for each player, then pass the phone privately.");
  const grid = add("div", "", "grid");
  for (let i = 0; i < 5; i++) field();
  function field() {
    const l = make("label", "Player " + (grid.children.length + 1)),
      input = make("input");
    input.maxLength = 24;
    input.placeholder = "Optional";
    input.autocomplete = "off";
    if (!grid.children.length) input.value = readName();
    l.append(input);
    grid.append(l);
  }
  const line = add("div", "", "line");
  line.append(
    btn("− Player", () => {
      if (grid.children.length > 5) grid.lastChild.remove();
    }),
    btn("+ Player", () => {
      if (grid.children.length < 12) field();
    }),
  );
  const warning = add("p", "");
  warning.role = "alert";
  action(
    "Choose rules",
    () => {
      const values = [...grid.querySelectorAll("input")].map((n) => nickname(n.value));
      if (values.includes(null)) {
        warning.textContent =
          "Use a short name (up to 12 letters or digits). Avoid reserved names like Host.";
        return;
      }
      local = new Creek(
        values.map((_, i) => i),
        true,
      );
      values.forEach((n, i) => local.command(i, [0, "name", n]));
      refresh();
    },
    "choose",
  );
}
$("local").onclick = () => {
  $("title").hidden = true;
  $("board").hidden = false;
  $("stage").textContent = "One phone";
  $("footer").hidden = true;
  $("back").textContent = "‹ Exit";
  $("back").onclick = (e) => {
    e.preventDefault();
    if (!local || confirm("End this game?")) location.reload();
  };
  roomSetup();
};
function setup() {
  title("House rules");
  add("p", v.ids.map(who).join(" · ")).id = "roster";
  if (!host()) {
    add("p", "The host is choosing the rules. Keep your phone close.");
    return;
  }
  const select = (id, text, values) => {
    const l = add("label", text),
      s = make("select");
    s.id = id;
    for (const [k, t] of values) s.add(new Option(t, k));
    l.append(s);
    return s;
  };
  const check = (text, b) => {
    const l = add("label", text),
      input = make("input");
    input.type = "checkbox";
    input.checked = b;
    l.prepend(input);
    return input;
  };
  const mode = select(
      "mode",
      "Game mode",
      modes.map((t) => [t, t]),
    ),
    desc = add("p", "");
  const talk = select("time", "Discussion", [
    [45, "45 seconds"],
    [90, "90 seconds"],
    [150, "2½ minutes"],
    [0, "No limit"],
  ]);
  const safe = check("Safe first night", v.options.safe),
    show = check("Reveal departing roles", v.options.show);
  const checks = extras.map((r) => check(r, v.options.extra.includes(r)));
  const castList = add("p", "");
  mode.value = v.options.mode;
  talk.value = v.options.talk;
  const chosen = () => extras.filter((_, i) => checks[i].checked);
  action(
    "Deal secret roles",
    () => send("start", [mode.value, +talk.value, safe.checked, show.checked, chosen()]),
    "start",
  );
  function update() {
    desc.textContent = hints[mode.value];
    const roles = cast(v.ids.length, mode.value, chosen());
    checks.forEach((c) => (c.parentNode.hidden = mode.value !== "Custom"));
    $("start").disabled = roles.length > v.ids.length;
    castList.textContent = $("start").disabled
      ? "Too many roles. Uncheck a special role."
      : roles.join(" · ");
    safe.disabled = show.disabled = mode.value === "Family";
  }
  mode.onchange = () => {
    safe.checked = mode.value !== "Quick Play";
    show.checked = true;
    talk.value = mode.value === "Quick Play" ? 45 : 90;
    update();
  };
  checks.forEach((c) => (c.onchange = update));
  update();
}
function news(event) {
  const { safe, saved, out, kind } = event,
    person = out != null ? who(out) + (v.roles[out] ? " (" + v.roles[out] + ")" : "") : "";
  if (kind !== "night") return person ? person + " leaves by town vote." : "No one leaves town.";
  if (safe) return "The watchman kept every door safe. No one disappeared.";
  if (saved) return "A lamp burned all night at the clinic. The Doctor saved someone.";
  if (!person) return "The clock strikes six. Everyone is accounted for.";
  return person + (v.options.mode === "Family" ? " caught the early train." : " vanished before sunrise.");
}
function record(where, ev) {
  const block = make("div", "", "record");
  block.append(
    make(
      "b",
      (ev.kind === "night" ? "Night " : ev.kind === "vote" ? "Day " : "Runoff ") + ev.day + " · " + news(ev),
    ),
  );
  if (ev.votes)
    block.append(make("p", ev.votes.map(([i, t]) => who(i) + " → " + (t < 0 ? "pass" : who(t))).join(" · ")));
  if (ev.secrets)
    for (const [i, t] of ev.secrets) block.append(make("div", who(i) + " (" + v.roles[i] + ") → " + who(t)));
  where.append(block);
}
$("book").onclick = () => {
  hide();
  const b = $("entries");
  b.replaceChildren(
    make("p", v.options.mode + " · " + cast(v.ids.length, v.options.mode, v.options.extra).join(", ")),
  );
  for (const id of v.ids)
    b.append(
      make(
        "div",
        who(id) +
          (v.mayor === id ? " · Mayor" : "") +
          (v.alive.includes(id) ? "" : " · Out") +
          (v.roles[id] ? " · " + v.roles[id] : ""),
      ),
    );
  for (const e of [...v.history].reverse()) record(b, e);
  $("ledger").showModal();
  $("ledger").scrollTop = 0;
};
function finish() {
  const t =
    v.win === "Draw"
      ? "A town divided"
      : v.win === "Town"
        ? "Hollow Creek is safe!"
        : v.win === "Trickster"
          ? "The Trickster wins!"
          : "The Mafia take over!";
  add("h2", t, "result");
  const winners = v.ids.filter((i) =>
    v.win === "Mafia"
      ? crew(v.roles[i])
      : v.win === "Trickster"
        ? v.roles[i] === "Trickster"
        : v.win === "Town" && !crew(v.roles[i]) && v.roles[i] !== "Trickster",
  );
  add(
    "p",
    winners.length
      ? winners.map(who).join(" & ") + " · " + v.day + (v.day === 1 ? " day" : " days")
      : "Twelve days without a verdict",
  );
  if (net && last !== v.round) {
    last = v.round;
    net.record(winners.includes(me) ? "win" : v.win === "Draw" ? "draw" : "loss", v.round);
  }
  const grid = add("div", "", "grid");
  for (const i of v.ids) {
    const line = make("div");
    line.append(make("b", who(i)), make("div", v.roles[i]));
    grid.append(line);
  }
  if (!v.locked) action("Play again", () => send("again"), "again");
  else add("p", "Waiting for " + v.waiting + " more to play again.");
  const tally = {},
    saves = [],
    sleuths = [],
    bluffs = [];
  for (const e of v.history) {
    if (e.saved) saves.push(e.day);
    for (const [i, t] of e.secrets || [])
      if (v.roles[i] === "Detective" && v.roles[t] === "Mafia") sleuths.push(i);
    for (const [i, t] of e.votes || [])
      if (t >= 0) {
        tally[t] = (tally[t] || 0) + 1;
        if (crew(v.roles[t]) && !crew(v.roles[i])) bluffs.push(i);
      }
  }
  const award = (text, ids) => {
    if (ids.length) add("p", text + " · " + [...new Set(ids)].map(who).join(" & "));
  };
  award(
    "Most accused",
    v.ids.filter((i) => tally[i] === Math.max(...Object.values(tally))),
  );
  award("Sharp eyes", sleuths);
  award("Read the room", bluffs);
  award(
    "Guardian angel",
    v.ids.filter((i) => saves.length && v.roles[i] === "Doctor"),
  );
  award(
    "Master manipulator",
    v.ids.filter((i) => crew(v.roles[i]) && !tally[i] && winners.includes(i)),
  );
  for (const i of v.ids)
    if (v.points[i]) add("p", "Ghost Club · " + who(i) + " · " + v.points[i] + " correct");
  add("h3", "The whole story");
  v.history.forEach((e) => record(scene, e));
  return t;
}
function secretTurn() {
  if (local && !open) {
    title("Pass to " + who(me), "Only this player should see the next screen.");
    action(
      "I'm " + who(me),
      () => {
        open = true;
        render();
        window.scrollTo(0, 0);
      },
      "take",
    );
    return;
  }
  if (v.locked || !v.eligible) {
    card.hidden = !!local;
    title(
      v.eligible ? "Locked in" : "Ghost Club",
      v.phase === "night" ? "Keep your choice private until sunrise." : v.waiting + " still deciding.",
    );
    return;
  }
  card.hidden = false;
  if (v.phase === "deal") {
    title(
      who(me) + ", your secret awaits",
      "Hold below to see your role. Release to conceal it. Keep your screen to yourself.",
    );
    scene.append(card);
    action("I know my role", () => send("lock"), "lock");
    return;
  }
  const night = v.phase === "night";
  if (night) {
    title(
      living() ? "Choose in secret" : "Ghost Club",
      living()
        ? "Hold for your task. Choose, then lock in."
        : "Predict who disappears tonight. " + v.ghost + " correct so far.",
    );
    if (v.day === 1 && v.options.safe) add("small", "Safe first night");
  } else {
    title(
      v.phase === "runoff" ? "Break the tie" : "Who should leave?",
      "Votes become public when the ballot closes.",
    );
    if (local && v.role === "Mayor" && v.mayor === null)
      scene.append(
        btn("Reveal as Mayor for a double vote", () => {
          local.publicMayor = me;
          refresh();
        }),
      );
  }
  if (v.mayor !== null && !night) add("small", who(v.mayor) + " · Mayor · two votes");
  const choices = add("div", "", "grid choices");
  for (const id of v.targets) {
    const b = btn(who(id), () => {
      picked = picked === id ? -1 : id;
      for (const n of choices.children) n.setAttribute("aria-pressed", String(+n.dataset.seat === picked));
      $("lock").textContent = picked === -1 ? "Pass this turn" : "Lock in · " + who(picked);
      if (!local && night && v.suspects.length > 1 && picked !== -1) send("propose", picked);
    });
    b.dataset.seat = id;
    b.setAttribute("aria-pressed", String(id === picked));
    choices.append(b);
  }
  action(picked === -1 ? "Pass this turn" : "Lock in · " + who(picked), () => send("lock", picked), "lock");
}
function render(changed = false) {
  $("title").hidden = true;
  $("board").hidden = false;
  const footer = $("footer");
  if (card.parentElement !== footer) footer.prepend(card);
  card.hidden = true;
  scene.replaceChildren();
  const phase = v.phase,
    ev = v.history.at(-1);
  document.body.classList.toggle("day", !["deal", "night"].includes(phase));
  $("stage").textContent = {
    setup: "Hollow Creek",
    deal: "Secret identities",
    night: "Night " + v.day,
    dawn: "Dawn · Day " + v.day,
    talk: "Town meeting · " + v.day,
    vote: "Ballot · " + v.day,
    tie: "Deadlock",
    runoff: "Runoff · " + v.day,
    verdict: "Sunset · " + v.day,
    done: "The unmasking",
  }[phase];
  footer.hidden = phase === "setup" || phase === "done";
  let line = "";
  if (phase === "setup") setup();
  else if (phase === "done") line = finish();
  else if (active()) {
    secretTurn();
    if (phase === "night") line = "Night falls over Hollow Creek. Make your choice.";
    if (phase === "vote" || phase === "runoff") line = "Cast your votes.";
  } else {
    card.hidden = !!local;
    if (phase === "dawn") {
      title("Daybreak", news(ev));
      line = news(ev);
      add(
        "p",
        v.alive.length +
          " still in town. " +
          (local ? "Check notes on your next turn." : "Hold for role to check private notes."),
      );
    }
    if (phase === "talk") {
      title(
        "Who do you trust?",
        [
          "Whose story changed?",
          "Who was quick to agree?",
          "Who has been unusually quiet?",
          "Who did you defend yesterday?",
        ][v.day % 4],
      );
      add("p", "Talk together. Only surviving players may speak.");
      add("p", v.alive.map(who).join(" · "));
      if (v.mayor !== null) add("b", who(v.mayor) + " is Mayor and votes twice.");
      else if (!local && living() && v.role === "Mayor")
        scene.append(
          btn("Reveal as Mayor", () => {
            if (confirm("Reveal your role to everyone?")) send("mayor");
          }),
        );
      line = "Town meeting. Who do you trust?";
    }
    if (phase === "tie" || phase === "verdict") {
      title(phase === "tie" ? "A divided vote" : "The town decides");
      record(scene, ev);
      line = phase === "tie" ? "The vote is tied. Prepare for a runoff." : news(ev);
    }
    if (host())
      action(
        { talk: "Open voting", dawn: "Start discussion", verdict: "Begin night", tie: "Start runoff" }[phase],
        () => send("next"),
        "next",
      );
    else add("p", "Waiting for the host.");
  }
  clock();
  if (changed && line) speak(line);
}
function clock() {
  const t = ends ? Math.max(0, Math.ceil((ends - Date.now()) / 1000)) : 0;
  $("clock").textContent = t && !blocked ? t + "s" : "";
}
setInterval(() => {
  if (!document.hidden && ends && !blocked) {
    if (local && local.tick()) refresh();
    else clock();
  }
}, 300);
if (mode) {
  $("title").hidden = true;
  const { openLobby } = await import("../../arcade/rooms/lobby.mjs?v=creek-1");
  openLobby(mode, {
    slug: "hollow-creek",
    version: "1.0.0",
    minPlayers: 5,
    maxPlayers: 12,
    moderated: true,
    startLabel: "Choose rules",
    checkpoint: () => ({ moderated: true }),
    start(self, players, transport, leave) {
      net = transport;
      me = self.slot;
      net.command([0, "name", net.name]);
      $("back").textContent = "Leave";
      $("back").onclick = (e) => {
        e.preventDefault();
        if (confirm("Leaving ends this game for everyone. Leave?")) leave();
      };
    },
    view: receive,
    roster() {},
    sync() {},
    frame() {},
    wait(text) {
      hide();
      blocked = true;
      $("board").inert = true;
      $("status").textContent = text;
    },
    stop() {
      hide();
      ends = 0;
      v = null;
      $("board").hidden = true;
      window.speechSynthesis?.cancel();
      $("ledger").close();
      $("help").close();
    },
  });
}
