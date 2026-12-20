import { celebrate, rememberSketch, resetShow } from "./celebration.mjs";
import { isRoomOrigin } from "../../arcade/rooms/environment.mjs?v=multiplayer-1";
import { label } from "../../arcade/rooms/party.mjs";
import { nickname, readName } from "../../arcade/profile.mjs";
import { deal, deck, cleanGuess } from "./deck.mjs?v=resume-1";
import {
  Referee,
  split,
  teams,
  validTeams,
  artist,
  side,
  guessing,
  canGuess,
  total,
  goal,
  winner,
  validState,
} from "./rules.mjs?v=resume-1";
import { Paper, encodePaper, decodePaper, W, H, palette } from "./ink.mjs";
const $ = (id) => document.getElementById(id);
const show = (id, on) => ($(id).hidden = !on);
const text = (id, t) => ($(id).textContent = t);
function node(tag, t, cls) {
  const n = document.createElement(tag);
  n.textContent = t;
  if (cls) n.className = cls;
  return n;
}
function button(t, fn) {
  const b = node("button", t);
  b.type = "button";
  b.onclick = fn;
  return b;
}
const ctx = $("paper").getContext("2d", { alpha: false });
const names = new Map([[0, readName()]]);
let online = null,
  ref = null,
  s,
  slots = [],
  choices = [],
  paper = new Paper(),
  revealed = false,
  paused = "",
  finished = false;
let color = 0,
  width = 1,
  pointer = null,
  buffer = [],
  dirty = false,
  changed = false,
  redraw = false,
  lastTick = 0;
const local = () => !online;
const host = () => !!ref;
const me = () => online?.slot ?? 0;
const name = (i) => (online ? online.net.display(i) : label(names, i));
const mine = () => local() || me() === artist(s);
const team = (i) => (s.groups[1].length ? teams[i] : "Everyone");
const drawing = () => s?.phase === "draw" && mine() && !paused;
const note = (t) => text("notice", t);

function newPaper() {
  pointer = null;
  buffer = [];
  paper = new Paper();
  dirty = true;
  redraw = true;
  color = 0;
  width = 1;
  revealed = false;
  choices = [];
  $("guess").value = "";
  note("");
}
function setup(localSlots) {
  resetShow();
  slots = localSlots;
  ref = new Referee(slots, local());
  if (s && ref) {
    for (const key of ["mode", "pack", "seconds", "cycles", "forgiving"]) ref.s[key] = s[key] ?? ref.s[key];
    if (local()) ref.s.mode = "spoken";
  }
  s = ref.s;
  finished = false;
  newPaper();
  render();
  sync();
}
function setupScreen() {
  const coop = slots.length < 4;
  const good = validTeams(s.groups, slots);
  text(
    "team-hint",
    coop
      ? "Play together to beat a shared score. Teams unlock at four players."
      : host()
        ? "Tap a player’s arrow to change sides. Everyone will get a turn."
        : "The host can shuffle or move players.",
  );
  show("guess-mode", !local());
  show("spelling", !local() && s.mode !== "spoken");
  show("mode-tip", s.mode === "spoken");
  text(
    "mode-tip",
    local()
      ? "Pass the device to the artist. Call out guesses and let the artist tap when you get it."
      : "Play together or on a call. Call out guesses while the artist draws and awards points. Each device shows the sketch. Keep the artist’s clues off screen share.",
  );
  $("forgiving").checked = !!s.forgiving;
  $("forgiving").disabled = !host();
  show("add", local());
  $("add").disabled = slots.length === 12;
  show("shuffle", host() && !coop);
  $("settings")
    .querySelectorAll("select")
    .forEach((el) => {
      el.disabled = !host();
      el.value = s[el.id] ?? el.options[0].value;
    });
  $("groups").replaceChildren();
  s.groups.forEach((group, i) => {
    if (coop && i === 1) return;
    const block = node("div", "");
    block.append(node("h3", team(i)));
    for (const id of group) {
      const member = node("div", "", "member");
      if (local()) {
        const field = node("input", "");
        field.placeholder = "Player " + (id + 1);
        field.value = names.get(id) || "";
        field.maxLength = 24;
        field.autocomplete = "off";
        field.setAttribute("aria-label", field.placeholder);
        field.oninput = () => {
          const value = nickname(field.value);
          field.setCustomValidity(value === null ? "Choose a short name with letters or numbers." : "");
          if (value !== null) names.set(id, value);
        };
        member.append(field);
        if (slots.length > 2) {
          const remove = button("×", () => {
            names.delete(id);
            changeLocal(slots.filter((x) => x !== id));
          });
          remove.setAttribute("aria-label", "Remove " + name(id));
          member.append(remove);
        }
      } else member.append(node("b", name(id) + (id === me() ? " · You" : "")));
      if (host() && !coop) {
        const move = button(i ? "←" : "→", () => {
          group.splice(group.indexOf(id), 1);
          s.groups[1 - i].push(id);
          render();
          sync();
        });
        move.setAttribute("aria-label", "Move " + name(id) + " to " + teams[1 - i]);
        member.append(move);
      }
      block.append(member);
    }
    $("groups").append(block);
  });
  text(
    "plan",
    !good
      ? "Each team needs at least two players."
      : total(s) +
          " turns · " +
          (coop ? "Goal of " + goal(s) + " points" : "Equal turns for each team") +
          (host() ? "" : " · Waiting for host"),
  );
  show("begin", host());
  $("begin").disabled = !good || !!paused;
}
function changeLocal(next) {
  slots = next;
  ref.slots = slots;
  if (slots.length < 4 || !s.groups[1].length) s.groups = split(slots);
  else {
    s.groups = s.groups.map((g) => g.filter((id) => slots.includes(id)));
    for (const id of slots)
      if (!s.groups.flat().includes(id)) s.groups[Number(s.groups[0].length > s.groups[1].length)].push(id);
  }
  render();
}
$("add").onclick = () =>
  changeLocal([...slots, Array.from({ length: 12 }, (_, i) => i).find((i) => !slots.includes(i))]);
