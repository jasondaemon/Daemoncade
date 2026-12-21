import { descriptions } from "./descriptions.mjs?v=1";
import { Captions, modes, clean } from "./referee.mjs?v=1";
import { save, src } from "./poster.mjs?v=1";
import { nickname, readName } from "../../arcade/profile.mjs";
import { label } from "../../arcade/rooms/party.mjs";
import { isRoomOrigin } from "../../arcade/rooms/environment.mjs?v=multiplayer-1";
const $ = (id) => document.getElementById(id);
const scene = $("scene");
const make = (tag, text = "", cls = "") => {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = cls;
  return e;
};
function button(text, fn, id = "", cls = "") {
  const b = make("button", text, cls);
  if (id) b.id = id;
  b.onclick = fn;
  return b;
}
function primary(t, f, id) {
  return button(t, f, id, "primary");
}
let local,
  net,
  me = 0,
  v,
  blocked = false,
  names = new Map(),
  open = false,
  until = 0,
  turnSeconds = 0,
  key = "",
  voice = false,
  last = 0;
const who = (i) => label(names, i);
const host = () => !!local || me === 0;
const prompt = {
  Classic: "Give this scene a caption.",
  Speechless: "What’s someone saying?",
  "Breaking News": "Write the front-page headline.",
  "Meanwhile…": "What happened just before or after?",
};
const css = { Speechless: "speech", "Breaking News": "news", "Meanwhile…": "before" };
const help = () => {
  $("rules").showModal();
  $("rules").scrollTop = 0;
};
$("help").onclick = $("roomhelp").onclick = help;
function speak(text) {
  if (!voice || document.hidden) return;
  const reader = window.speechSynthesis?.getVoices().find((x) => x.localService && /^en/i.test(x.lang));
  if (!reader) {
    $("speak").textContent = "No local voice";
    return;
  }
  speechSynthesis.cancel();
  const msg = new SpeechSynthesisUtterance(text);
  msg.voice = reader;
  speechSynthesis.speak(msg);
}
$("speak").onclick = () => {
  voice = !voice;
  $("speak").setAttribute("aria-pressed", String(voice));
  $("speak").textContent = voice ? "Voice on" : "Voice off";
  if (voice) speak(v?.phase === "show" ? v.cards[0] : "Caption Chaos!");
  else window.speechSynthesis?.cancel();
};
window.speechSynthesis?.getVoices();
const privateTurn = () => v && ["write", "vote"].includes(v.phase);
function cover() {
  window.speechSynthesis?.cancel();
  if (local && open && privateTurn()) {
    open = false;
    until = 0;
    render();
  }
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cover();
});
window.addEventListener("pagehide", cover);
function update() {
  me = local.ids.find((id) => !Object.hasOwn(local.actions, id)) ?? 0;
  receive(local.view(me));
}
function send(op, x = null) {
  if (blocked || !v) return;
  if (!local) {
    if (op === "next" && $("next")) {
      const button = $("next");
      button.disabled = true;
      setTimeout(() => { button.disabled = false; }, 1000);
    }
    net.command([v.serial, op, x]);
    return;
  }
  // A shared phone has one clock per writer. Never arm the simultaneous room deadline.
  if (op === "start") {
    turnSeconds = x[2];
    x = [x[0], x[1], 0];
  }
  const seq = v.serial;
  if (op === "again") for (const id of local.ids) local.command(id, [seq, op, null]);
  else if (!local.command(privateTurn() ? me : 0, [seq, op, x])) return;
  open = false;
  update();
}
function clock() {
  const sec = until ? Math.max(0, Math.ceil((until - Date.now()) / 1000)) : 0;
  $("timer").textContent = sec && !blocked ? sec + "s" : "";
  if (local && open && until && sec === 0 && privateTurn()) send(v.phase, v.phase === "vote" ? -1 : "");
}
setInterval(() => {
  if (until && !blocked) clock();
}, 250);
function receive(data) {
  v = data;
  names = new Map(v.ids.map((id) => [id, v.names[id] || ""]));
  until = local ? 0 : v.left ? Date.now() + v.left : 0;
  blocked = v.paused;
  $("alert").textContent = blocked ? "Paused · Waiting up to 60 seconds for a player to return." : "";
  $("play").inert = blocked;
  const k = [v.serial, me, v.locked].join("/");
  if (k !== key) {
    key = k;
    $("board").close();
    $("poster").close();
    window.speechSynthesis?.cancel();
    window.scrollTo(0, 0);
    render();
  }
  for (const n of document.querySelectorAll(".count"))
    n.textContent =
      v.sent +
      " of " +
      v.ids.length +
      " " +
      (v.phase === "vote" ? "voted" : v.phase === "done" ? "ready" : "in");
  if ($("roster")) $("roster").textContent = v.ids.map(who).join(" · ");
  if ($("close")) $("close").hidden = !v.sent;
  clock();
}
function panel(title) {
  const box = make("div", "", "panel");
  scene.append(box);
  box.append(make("h2", title));
  return box;
}
$("local").onclick = () => {
  $("home").hidden = true;
  $("play").hidden = false;
  $("bar").hidden = true;
  $("back").textContent = "‹ Exit";
  $("back").onclick = (e) => {
    e.preventDefault();
    if (!local || confirm("End this game and close the gallery?")) location.reload();
  };
  const box = panel("Who’s playing?");
  box.append(make("p", "3–12 players. Pass the phone privately after each turn."));
  const grid = make("div", "", "grid"),
    line = make("div", "", "row"),
    err = make("p");
  box.append(grid, line, err);
  err.role = "alert";
  function add() {
    if (grid.children.length >= 12) return;
    const l = make("label", "Player " + (grid.children.length + 1)),
      input = make("input");
    input.placeholder = "Optional";
    input.maxLength = 24;
    input.autocomplete = "off";
    if (!grid.children.length) input.value = readName();
    l.append(input);
    grid.append(l);
  }
  for (let i = 0; i < 4; i++) add();
  line.append(
    button("− Player", () => {
      if (grid.children.length > 3) grid.lastChild.remove();
    }),
    button("+ Player", add),
  );
  box.append(
    primary(
      "Choose rules",
      () => {
        const values = [...grid.querySelectorAll("input")].map((n) => nickname(n.value));
        if (values.includes(null)) {
          err.textContent = "Use up to 12 letters or numbers. Avoid reserved names like Host.";
          return;
        }
        local = new Captions(
          values.map((_, i) => i),
          true,
        );
        values.forEach((x, i) => local.command(i, [0, "name", x]));
        update();
      },
      "choose",
    ),
  );
};
function setup() {
  const box = panel("House rules"),
    roster = make("p");
  roster.id = "roster";
  box.append(roster);
  if (!host()) {
    box.append(make("p", "The host is picking a format and timer."));
    return;
  }
  function select(id, title, items, value) {
    const l = make("label", title),
      s = make("select");
    s.id = id;
    for (const [k, t] of items) s.add(new Option(t, k));
    s.value = value;
    l.append(s);
    box.append(l);
    return s;
  }
  const mode = select(
    "mode",
    "Format",
    modes.map((x) => [x, x === "Chaos" ? "Chaos · mix all four" : x]),
    v.opts[0],
  );
  const tip = make("p");
  box.append(tip);
  mode.onchange = () =>
    (tip.textContent =
      prompt[mode.value] || "Rotate through captions, speech bubbles, headlines and stories.");
  mode.onchange();
  const rounds = select(
    "rounds",
    "Rounds",
    [5, 8, 12].map((x) => [x, x + " rounds"]),
    v.opts[1],
  );
  const time = select(
    "time",
    local ? "Writing time per person" : "Writing time",
    [60, 30, 90, 0].map((x) => [x, x ? x + " seconds" : "Unlimited"]),
    local ? turnSeconds : v.opts[2],
  );
  box.append(primary("Start game", () => send("start", [mode.value, +rounds.value, +time.value]), "start"));
}
function sheet(art = v.art, format = v.format, text = "") {
  const fig = make("figure", "", "sheet"),
    img = new Image();
  img.alt = descriptions[art];
  img.src = src(art);
  img.onerror = () => {
    img.alt = "Cartoon unavailable. Tap to retry.";
    img.onclick = () => (img.src = src(art) + "?retry=" + Date.now());
  };
  fig.append(img);
  if (text) fig.append(make("figcaption", text, css[format] || ""));
  return fig;
}
function split(text = "") {
  const wrap = make("div", "", "split"),
    right = make("div", "", "actions");
  wrap.append(sheet(v.art, v.format, text), right);
  scene.append(wrap);
  return right;
}
function write(right) {
  const f = make("form"),
    input = make("textarea"),
    l = make("label", prompt[v.format]),
    counter = make("small", "0 / 140"),
    err = make("p");
  input.id = "caption";
  l.htmlFor = input.id;
  input.maxLength = 280;
  input.placeholder = "Your caption…";
  input.autocomplete = "off";
  input.enterKeyHint = "done";
  const lock = primary("Lock in", null, "lock");
  lock.type = "submit";
  lock.disabled = true;
  input.oninput = () => {
    const n = [...input.value].length;
    counter.textContent = n + " / 140";
    lock.disabled = !clean(input.value);
    err.textContent = input.value.trim() && lock.disabled ? "Use one line, up to 140 characters." : "";
  };
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) {
      e.preventDefault();
      if (!lock.disabled) f.requestSubmit();
    }
  };
  f.onsubmit = (e) => {
    e.preventDefault();
    const caption = clean(input.value);
    if (!blocked && caption) {
      input.blur();
      send("write", caption);
    }
  };
  f.append(l, input, counter, err, lock);
  right.append(
    f,
    button(
      "Pass",
      () => {
        if (confirm("Skip your caption this round?")) send("write", "");
      },
      "skip",
    ),
  );
}
function vote(right) {
  right.append(make("h3", "Pick the funniest"));
  let choice = -1;
  const lock = primary("Confirm vote", () => send("vote", choice), "lock");
  lock.disabled = true;
  const buttons = v.cards.map((text, i) => {
    const b = button(
      text + (i === v.own ? " · Yours" : ""),
      () => {
        choice = i;
        lock.disabled = false;
        buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
        lock.textContent = "Vote for #" + (i + 1);
      },
      "",
      "pick",
    );
    b.dataset.num = i + 1;
    b.disabled = i === v.own;
    b.setAttribute("aria-pressed", "false");
    return b;
  });
  right.append(
    ...buttons,
    lock,
    button(
      "Abstain",
      () => {
        if (confirm("Skip your vote?")) send("vote", -1);
      },
      "skip",
    ),
  );
}
function turns() {
  if (local && !open) {
    const box = panel("Pass to " + who(me));
    box.append(
      make("p", v.phase === "write" ? "Keep your caption secret." : "Keep your vote secret."),
      primary(
        "I’m ready",
        () => {
          open = true;
          until = v.phase === "write" && turnSeconds ? Date.now() + turnSeconds * 1000 : 0;
          render();
          clock();
        },
        "take",
      ),
    );
    return;
  }
  const right = split();
  right.append(make("span", v.format, "tag"));
  if (v.locked) right.append(make("h2", "Locked in!"), make("p", "Waiting for the others."));
  else if (v.phase === "write") write(right);
  else vote(right);
  if (!local) {
    right.append(make("p", "", "count"));
    if (host()) {
      const close = button(
        "End early",
        () => {
          if (confirm("Count missing responses as passes?")) send("close");
        },
        "close",
      );
      close.hidden = !v.sent;
      right.append(close);
    }
  }
}
function show() {
  const right = split(v.cards[0]);
  scene.querySelector("figure").classList.add("flip");
  right.append(make("span", v.format, "tag"), make("h2", "Caption " + v.index + " of " + v.count));
  if (host())
    right.append(
      primary(
        v.index < v.count ? "Next caption" : v.count > 1 ? "Open voting" : "See results",
        () => send("next"),
        "next",
      ),
    );
  else right.append(make("p", "The host will continue."));
  // Give the flip time to settle. A double tap should never skip a caption.
  const advance = $("next");
  if (advance) {
    advance.disabled = true;
    setTimeout(() => { advance.disabled = false; }, 350);
  }
  speak(v.cards[0]);
}
function savedCard(art, format, row) {
  const fig = sheet(art, format, row.text),
    by = make("div", "", "by");
  by.append(
    make("b", who(row.id)),
    button("Save", () => save(art, format, row.text), "", "save"),
  );
  fig.append(by);
  return fig;
}
function ranks(node) {
  node.replaceChildren();
  const sorted = [...v.stats].sort((a, b) => b.score - a.score);
  for (const p of sorted) {
    const row = make("div", "", "rank");
    row.append(
      make("span", "#" + (sorted.findIndex((x) => x.score === p.score) + 1)),
      make("span", who(p.id) + (net && p.id === me ? " · You" : ""), "place"),
      make("b", p.score.toLocaleString()),
    );
    node.append(row);
  }
}
$("scores").onclick = () => {
  ranks($("list"));
  $("board").showModal();
};
function scores() {
  const wins = v.results.filter((r) => r.win);
  scene.append(
    make(
      "h2",
      wins.length > 1
        ? "It’s a tie!"
        : wins.length
          ? who(wins[0].id) + " wins the round!"
          : "No points this round",
    ),
  );
  for (const row of wins) scene.append(savedCard(v.art, v.format, row));
  if (v.results.length < 2) scene.append(make("p", "At least two captions are needed for voting."));
  for (const row of v.results) {
    const box = make("div", "", "rank");
    const left = make("div", "", "place");
    left.append(
      make(
        "b",
        who(row.id) +
          " · " +
          row.count +
          (row.count === 1 ? " vote" : " votes") +
          (row.sweep ? " · Unanimous!" : ""),
      ),
      make("div", row.text),
    );
    box.append(left, make("b", "+" + row.points));
    scene.append(box);
  }
  if (host())
    scene.append(
      primary(v.round === v.opts[1] ? "Final standings" : "Next cartoon", () => send("next"), "next"),
    );
  else scene.append(make("p", "Waiting for the host."));
}
function finale() {
  const leaders = (field, rows = v.stats) =>
    rows.filter((p) => p[field] === Math.max(...rows.map((s) => s[field])));
  const winners = leaders("score"),
    namesOf = (ps) => ps.map((p) => who(p.id)).join(" & ");
  if (net && last !== v.match) {
    last = v.match;
    net.record(winners.some((r) => r.id === me) ? (winners.length > 1 ? "draw" : "win") : "loss", v.match);
  }
  const panel = make("div", "", "podium flip");
  panel.append(
    make("span", winners.length === 1 ? "Funniest player" : "Shared victory", "tag"),
    make("h2", namesOf(winners), "winner"),
    make("b", winners[0].score.toLocaleString() + " points"),
  );
  scene.append(panel);
  if (!v.locked) scene.append(primary("Play again", () => send("again"), "again"));
  else scene.append(make("p", "", "count"));
  const list = make("div");
  ranks(list);
  scene.append(list);
  for (const [k, t] of [
    ["best", "Most consistent"],
    ["sweeps", "Unanimous favorite"],
    ["comeback", "Comeback champion"],
  ]) {
    const ps = leaders(k, k === "comeback" ? winners : v.stats);
    if (ps[0][k]) scene.append(make("p", t + " · " + namesOf(ps)));
  }
  scene.append(make("h2", "Winners’ gallery"), make("p", "Save your favorites before the next game."));
  for (const g of v.gallery)
    for (const row of g.winners) {
      scene.append(
        make("span", "Round " + g.round + " · " + g.format, "tag"),
        savedCard(g.art, g.format, row),
      );
    }
}
function render() {
  $("home").hidden = true;
  $("play").hidden = false;
  $("bar").hidden = v.phase === "setup";
  $("round").textContent =
    v.phase === "done"
      ? "Final scores"
      : v.round === v.opts[1]
        ? "Final · 2× points"
        : "Round " + v.round + " / " + v.opts[1];
  scene.replaceChildren();
  ({ setup, write: turns, vote: turns, show, scores, done: finale })[v.phase]();
}
const mode = isRoomOrigin(location.origin) && /^\?room=(host|join)$/.exec(location.search)?.[1];
$("rooms").hidden = !isRoomOrigin(location.origin);
if (mode) {
  $("home").hidden = true;
  const { openLobby } = await import("../../arcade/rooms/lobby.mjs?v=caption-1");
  openLobby(mode, {
    slug: "caption-chaos",
    version: "1.0.0",
    minPlayers: 3,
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
        if (confirm("Leaving ends the game for everyone. Leave?")) leave();
      };
    },
    view: receive,
    roster() {},
    sync() {},
    frame() {},
    wait(text) {
      blocked = true;
      $("play").inert = true;
      $("alert").textContent = text;
    },
    stop() {
      until = 0;
      v = null;
      $("play").hidden = true;
      scene.replaceChildren();
      window.speechSynthesis?.cancel();
      for (const id of ["poster", "rules", "board"]) $(id).close();
    },
  });
}
