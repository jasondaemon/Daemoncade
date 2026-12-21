import { deck } from "./deck.mjs?v=1";
import {
  options,
  defaults,
  clean,
  key,
  similar,
  create,
  draw,
  submit,
  reveal,
  uncover,
  merge,
  score,
  leaders,
  visible,
  valid,
} from "./rules.mjs?v=1";
import { isRoomOrigin } from "../../arcade/rooms/environment.mjs?v=multiplayer-1";
import { label, nickname } from "../../arcade/rooms/party.mjs";
import { readName } from "../../arcade/profile.mjs";
const $ = (id) => document.getElementById(id);
const show = (id, yes) => ($(id).hidden = !yes);
function el(tag, text) {
  const n = document.createElement(tag);
  n.textContent = text;
  return n;
}
function button(text, fn, main = false) {
  const n = el("button", text);
  n.onclick = fn;
  if (main) n.className = "go";
  return n;
}
let ref,
  view,
  online,
  ids = [],
  names = new Map(),
  used = [],
  settings = { ...defaults },
  ready = false,
  paused = "",
  timer,
  phaseKey = "",
  decided = false;
const player = (id) => (online ? online.net.display(id) : label(names, id));
const localTurn = () => view.rows.find((r) => !r.locked)?.id;
const me = () => (online ? online.slot : localTurn());
const host = () => !online || online.slot === 0;
const captions = {
  goal: "Play to",
  seconds: "Answer time",
  side: "Blank position",
  level: "Word deck",
  reveal: "Reveal",
  matching: "Matching",
};
for (const [k, values] of Object.entries(options)) {
  const l = el("label", captions[k]),
    select = el("select", "");
  select.id = k;
  for (const v of values)
    select.add(
      new Option(
        k === "seconds"
          ? v
            ? v + " seconds"
            : "Unlimited"
          : v === "left"
            ? "Blank first"
            : v === "right"
              ? "Blank last"
              : v,
        String(v),
      ),
    );
  select.onchange = () => {
    if (!ref || ref.phase !== "setup") return;
    ref.config[k] = values[select.selectedIndex];
    sync();
  };
  l.append(select);
  $("settings").append(l);
}
$("help").onclick = () => $("rules").showModal();
$("okay").onclick = () => $("rules").close();
function local(count = 4) {
  ids = Array.from({ length: count }, (_, i) => i);
  for (const i of ids) if (!names.has(i)) names.set(i, i ? "" : readName());
  ref = create(ids, ref?.config ?? settings, used);
  sync();
}
$("local").onclick = () => local();
$("add").onclick = () => local(ids.length + 1);
$("remove").onclick = () => local(ids.length - 1);
function setup() {
  $("people").replaceChildren(
    ...ids.map((i) => {
      if (online) return el("span", player(i));
      const field = el("label", "Player " + (i + 1)),
        input = el("input", "");
      input.maxLength = 24;
      input.placeholder = "Optional";
      input.value = names.get(i);
      input.oninput = () => names.set(i, input.value);
      field.append(input);
      return field;
    }),
  );
  show("seats", !online);
  $("add").disabled = ids.length >= 12;
  $("remove").disabled = ids.length <= 3;
  show("begin", host());
  for (const k in options) {
    $(k).value = view.config[k];
    $(k).disabled = !host() || (!online && k === "seconds");
  }
  $("begin").disabled = !!paused;
  $("warning").textContent = host()
    ? online
      ? ""
      : "Pass privately after each answer. No timer."
    : "The host will start the game.";
}
$("begin").onclick = () => {
  if (!ref || paused || ref.phase !== "setup") return;
  if (!online)
    for (const i of ids) {
      const name = nickname(names.get(i));
      if (name === null) {
        $("warning").textContent =
          "Player " +
          (i + 1) +
          " needs a shorter name. Use up to 12 letters or digits, spaces, hyphens or apostrophes.";
        return;
      }
      names.set(i, name);
    }
  settings = { ...ref.config };
  advance();
};
function advance() {
  if (!ref || paused || !["setup", "scored"].includes(ref.phase)) return;
  draw(ref);
  used = ref.used;
  ready = false;
  sync();
}
function sync() {
  if (!ref || paused) return;
  view = visible(ref);
  online?.net.state(view);
  render();
}
function updateTimer() {
  clearTimeout(timer);
  if (!ref || paused) return;
  const { phase, remaining } = ref;
  if (phase === "reveal")
    timer = setTimeout(() => {
      uncover(ref);
      sync();
      updateTimer();
    }, 950);
  if (phase === "write" && remaining)
    timer = setTimeout(() => {
      if (!--ref.remaining) reveal(ref);
      sync();
      updateTimer();
    }, 1000);
}
function input(id, cmd) {
  if (!paused && ref && submit(ref, id, cmd)) {
    ready = false;
    // A new lock must not extend a timed round.
    const writing = ref.phase === "write";
    if (!writing) clearTimeout(timer);
    sync();
  }
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  if (paused || view?.phase !== "write" || $("form").hidden) return;
  const a = clean($("word").value);
  if (!a) {
    $("error").textContent = "Enter one word with 2–24 letters or digits.";
    return;
  }
  const cmd = [view.round, a];
  $("word").blur();
  $("word").value = "";
  $("error").textContent = "";
  if (ref) input(me(), cmd);
  else online.net.input(cmd);
};
$("take").onclick = () => {
  ready = true;
  render();
  $("word").focus();
};
function standings() {
  const winners = leaders(view.rows);
  $("target").textContent = "First to " + view.config.goal;
  $("scores").replaceChildren(
    ...[...view.rows]
      .sort((a, b) => b.score - a.score)
      .map((r) => {
        const n = el("li", ""),
          own = online && r.id === me();
        if (own) n.className = "mine";
        if (view.phase === "done" && winners.includes(r.id)) n.classList.add("top");
        const delta = view.points[ids.indexOf(r.id)];
        const status = view.phase === "write" ? (r.locked ? "✓ In" : "…") : delta ? "+" + delta : "";
        n.append(
          el("span", player(r.id) + (own ? " · You" : "")),
          el("em", status),
          el("b", String(r.score)),
        );
        return n;
      }),
  );
}
function matches() {
  const groups = new Map();
  for (const a of view.answers) {
    if (!groups.has(a.group)) groups.set(a.group, []);
    groups.get(a.group).push(a);
  }
  const cards = [];
  for (const members of groups.values()) {
    const card = el("div", "");
    card.className = "answer";
    if (members[0].word)
      card.dataset.size = members.length === 2 ? "two" : members.length > 2 ? "many" : "one";
    const block = el("div", "");
    block.append(
      el("strong", [...new Set(members.map((m) => m.word || "Passed"))].join(" / ")),
      el(
        "span",
        members.map((m) => player(m.id) + (view.points[ids.indexOf(m.id)] === 5 ? " ★" : "")).join(", "),
      ),
    );
    card.append(block);
    if (view.points.length)
      card.append(
        el(
          "b",
          members[0].word && members.length === 2 ? "+4" : members[0].word && members.length > 2 ? "+1" : "0",
        ),
      );
    cards.push(card);
  }
  $("matches").replaceChildren(...cards);
}
function changes() {
  const answers = view.answers.filter((a) => a.word);
  const doMerge = (i, j) => {
    merge(ref, i, j);
    sync();
  };
  $("suggest").replaceChildren();
  if (view.config.matching === "Forgiving") {
    const seen = new Set();
    for (const a of answers)
      for (const b of answers) {
        if (a.group >= b.group || !similar(a.word, b.word) || seen.has(a.group + ":" + b.group)) continue;
        seen.add(a.group + ":" + b.group);
        $("suggest").append(
          button("Merge “" + a.word + "” and “" + b.word + "”?", () => doMerge(a.id, b.id)),
        );
      }
  }
  for (const k of ["a", "b"])
    $(k).replaceChildren(...answers.map((a) => new Option(player(a.id) + " · " + a.word, a.id)));
  if (answers.length > 1) $("b").selectedIndex = 1;
  show("editor", answers.length > 1);
  $("merge").onclick = () => doMerge(Number($("a").value), Number($("b").value));
  $("reset").onclick = () => {
    ref.groups = Object.fromEntries(ids.map((i) => [i, key(ref.answers[i] || "")]));
    sync();
  };
}
function finale() {
  const top = leaders(view.rows),
    winners = top.map(player).join(" & "),
    outcome = top.includes(me()) ? (top.length > 1 ? "draw" : "win") : "loss";
  const result = winners + (top.length > 1 ? " tie!" : " wins!");
  $("cue").replaceChildren(el("h2", result));
  $("message").textContent = "Final score · " + Math.max(...view.rows.map((r) => r.score)) + " points";
  let pair = "",
    best = 0;
  for (const row of view.rows)
    for (const id of ids)
      if (row.with[id] > best) {
        best = row.with[id];
        pair = player(row.id) + " & " + player(id);
      }
  const award = (title, text) => {
    const p = el("p", "");
    p.append(el("b", title + " · "), text);
    $("awards").append(p);
  };
  if (best) award("Mind Twins", pair + " matched " + best + " times");
  for (const [k, title] of [
    ["pairs", "Perfect Partners"],
    ["alone", "Lone Wolf"],
    ["crowd", "Popular Opinion"],
  ]) {
    const n = Math.max(...view.rows.map((r) => r[k]));
    if (n) award(title, leaders(view.rows, k).map(player).join(", ") + " (" + n + ")");
  }
  if (online) {
    online.net.record(outcome);
    $("controls").append(
      button(
        "Rematch lobby",
        () => {
          decided = true;
          online.result(result, view.round + " rounds", outcome);
        },
        true,
      ),
    );
  } else
    $("controls").append(
      button("Rematch", () => local(ids.length), true),
      button("Finish", () => location.reload()),
    );
}
function render() {
  if (!view) return;
  show("home", false);
  show("setup", view.phase === "setup");
  show("play", view.phase !== "setup");
  $("status").textContent = paused;
  $("play").inert = Boolean(paused);
  $("setup").inert = Boolean(paused);
  const phase = view.phase,
    k = phase + view.round;
  if (k !== phaseKey) {
    phaseKey = k;
    $("word").value = "";
    $("error").textContent = "";
    $("editor").open = false;
    window.scrollTo(0, 0);
    updateTimer();
  }
  if (phase === "setup") return setup();
  standings();
  $("number").textContent = "Round " + view.round;
  $("clock").textContent =
    phase === "write"
      ? (view.remaining ? view.remaining + "s · " : "") +
        view.rows.filter((r) => r.locked).length +
        " / " +
        ids.length +
        " in"
      : phase === "done"
        ? "Final"
        : "";
  $("turn").classList.toggle("done", phase === "done");
  for (const id of ["matches", "controls", "awards", "message"]) $(id).replaceChildren();
  const cue = deck[view.card],
    gap = el("span", ""),
    stem = el("span", cue.word);
  gap.className = "blank";
  gap.setAttribute("aria-label", "blank");
  $("cue").replaceChildren(...(cue.side === "left" ? [gap, stem] : [stem, gap]));
  const pass = phase === "write" && !online && !ready;
  show("handoff", pass);
  show("form", phase === "write" && !pass && !view.rows.find((r) => r.id === me())?.locked);
  show("adjust", host() && phase === "review");
  if (phase === "write") {
    if (pass) $("pass").textContent = "Pass to " + player(me());
    else if ($("form").hidden) $("message").textContent = "Locked in! Waiting for the others.";
    else $("ask").textContent = player(me()) + " · Your word";
    if (ref && online && view.rows.some((r) => r.locked))
      $("controls").append(
        button("End answers early", () => {
          if (confirm("Count unanswered seats as passes and reveal now?")) {
            reveal(ref);
            sync();
          }
        }),
      );
    return;
  }
  $("word").blur();
  if (phase === "done") return finale();
  matches();
  if (phase === "reveal") $("message").textContent = "Here come the answers…";
  if (phase === "review") {
    $("message").textContent = host() ? "Check the matches before scoring." : "The host is checking matches.";
    if (ref) {
      changes();
      $("controls").append(
        button(
          "Confirm scores",
          () => {
            score(ref);
            sync();
          },
          true,
        ),
      );
    }
  }
  if (phase === "scored") {
    $("message").textContent = "Scores updated" + (ref ? "" : " · Waiting for the host");
    if (ref) $("controls").append(button("Next prompt", advance, true));
  }
  if (view.points.includes(5)) $("message").textContent += " · ★ New partner +1";
}
function pause(reason) {
  paused = reason;
  updateTimer();
  render();
}
const enabled = isRoomOrigin(location.origin);
show("rooms", enabled);
const mode = enabled && /^\?room=(host|join)$/.exec(location.search)?.[1];
if (mode) {
  show("home", false);
  const { openLobby } = await import("../../arcade/rooms/lobby.mjs?v=mindtwins-1");
  openLobby(mode, {
    slug: "mindtwins",
    version: "1.0.0",
    minPlayers: 3,
    maxPlayers: 12,
    startLabel: "Set up game",
    checkpoint: () => ref,
    awaitingRematch: () => ref?.phase === "done",
    start(self, players, net, leave, result, saved) {
      ids = players.map((p) => p.slot);
      online = { slot: self.slot, net, result };
      paused = "";
      phaseKey = "";
      decided = false;
      ready = false;
      $("back").textContent = "Leave";
      $("back").onclick = (e) => {
        e.preventDefault();
        if (confirm(host() ? "Close the room for everyone?" : "Leave this room?")) leave();
      };
      if (host()) {
        ref = create(ids, settings, used);
        if (saved && valid(visible(saved), ids)) {
          ref = saved;
          used = ref.used;
        }
        sync();
      } else {
        $("status").textContent = "Waiting for the host…";
      }
    },
    state(data) {
      if (!host() && valid(data, ids)) {
        view = data;
        render();
      }
    },
    names: render,
    input,
    sync,
    frame() {},
    wait: pause,
    roster(players, reason) {
      const next = players.map((p) => p.slot);
      if (next.length < 3) return pause("At least three players are needed. Leave to start a new room.");
      if (next.length !== ids.length && !decided && view?.phase !== "done") {
        ids = next;
        if (ref) {
          ref.ids = ids;
          ref.stats = ref.stats.filter((r) => ids.includes(r.id));
          for (const row of ref.stats)
            for (const id of Object.keys(row.with)) if (!ids.includes(+id)) delete row.with[id];
          if (ref.phase === "write" && ids.every((i) => ref.answers[i])) reveal(ref);
          if (ref.phase === "reveal" && ref.shown >= ids.length) ref.phase = "review";
          if (ref.phase === "review") ref.shown = ids.length;
          if (ref.phase === "scored") ref.delta = [];
        } else view = null;
      }
      pause(reason);
      sync();
    },
    stop() {
      clearTimeout(timer);
      ref = view = null;
      show("play", false);
      show("setup", false);
      $("rules").close();
    },
  });
}