$("shuffle").onclick = () => {
  const before = s.groups[0].slice();
  for (let i = 0; i < 8; i++) {
    s.groups = split(slots);
    if (!before.every((id) => s.groups[0].includes(id))) break;
  }
  render();
  sync();
};
$("forgiving").onchange = () => {
  s.forgiving = $("forgiving").checked;
  sync();
};
for (const k of ["cycles", "seconds", "mode", "pack"])
  $(k).onchange = () => {
    s[k] = k === "mode" || k === "pack" ? $(k).value : Number($(k).value);
    render();
    sync();
  };
$("begin").onclick = () => {
  for (const input of $("groups").querySelectorAll("input")) if (!input.reportValidity()) return;
  if (ref.start()) transition();
};
function pickScreen() {
  const id = artist(s);
  text("artist", local() ? "Pass to " + name(id) : mine() ? "Your turn to draw" : name(id) + " is choosing");
  text(
    "private",
    !mine()
      ? s.groups[1].length && side(s, me()) !== guessing(s)
        ? "Watch closely. Your team can steal if time runs out."
        : s.mode === "spoken"
          ? "Get ready to shout out guesses!"
          : "Get ready to guess the sketch."
      : revealed
        ? "Pick one. The clock starts when you tap."
        : "Keep the screen to yourself.",
  );
  show("peek", mine() && !revealed);
  $("peek").disabled = choices.length !== 2 || !!paused;
  show("cards", mine() && revealed);
  $("cards").replaceChildren();
  if (mine() && revealed)
    choices.forEach((choice, i) => {
      const p = deck[choice],
        b = button(p.word, () => send("pick", i));
      b.append(node("small", (s.pack === "mix" ? p.category + " · " : "") + p.points + " pts"));
      $("cards").append(b);
    });
}
$("peek").onclick = () => {
  revealed = true;
  pickScreen();
};
function timer() {
  text("timer", s.left > 0 ? Math.ceil(s.left) + "s" : "");
  $("timer").classList.toggle("urgent", s.left <= 10);
}
function render() {
  if (!s) return;
  const before = s.phase === "setup",
    pick = s.phase === "pick",
    steal = s.phase === "steal",
    draw = s.phase === "draw",
    done = s.phase === "done",
    live = draw || steal;
  show("home", false);
  show("setup", before);
  show("play", !before && !done);
  show("summary", done && local());
  show("save-sketch", false);
  $("live").classList.toggle("scored", s.phase === "reveal" && s.won >= 0);
  if (done) {
    show("live", false);
    if (local()) text("final", outcome());
    return;
  }
  show("reset", local() && !before && !done);
  if (before) {
    setupScreen();
    return;
  }
  const active = guessing(s);
  $("scoreboard").replaceChildren(
    ...s.groups.flatMap((g, i) => {
      if (!g.length) return [];
      const card = node("div", team(i), active === i && live ? "active" : "");
      if (online && g.includes(me()) && s.groups[1].length) {
        card.classList.add("my-team");
        card.setAttribute("aria-label", "Your team, " + team(i) + ", " + s.score[i] + " points");
      }
      card.append(node("strong", s.score[i] + (s.groups[1].length ? "" : " / " + goal(s))));
      return [card];
    }),
  );
  text("counter", "Turn " + (s.index + 1) + " of " + total(s) + (steal ? " · Last Splash" : ""));
  timer();
  show("pick", pick);
  show("live", !pick);
  if (pick) {
    pickScreen();
    return;
  }
  $("cards").replaceChildren();
  const spoken = s.mode === "spoken";
  const guess = !local() && canGuess(s, me());
  const own = drawing();
  const p = deck[choices[s.points - 2]];
  text(
    "task",
    !live
      ? s.word
      : steal
        ? "Last Splash!"
        : own && p && !local()
          ? "Draw " + p.word
          : name(artist(s)) + " is drawing",
  );
  text(
    "sub",
    !live
      ? s.won < 0
        ? "Time’s up!"
        : (s.by === -1 ? team(s.won) : name(s.by)) +
          " scored " +
          s.award +
          (s.by === -1 ? "" : " for " + team(s.won))
      : (spoken
          ? guess
            ? "Shout it out!"
            : team(active) + " guessing aloud"
          : guess
            ? "Your guess"
            : team(active) + " guessing") +
          " · " +
          s.category +
          " · " +
          (steal ? "1 point" : s.points + " points"),
  );
  $("paper").classList.toggle("paint", own);
  show("tools", own);
  show("guess-form", guess && !spoken);
  $("guess").disabled = !!paused;
  show("ref", live && (mine() || host()));
  show("pass", draw && mine());
  text("give", steal ? "Award steal" : "They got it!");
  show("next", s.phase === "reveal" && host());
  text("next", s.index + 1 === total(s) ? "See results" : "Next turn");
  rememberSketch(s, paper, name(artist(s)));
  $("guesses").replaceChildren(...s.guesses.map(([i, t]) => node("span", name(i) + " · " + t)));
  updateTools();
}
function outcome() {
  const w = winner(s);
  return !s.groups[1].length
    ? w === 0
      ? "Goal reached!"
      : "So close!"
    : w === -1
      ? "Shared win!"
      : team(w) + " win!";
}
function finish() {
  if (finished || s.phase !== "done") return;
  finished = true;
  if (!online) return celebrate(s, false, name);
  const win = winner(s),
    summary = s.groups[1].length
      ? teams[0] + " " + s.score[0] + " · " + teams[1] + " " + s.score[1]
      : "Together · " + s.score[0] + " / " + goal(s);
  online.result(outcome(), summary, win === -1 ? "draw" : s.groups[win].includes(me()) ? "win" : "loss");
  celebrate(s, true, name);
}
function secret() {
  if (!ref || !["pick", "draw"].includes(s.phase)) return;
  if (mine()) choices = ref.choices;
  else online.net.privateState(artist(s), [s.index, ...ref.choices]);
}
function sync() {
  if (!online || !ref || paused) return;
  online.net.state(s);
  changed = false;
  if (["draw", "steal", "reveal"].includes(s.phase)) {
    online.net.publish(encodePaper(paper, online.net.round, s.index));
    dirty = false;
  }
  secret();
}
function transition() {
  lastTick = performance.now();
  if (s.phase === "pick") newPaper();
  window.scrollTo(0, 0);
  if (["reveal", "done", "steal"].includes(s.phase)) $("guess").blur();
  if (s.phase !== "draw") {
    buffer = [];
    pointer = null;
  }
  note("");
  secretLocal();
  render();
  sync();
  finish();
}
function secretLocal() {
  if (mine() && ref) choices = ref.choices || [];
}
function input(slot, cmd) {
  if (!ref || paused || !Array.isArray(cmd) || cmd.length !== 3 || cmd[0] !== s.index) return;
  if (cmd[1] === "ink") {
    if (drawingFor(slot) && paper.apply(cmd[2])) dirty = redraw = true;
    return;
  }
  const phase = s.phase;
  if (!ref.act(slot, cmd)) return;
  if (phase === s.phase) changed = true;
  else transition();
}
function drawingFor(slot) {
  return s.phase === "draw" && artist(s) === slot;
}
function send(type, data = 0) {
  if (paused) return;
  const cmd = [s.index, type, data];
  if (ref) input(local() ? artist(s) : me(), cmd);
  else online.net.input(cmd);
}
$("guess-form").onsubmit = (e) => {
  e.preventDefault();
  const value = cleanGuess($("guess").value);
  if (!value) return note("Try a word or short phrase without punctuation.");
  note("");
  send("guess", value);
  $("guess").value = "";
  $("guess").focus();
};
$("give").onclick = () => {
  flush();
  send("give", s.phase);
};
$("pass").onclick = () => {
  flush();
  send("pass");
};
$("next").onclick = () => send("next");
$("again").onclick = () => setup(slots);
$("reset").onclick = () => {
  if (confirm("End this game and pick teams again?")) setup(slots);
};

function updateTools() {
  [...$("colors").children].forEach((el, i) => el.setAttribute("aria-pressed", String(i === color)));
  document.querySelectorAll(".size").forEach((el, i) => el.setAttribute("aria-pressed", String(i === width)));
  $("undo").disabled = $("clear").disabled = !paper.count;
}
palette.forEach((_, i) => {
  const title = ["Ink", "Red", "Orange", "Yellow", "Green", "Blue", "Purple", "Eraser"][i];
  const b = button(i === 7 ? "◇" : "", () => {
    color = i;
    updateTools();
  });
  b.className = "c" + i;
  b.title = title;
  b.setAttribute("aria-label", title);
  $("colors").append(b);
});
["Fine", "Medium", "Broad"].forEach((t, i) => {
  const b = button("●", () => {
    width = i;
    updateTools();
  });
  b.className = "size";
  b.setAttribute("aria-label", t);
  $("brushes").insertBefore(b, $("undo"));
});
function mark(batch) {
  if (!drawing() || !paper.apply(batch)) return note("Paper full. Undo or clear to keep drawing.");
  if (!ref) online.net.input([s.index, "ink", batch]);
  dirty = redraw = true;
  updateTools();
  note("");
}
function flush() {
  if (buffer.length > 1 && drawing()) mark(buffer);
  buffer = pointer === null ? [] : [-1];
}
$("undo").onclick = () => {
  flush();
  mark([-2]);
};
$("clear").onclick = () => {
  if (confirm("Clear this drawing?")) {
    flush();
    mark([-3]);
  }
};
const canvas = $("paper");
function point(e) {
  if (pointer !== e.pointerId || !drawing()) return;
  const r = canvas.getBoundingClientRect();
  const x = Math.max(0, Math.min(W - 1, Math.floor((W * (e.clientX - r.left)) / r.width)));
  const y = Math.max(0, Math.min(H - 1, Math.floor((H * (e.clientY - r.top)) / r.height)));
  const prev = buffer.at(-1);
  if (buffer.length > 1 && Math.hypot(x - (prev % W), y - Math.floor(prev / W)) < 2) return;
  buffer.push(y * W + x);
  if (buffer.length > 96) flush();
}
canvas.onpointerdown = (e) => {
  if (!drawing() || !e.isPrimary || pointer !== null || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  pointer = e.pointerId;
  buffer = [width * 8 + color];
  point(e);
};
canvas.onpointermove = point;
function interruptStroke() {
  if (pointer === null) return;
  pointer = null;
  flush();
}
canvas.addEventListener("playcancel", interruptStroke);
window.addEventListener("resize", interruptStroke);
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    (e) => {
      if (pointer !== e.pointerId) return;
      if (e.type === "pointerup") point(e);
      interruptStroke();
    };
let lastSend = 0,
  lastFrame = 0;
function animate(now) {
  if (!s || finished || paused) return;
  if (buffer.length > 1 && (ref || now - lastSend >= 34)) {
    flush();
    lastSend = now;
  }
  if (redraw) {
    paper.draw(ctx);
    redraw = false;
    updateTools();
  }
  if (ref && online && dirty && s.phase === "draw" && now - lastFrame >= 100) {
    online.net.publish(encodePaper(paper, online.net.round, s.index));
    dirty = false;
    lastFrame = now;
  }
}
function loop(now) {
  animate(now);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
setInterval(() => {
  const now = performance.now(),
    dt = (now - lastTick) / 1000;
  lastTick = now;
  if (!ref || paused || finished) return;
  const prev = s.phase,
    sec = Math.ceil(s.left);
  ref.tick(dt);
  if (prev !== s.phase) return transition();
  if (changed || Math.ceil(s.left) !== sec) {
    if (changed) render();
    else timer();
    online?.net.state(s);
    changed = false;
  }
}, 125);

function pause(reason) {
  paused = reason;
  note(reason);
  pointer = null;
  buffer = [];
  lastTick = performance.now();
  if (s) render();
}
function receive(next) {
  if (!validState(next, slots)) return;
  if (next.phase === "setup") resetShow();
  if (s?.index !== next.index || next.phase === "setup") newPaper();
  if (s?.phase !== next.phase) {
    $("guess").blur();
    window.scrollTo(0, 0);
  }
  const rebuild =
    !s ||
    s.phase !== next.phase ||
    s.index !== next.index ||
    next.phase === "setup" ||
    JSON.stringify(s.guesses) !== JSON.stringify(next.guesses);
  s = next;
  if (rebuild) render();
  else timer();
  finish();
}
$("help").onclick = () => $("guide").showModal();
$("close").onclick = () => $("guide").close();
$("local").onclick = () => setup([0, 1, 2, 3]);
const enabled = isRoomOrigin(location.origin);
show("room-actions", enabled);
const action = enabled && /^\?room=(host|join)$/.exec(location.search)?.[1];
if (action) {
  show("home", false);
  const { openLobby } = await import("../../arcade/rooms/lobby.mjs?v=stable-batch-1");
  openLobby(action, {
    slug: "squigglekin",
    version: "1.0.0",
    maxPlayers: 12,
    startLabel: "Set up teams",
    checkpoint(){return {s,choices:ref?.choices,answer:ref?.answer,deck:ref?.deal?.checkpoint?.(),paper:paper.lines}},
    start(self, players, net, leave, result, checkpoint) {
      slots = players.map((p) => p.slot);
      online = { slot: self.slot, net, result };
      paused = "";
      note("");
      finished = false;
      $("back").textContent = "Leave";
      $("back").onclick = (e) => {
        e.preventDefault();
        if (confirm(self.slot === 0 ? "Close the room for everyone?" : "Leave the game?")) leave();
      };
      newPaper();
      if (self.slot === 0) {
        if(!checkpoint)setup(slots);
        else{
          ref=new Referee(slots);
          if(!validState(checkpoint.s,slots))throw new Error("Invalid drawing checkpoint");
          ref.s=checkpoint.s;s=ref.s;ref.choices=checkpoint.choices;ref.answer=checkpoint.answer;
          ref.deal=deal(Math.random,s.pack,checkpoint.deck);
          paper=new Paper();
          for(const line of checkpoint.paper||[])for(let i=1;i<line.length;i+=120){
            if(!paper.apply([i===1?line[0]:-1,...line.slice(i,i+120)]))throw new Error("Invalid drawing checkpoint");
          }
          redraw=true;render();sync();
        }
      }
      else {
        s = null;
        show("play", false);
        show("setup", false);
        note("Waiting for the host…");
      }
    },
    state(value) {
      note(paused);
      receive(value);
    },
    privateState(data) {
      if (
        !s ||
        !mine() ||
        !Array.isArray(data) ||
        data.length !== 3 ||
        data[0] !== s.index ||
        !data.slice(1).every((n, i) => Number.isInteger(n) && deck[n]?.points === i + 2)
      )
        return;
      choices = data.slice(1);
      render();
    },
    frame(data) {
      if (!s || (!paused && drawing() && paper.count)) return;
      const p = decodePaper(data, online.net.round, s.index);
      if (p) {
        paper = p;
        rememberSketch(s, paper, name(artist(s)));
        redraw = true;
      }
    },
    names() {
      if (s) render();
    },
    input,
    sync,
    wait(reason) {
      pause(reason);
      if (!ref && s?.phase === "draw") {
        paper = new Paper();
        redraw = true;
      }
    },
    roster(players, reason) {
      const ids = players.map((p) => p.slot);
      if (ids.length !== slots.length && !finished) {
        slots = ids;
        if (ids.length < 2) return pause("Everyone else has left. Leave to open a new room.");
        if (ref) setup(ids);
        else {
          s = null;
          show("play", false);
          show("setup", false);
        }
      }
      pause(reason);
      if (ref && !paused) sync();
    },
    stop() {
      resetShow();
      s = null;
      ref = null;
      finished = true;
      pointer = null;
      buffer = [];
      if ($("guide").open) $("guide").close();
    },
  });
}
