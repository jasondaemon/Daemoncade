import { Showdown, roundsFor, validConfig, dailyConfig, colors, modes, events } from "./showdown.js?v=14";
import { snapshot, applySnapshot, restoreRun, saveRun } from "./wire.js?v=14";
import { MetroRenderer } from "./renderer.js?v=party14";
import { GameAudio } from "./audio.js?v=release48";
import { MusicPlayer } from "./music.js?v=music41";
import { RunClock, readJSON, writeStorage } from "../runtime.js?v=foundation1";
import { adaptive } from "./mobile.js?v=14";
import { openLobby } from "../../../arcade/rooms/lobby.mjs?v=room-batch-2";

const $ = (id) => document.getElementById(id),
  text = (id, value) => ($(id).textContent = value),
  show = (id, on) => ($(id).hidden = !on);
const params = new URLSearchParams(location.search),
  action = params.get("room"),
  daily = !action && params.has("daily"),
  online = ["host", "join"].includes(action);
const prefs = readJSON("sinkhole.metro.preferences.v1", {}) || {},
  mobile = matchMedia("(pointer:coarse)").matches;
const keys = new Set(),
  axis = { x: 0, y: 0 },
  surface = $("world"),
  audio = new GameAudio(),
  music = new MusicPlayer(),
  clock = new RunClock();
let sound = prefs.sound !== false,
  game,
  renderer,
  pointer = null,
  raf = 0;
const settings = ["mode", "seconds", "worldPick", "difficulty", "predator", "bots", "events"];
const hex = (i) => "#" + colors[i].toString(16);
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const neutral = { x: 0, y: 0 };
function clear() {
  keys.clear();
  axis.x = axis.y = 0;
  show("stick", false);
  const id = pointer?.id;
  pointer = null;
  if (id != null && surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
}
function input() {
  return {
    x: Math.max(
      -1,
      Math.min(
        1,
        axis.x +
          Number(keys.has("d") || keys.has("arrowright")) -
          Number(keys.has("a") || keys.has("arrowleft")),
      ),
    ),
    y: Math.max(
      -1,
      Math.min(
        1,
        axis.y +
          Number(keys.has("s") || keys.has("arrowdown")) -
          Number(keys.has("w") || keys.has("arrowup")),
      ),
    ),
  };
}
function play() {
  if (sound && !document.hidden) {
    audio.unlock();
    if (prefs.music !== false) music.start(true);
  }
}
function silence() {
  audio.suspend();
  music.pause();
}
function screens(id) {
  for (const panel of ["grid", "break", "hud", "result"]) show(panel, panel === id);
  clear();
  if (id !== "hud") silence();
}
const stageFor = (a) => (a.player.radius > 4 ? "building" : a.player.radius > 2 ? "car" : "cone");
function format(n) {
  return Math.round(n).toLocaleString();
}
function randomTeams() {
  const teams = [0, 0, 1, 1];
  for (let i = 3; i; i--) {
    let j = seed() % (i + 1);
    [teams[i], teams[j]] = [teams[j], teams[i]];
  }
  return teams;
}
const localExit = () => location.replace("./");
class Match {
  constructor(self, players, net, leave, finish, saved) {
    this.host = self.role === "host";
    this.slot = self.slot;
    this.players = players;
    this.net = net;
    this.leave = leave;
    this.finish = finish;
    this.phase = "grid";
    this.msg = "";
    this.inputs = [];
    this.ready = new Set();
    this.loaded = new Set();
    this.slots = players.map((p) => p.slot);
    this.me = this.slots.indexOf(this.slot);
    this.pauseBy = -1;
    this.until = 0;
    this.last = 0;
    this.cfg = daily
      ? dailyConfig()
      : { ...dailyConfig(), mode: "solo", world: "metro", seed: seed(), seconds: 120, teams: randomTeams() };
    screens(null);
    if (this.host) {
      if (saved && this.valid(saved.state)) {
        this.applyBase(saved.state);
        if (saved.run) {
          this.pauseBy = 0;
          this.load(saved.run);
          return;
        }
      }
      this.grid();
      this.sync();
    }
  }
  get count() {
    return this.cfg.bots || this.cfg.mode === "team" ? 4 : this.slots.length;
  }
  human(i) {
    return this.players.some((p) => p.slot === this.slots[i]);
  }
  name(i) {
    return this.human(i)
      ? online
        ? this.net.display(this.slots[i])
        : "You"
      : ["Tide", "Moss", "Ember", "Plum"][i] + " · CPU";
  }
  label(i) {
    return (this.cfg.mode === "team" ? (this.cfg.teams[i] ? "B · " : "A · ") : "") + this.name(i);
  }
  all(set) {
    return this.slots.every((slot, i) => !this.human(i) || set.has(i));
  }
  grid() {
    if (this.phase !== "grid" || this.me < 0) return;
    screens("grid");
    const c = this.cfg,
      team = c.mode === "team",
      coop = c.mode === "coop";
    text(
      "kicker",
      daily
        ? "Daily challenge · " + c.seed
        : online
          ? "Private arena · " + (this.host ? "Host" : "Guest")
          : "Local arena · Practice",
    );
    text("heading", modes[c.mode]);
    text(
      "rules",
      (coop
        ? "Clear every district together before time runs out. Each pickup grows the whole team."
        : team
          ? "Two teams of two. Highest combined score wins. Landmarks give both partners 500 extra points."
          : "Highest score wins. Chain pickups within two seconds to earn up to 1.8×.") +
        (c.predator
          ? " At 40% larger, swallow opponents for 12% of their score. They return protected for five seconds."
          : ""),
    );
    for (const id of settings) {
      const e = $(id),
        v = c[id === "worldPick" ? "world" : id];
      if (e.type === "checkbox") e.checked = v;
      else e.value = v;
      e.disabled = !this.host || daily || (id === "bots" && (team || (!online && !coop)));
    }
    show("hunt", !coop);
    show("shuffle", team && this.host);
    show("setup", !daily);
    $("roster").replaceChildren();
    for (let i = 0; i < this.count; i++) {
      const change = team && this.host,
        b = document.createElement(change ? "button" : "span");
      b.className = "row";
      b.style.color = hex(i);
      b.textContent =
        this.label(i) + (this.me === i && online ? " (you)" : "") + (this.ready.has(i) ? " ✓" : "");
      if (change) b.setAttribute("aria-pressed", String(i === this.swap));
      if (change)
        b.onclick = () => {
          const j = this.swap;
          if (j == null || c.teams[i] === c.teams[j]) {
            this.swap = i === j ? null : i;
            this.grid();
            return;
          }
          [c.teams[i], c.teams[j]] = [c.teams[j], c.teams[i]];
          this.swap = null;
          this.changed();
        };
      $("roster").append(b);
    }
    text(
      "tip",
      this.msg ||
        (daily
          ? "90 seconds · " +
            (c.world === "metro" ? "Metro" : "Basecamp") +
            " · Same layout all day · Best " +
            format(this.record().daily?.[c.seed] || 0)
          : team && this.host
            ? "Tap one player from each team to swap their places."
            : coop
              ? "Clear " +
                (roundsFor(c, this.count) === 2 ? "two districts" : "one district") +
                ". Share growth. Meteors and emergency vehicles are optional."
              : "Drag anywhere to steer · WASD or arrows"),
    );
    const wait = online && this.host && this.slots.some((_, i) => i && this.human(i) && !this.ready.has(i));
    text(
      "go",
      this.host
        ? wait
          ? "Waiting for players"
          : "Start match"
        : this.ready.has(this.me)
          ? "Cancel ready"
          : "Ready",
    );
    $("go").disabled = !!(wait || this.msg);
  }
  changed() {
    this.ready.clear();
    this.grid();
    this.sync();
  }
  configure(id) {
    if (!this.host || daily || this.phase !== "grid") return;
    const c = this.cfg;
    c.mode = $("mode").value;
    c.world = $("worldPick").value;
    c.seconds = Number($("seconds").value);
    c.difficulty = $("difficulty").value;
    c.events = $("events").checked;
    c.predator = c.mode !== "coop" && $("predator").checked;
    c.bots = c.mode === "team" || (!online && c.mode !== "coop") || $("bots").checked;
    this.swap = null;
    if (id === "shuffle") c.teams = randomTeams();
    this.changed();
  }
  go() {
    if (this.phase !== "grid" || this.msg || $("go").disabled) return;
    if (sound) audio.unlock();
    if (!this.host) return this.net.input(["ready", !this.ready.has(this.me)]);
    if (!this.slots.every((_, i) => !i || !this.human(i) || this.ready.has(i))) return;
    this.load();
  }
  async load(saved) {
    this.phase = "loading";
    this.loaded.clear();
    this.run = new Showdown(this.cfg, this.slots.length);
    if (saved) restoreRun(this.run, saved);
    this.view = this.run.focus(this.me);
    this.sync();
    this.holdUI();
    try {
      renderer ??= new MetroRenderer(surface);
      renderer.quality(!!prefs.low);
      await renderer.load(this.view);
      if (game !== this) return;
      renderer.setRim(colors[this.me], readJSON("sinkhole.arena.rim", "plain"));
      this.view.rivals.forEach((a, i) => {
        const m = renderer.rivalWells[i].children[2].material;
        m.color.setHex(a.color);
        m.emissive.setHex(a.color);
      });
      this.localReady = true;
      renderer.render(this.view, 0);
      this.loaded.add(this.me);
      if (this.host) this.begin();
      else {
        this.net.input(["loaded"]);
        if (this.pending) this.receive(this.pending);
      }
    } catch (e) {
      console.error(e);
      this.failed = true;
      this.holdUI();
    }
  }
  begin() {
    if (!this.host || this.msg || this.phase !== "loading" || !this.all(this.loaded)) return;
    if (this.run.done) {
      this.phase = "final";
      this.sync();
      this.results();
      return;
    }
    this.phase = "play";
    this.until = 3;
    this.updateScreen();
    this.sync();
  }
  holdUI() {
    screens("break");
    const loading = this.phase === "loading";
    text(
      "reason",
      this.failed
        ? "Could not load district"
        : loading
          ? "Preparing district"
          : this.msg
            ? "Reconnecting"
            : "Paused",
    );
    text(
      "status",
      this.failed
        ? "Check your connection and retry."
        : this.msg ||
            (loading
              ? "Waiting for everyone to load…"
              : !online
                ? "Your arena is waiting."
                : this.pauseBy >= 0
                  ? this.name(this.pauseBy) + " paused the match. The host or that player can resume."
                  : ""),
    );
    text("resume", this.failed ? "Retry" : "Resume");
    $("resume").disabled =
      !this.failed && (loading || !!this.msg || (!this.host && this.pauseBy !== this.me));
    text("sound", sound ? "Sound on" : "Sound off");
  }
  updateScreen() {
    if (this.phase !== "play" || !this.localReady) return;
    if (this.pauseBy >= 0 || this.msg) {
      this.holdUI();
      return;
    }
    if (document.hidden) {
      this.pause(true);
      return;
    }
    if (!$("hud").hidden) {
      this.schedule();
      return;
    }
    screens("hud");
    clock.reset();
    this.prev = 0;
    this.hudAt = 0;
    this.prevScore = this.run.actors[this.me].score;
    this.pace = adaptive(renderer, prefs.auto ? {} : prefs);
    play();
    this.tags();
    this.schedule();
  }
  tags() {
    $("tags").replaceChildren(
      ...this.view.rivals.map((a) => {
        const tag = document.createElement("span");
        tag.style.color = hex(a.seat);
        tag.textContent = this.label(a.seat);
        return tag;
      }),
    );
  }
  pause(on) {
    clear();
    if (this.phase !== "play") return;
    if (this.host) this.command(this.slot, ["pause", on]);
    else if (on !== this.pauseBy >= 0) this.net.input(["pause", on]);
  }
  command(slot, cmd) {
    const i = this.slots.indexOf(slot);
    if (i < 0 || !Array.isArray(cmd) || !this.human(i)) return;
    const [op, x, y] = cmd;
    if (
      op === "drive" &&
      this.phase === "play" &&
      this.pauseBy < 0 &&
      [x, y].every((v) => Number.isFinite(v) && Math.abs(v) <= 1)
    ) {
      this.inputs[i] = { x, y, time: performance.now() };
      return;
    }
    if (op === "loaded" && this.phase === "loading") {
      this.loaded.add(i);
      this.begin();
      return;
    }
    if (op === "ready" && this.phase === "grid" && typeof x === "boolean" && this.ready.has(i) !== x) {
      if (x) this.ready.add(i);
      else this.ready.delete(i);
      this.grid();
      this.sync();
    }
    if (
      op === "pause" &&
      this.phase === "play" &&
      typeof x === "boolean" &&
      x !== this.pauseBy >= 0 &&
      (x || !i || i === this.pauseBy) &&
      !this.msg
    ) {
      this.pauseBy = x ? i : -1;
      this.inputs = [];
      if (!x) this.until = 2;
      this.updateScreen();
      this.sync();
    }
  }
  roster(players, msg) {
    this.players = players;
    this.msg = msg;
    if (this.phase === "grid") this.grid();
    if (this.phase === "play") {
      if (msg && this.host) this.pauseBy = 0;
      this.updateScreen();
    }
    if (this.phase === "loading") {
      if (!this.host && this.localReady && !msg) this.net.input(["loaded"]);
      this.begin();
    }
    this.sync();
  }
  packet() {
    return {
      cfg: this.cfg,
      slots: this.slots,
      phase: this.phase,
      ready: [...this.ready],
      pause: this.pauseBy,
      until: this.until,
      data: ["play", "final"].includes(this.phase) ? snapshot(this.run) : null,
    };
  }
  sync() {
    if (!this.host || !online || this.queued) return;
    const wait = this.last + 49 - performance.now();
    if (wait > 0) {
      this.queued = setTimeout(() => {
        this.queued = 0;
        if (game === this) this.sync();
      }, wait);
      return;
    }
    this.last = performance.now();
    this.net.state(this.packet());
  }
  valid(p) {
    return (
      p &&
      validConfig(p.cfg) &&
      Array.isArray(p.slots) &&
      p.slots.length >= 2 &&
      p.slots.length <= 4 &&
      p.slots[0] === 0 &&
      new Set(p.slots).size === p.slots.length &&
      p.slots.includes(this.slot) &&
      p.slots.every((i) => Number.isInteger(i) && i >= 0 && i < 4) &&
      ["grid", "loading", "play", "final"].includes(p.phase) &&
      Array.isArray(p.ready) &&
      p.ready.length <= 4 &&
      p.ready.every(Number.isInteger) &&
      Number.isInteger(p.pause) &&
      p.pause >= -1 &&
      p.pause < 4 &&
      Number.isFinite(p.until) &&
      Math.abs(p.until) <= 4
    );
  }
  applyBase(p) {
    this.cfg = p.cfg;
    this.slots = p.slots;
    this.me = this.slots.indexOf(this.slot);
    this.ready = new Set(p.ready);
    this.pauseBy = p.pause;
    this.until = p.until;
  }
  receive(p) {
    if (!this.valid(p) || (this.phase !== "grid" && p.slots.join() !== this.slots.join())) return;
    if (this.phase === "grid") {
      this.applyBase(p);
      if (p.phase === "grid") {
        this.grid();
        return;
      }
      this.load();
    }
    if (p.phase === "grid" || this.phase === "final") return;
    if (!this.localReady) {
      this.pending = p;
      return;
    }
    if (p.phase === "loading") {
      this.net.input(["loaded"]);
      return;
    }
    if (!applySnapshot(this.run, p.data)) return;
    this.pauseBy = p.pause;
    this.until = p.until;
    this.phase = p.phase;
    this.receivedAt = performance.now();
    if (p.phase === "final") this.results();
    else this.updateScreen();
  }
  schedule() {
    if (!raf)
      raf = requestAnimationFrame((now) => {
        raf = 0;
        if (game === this) this.frame(now);
      });
  }
  frame(now) {
    if (this.phase !== "play" || this.pauseBy >= 0 || this.msg || !this.localReady) return;
    if (document.hidden) {
      this.pause(true);
      return;
    }
    const r = this.run,
      dt = Math.min(0.1, (now - (this.prev || now)) / 1000);
    this.prev = now;
    if (this.host) {
      const directions = r.actors.map((a, i) =>
        !i
          ? input()
          : !this.human(i)
            ? null
            : now - (this.inputs[i]?.time ?? -1000) < 300
              ? this.inputs[i]
              : neutral,
      );
      if (
        !clock.advance(now, (step) => {
          if (this.until > 0) this.until = Math.max(0, this.until - step);
          else r.step(step, directions);
          return !r.done;
        })
      ) {
        if (this.until <= 0) {
          this.pause(true);
          return;
        }
        clock.rebase();
      }
      if (r.done) {
        this.phase = "final";
        this.sync();
        this.results();
        return;
      }
      this.sync();
    } else {
      const cmd = input();
      if (now - this.last >= 49) {
        this.last = now;
        this.net.input(["drive", cmd.x, cmd.y]);
      }
      for (const a of r.actors) {
        const g = a.goal,
          p = a.player;
        if (!g) continue;
        const time = this.until > 0 ? 0 : Math.max(0, Math.min(0.12, (now - this.receivedAt) / 1000));
        const f = 1 - Math.exp(-dt * 23);
        for (const k of ["x", "z"]) {
          const speed = g["v" + k],
            offset =
              a.seat === this.me && !a.out && time > 0
                ? (cmd[k === "x" ? "x" : "y"] * 11 - speed) * 0.035
                : 0;
          p[k] += (g[k] + speed * time + offset - p[k]) * f;
          p["v" + k] = speed;
        }
        p.radius += (g.radius - p.radius) * f;
      }
    }
    if (this.pace(now) !== null) {
      renderer.render(this.view, Math.min(0.1, (now - (this.drawAt || now)) / 1000));
      this.drawAt = now;
      if (now >= this.hudAt) {
        this.hudAt = now + 80;
        this.paint();
      }
    }
    this.schedule();
  }
  paint() {
    const r = this.run,
      a = r.actors[this.me],
      rows = r.standings(),
      coop = this.cfg.mode === "coop",
      team = this.cfg.mode === "team";
    const left = Math.ceil(r.duration - r.time),
      rank = 1 + rows.filter((row) => row.score > rows.find((x) => x.i === this.me).score).length;
    const ahead = rows.find((row) => row.i !== this.me);
    text(
      "leader",
      coop
        ? format(rows.reduce((s, row) => s + row.points, 0)) + " team pts"
        : team
          ? this.name(this.me) + " · " + format(a.score)
          : ahead
            ? this.name(ahead.i) + " · " + format(ahead.points)
            : "",
    );
    text(
      "title",
      coop
        ? "Clear " + r.wave + " / " + r.rounds
        : team
          ? "Team " + (a.team ? "B" : "A")
          : "Rank " + rank + " / " + rows.length,
    );
    text("clock", Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0"));
    const gap = rows[0].score - rows.find((x) => x.i === this.me).score;
    text(
      "rank",
      coop
        ? (r.remaining ?? r.total) + " left · " + format(a.score)
        : team
          ? "A " +
            format(rows.find((x) => r.actors[x.i].team === 0).score) +
            " · B " +
            format(rows.find((x) => r.actors[x.i].team === 1).score)
          : format(a.score) + " pts" + (gap ? " · " + format(gap) + " behind" : " · Leading"),
    );
    if (a.score !== this.prevScore && a.score > this.prevScore) {
      this.gain =
        "+" +
        format(a.score - this.prevScore) +
        (a.combo > 1 ? " · ×" + (1 + a.combo * 0.08).toFixed(2) : "");
      this.gainEnd = r.time + 0.65;
      if (sound) {
        if (a.combo >= 8 && this.lastChain !== a.combo) audio.cue("streak", a.combo, true);
        else audio.play({ type: stageFor(a), radius: a.player.radius }, 0, true);
        this.lastChain = a.combo;
      }
    }
    this.prevScore = a.score;
    const stage = Math.floor(a.player.radius);
    if (stage > 1 && stage > (this.stage || 1)) {
      this.gain =
        "Size " + stage + " · " + (stage >= 6 ? "Landmarks" : stage >= 4 ? "Buildings" : "Vehicles");
      this.gainEnd = r.time + 1;
    }
    this.stage = stage;
    if (r.dispatched && !this.dispatched) {
      this.gain = "Emergency convoy · gold vans";
      this.gainEnd = r.time + 2;
      this.dispatched = true;
    }
    text(
      "call",
      this.until > 0
        ? Math.ceil(this.until)
        : a.out
          ? "Returning in " + Math.ceil(a.out)
          : a.shield
            ? "Protected · " + Math.ceil(a.shield)
            : r.event >= 0 && r.time % 18 < 9
              ? events[r.event] +
                " · " +
                [
                  "Moving targets ×2",
                  "Gold targets ×2",
                  "Structures ×2",
                  "All scores ×1.5",
                  "Catch the gold",
                ][r.event]
              : this.gainEnd > r.time
                ? this.gain
                : r.event >= 0
                  ? events[r.event]
                  : r.time < 3
                    ? "Drag to steer"
                    : "",
    );
    this.view.rivals.forEach((other, i) => {
      const tag = $("tags").children[i],
        pos = renderer.screenPosition(other.player);
      tag.hidden = !pos.visible || !!other.out;
      tag.style.left = Math.min(85, Math.max(15, pos.x)) + "%";
      tag.style.top = pos.y + "%";
      tag.textContent = this.label(other.seat) + (other.shield ? " ◇" : "");
    });
    const ctx = $("map").firstElementChild.getContext("2d"),
      scale = 112 / r.limit;
    ctx.clearRect(0, 0, 240, 240);
    for (const o of r.objects)
      if (o.phase !== "consumed") {
        const size = o.gold ? 8 : o.radius >= 2.5 ? 5 : 3;
        ctx.fillStyle = o.gold ? "#ffd552" : r.eligibleFor(o, a) ? "#8aefd6" : "#55757b";
        ctx.fillRect(120 + o.x * scale - size / 2, 120 + o.z * scale - size / 2, size, size);
      }
    for (const other of r.actors)
      if (!other.out) {
        const p = other.player;
        ctx.beginPath();
        ctx.arc(120 + p.x * scale, 120 + p.z * scale, Math.max(7, p.radius * scale), 0, Math.PI * 2);
        ctx.fillStyle = hex(other.seat);
        ctx.fill();
        ctx.strokeStyle = other === a ? "white" : "#10272a";
        ctx.lineWidth = other === a ? 4 : 2;
        ctx.stroke();
      }
  }
  record() {
    return readJSON("sinkhole.arena.stats", {}) || {};
  }
  results() {
    screens("result");
    const r = this.run,
      rows = r.standings(),
      coop = this.cfg.mode === "coop",
      team = this.cfg.mode === "team",
      a = r.actors[this.me],
      result = r.outcome(this.me);
    const tied = rows.filter((x) => x.score === rows[0].score).length > (team ? 2 : 1);
    $("result").classList.toggle("victory", result === "win");
    text("emblem", result === "win" ? "★" : result === "draw" ? "◆" : "●");
    this.title = coop
      ? r.won
        ? "Total collapse!"
        : "Time’s up"
      : tied
        ? "Shared victory"
        : (team ? "Team " + (r.actors[rows[0].i].team ? "B" : "A") : this.name(rows[0].i)) + " wins!";
    this.summary = coop
      ? r.won
        ? "Everyone cleared " + r.rounds + (r.rounds === 1 ? " district" : " districts")
        : r.remaining + " objects left in district " + r.wave
      : format(rows[0].score) + " points · " + modes[this.cfg.mode];
    text("winner", this.title);
    text("summary", this.summary);
    text("result-type", daily ? "Daily challenge" : modes[this.cfg.mode]);
    $("places").replaceChildren(
      ...rows.map((row, j) => {
        const line = document.createElement("div"),
          label = document.createElement("b"),
          points = document.createElement("span");
        line.className = "row";
        label.style.color = hex(row.i);
        label.textContent = this.label(row.i) + (this.me === row.i && online ? " (you)" : "");
        points.textContent = format(row.points);
        line.append(coop || team ? "" : String(j + 1), label, points);
        return line;
      }),
    );
    const stats = this.record(),
      key = this.cfg.world;
    const first = !online || this.net.record(result);
    stats.daily ??= {};
    stats.best ??= {};
    stats.wins ??= {};
    if (first) {
      stats.played = (stats.played || 0) + 1;
      stats.items = (stats.items || 0) + a.eaten;
      stats.tags = (stats.tags || 0) + a.tags;
    }
    stats.best[key] = Math.max(stats.best[key] || 0, a.score);
    if (first && result === "win") stats.wins[key] = (stats.wins[key] || 0) + 1;
    if (daily) stats.daily[this.cfg.seed] = Math.max(a.score, stats.daily[this.cfg.seed] || 0);
    stats.chain = Math.max(stats.chain || 0, a.peakStreak || 0);
    const badges = [
      stats.chain >= 10 ? "segments" : "",
      stats.wins.metro ? "crown" : "",
      stats.wins.basecamp ? "vortex" : "",
    ].filter(Boolean);
    stats.badges = badges;
    writeStorage("sinkhole.arena.stats", JSON.stringify(stats));
    text(
      "personal",
      a.eaten +
        " swallowed · " +
        (a.peakStreak || 0) +
        " best chain · " +
        (this.cfg.predator ? a.tags + " tags · " : "") +
        "Best " +
        format(daily ? stats.daily[this.cfg.seed] : stats.best[key]) +
        (badges.length ? " · Unlocked rims " + badges.join(", ") : ""),
    );
    text("again", online ? "Rematch lobby" : "Play again");
    $("again").onclick = () => (online ? this.finish(this.title, this.summary, result) : location.reload());
  }
  stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(this.queued);
    this.phase = "closed";
    screens(null);
  }
}
surface.addEventListener("pointerdown", (e) => {
  if (pointer || e.button !== 0 || $("hud").hidden) return;
  e.preventDefault();
  surface.setPointerCapture(e.pointerId);
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
  show("stick", true);
  $("stick").style.left = e.clientX + "px";
  $("stick").style.top = e.clientY + "px";
});
surface.addEventListener("pointermove", (e) => {
  if (pointer?.id !== e.pointerId) return;
  const dx = e.clientX - pointer.x,
    dy = e.clientY - pointer.y,
    d = Math.max(Math.hypot(dx, dy), Number(prefs.steer) || 48);
  axis.x = dx / d;
  axis.y = dy / d;
  $("stick").firstElementChild.style.transform = "translate(" + axis.x * 48 + "px," + axis.y * 48 + "px)";
});
for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
  surface.addEventListener(name, (e) => {
    if (e.pointerId === pointer?.id) clear();
  });
surface.addEventListener("playcancel", () => game?.pause(true));
surface.addEventListener("renderlost", () => game?.pause(true));
window.addEventListener("resize", clear);
window.addEventListener("message", (e) => {
  if (e.source === parent && e.origin === location.origin && e.data?.type === "daemoncade:suspend")
    game?.pause(true);
});
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (e.repeat) return;
  if (k === "escape" && game?.phase === "play") game.pause(game.pauseBy < 0);
  if (
    !$("hud").hidden &&
    ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)
  ) {
    e.preventDefault();
    keys.add(k);
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
$("pause").onclick = () => game.pause(true);
$("resume").onclick = () => (game.failed ? location.reload() : game.pause(false));
$("sound").onclick = () => {
  sound = !sound;
  text("sound", sound ? "Sound on" : "Sound off");
};
$("map").onclick = () => $("map").classList.toggle("mini");
$("setup").onsubmit = (e) => e.preventDefault();
for (const id of settings) $(id).onchange = () => game.configure(id);
$("shuffle").onclick = () => game.configure("shuffle");
$("go").onclick = () => game.go();
for (const b of document.querySelectorAll(".exit"))
  b.onclick = () => {
    if (game.phase !== "play" || confirm("Leave this match?")) game.leave();
  };
if (online)
  openLobby(action, {
    slug: "sinkhole-city",
    version: "1.0.0",
    maxPlayers: 4,
    arcadePath: "../../../",
    startLabel: "Choose event",
    start(...args) {
      game = new Match(...args);
    },
    input: (slot, data) => game.command(slot, data),
    state: (data) => game.receive(data),
    sync: () => game.sync(),
    frame() {},
    roster: (players, msg) => game.roster(players, msg),
    names() {
      if (game.phase === "grid") game.grid();
      else if (game.view) game.tags();
    },
    wait(msg) {
      game.msg = msg;
      clear();
      if (game.phase === "play") {
        if (game.host) game.pauseBy = 0;
        game.holdUI();
      } else if (game.phase === "grid") game.grid();
    },
    checkpoint: () => game && { state: game.packet(), run: game.run ? saveRun(game.run) : null },
    stop: () => game?.stop(),
  });
else game = new Match({ role: "host", slot: 0 }, [{ slot: 0 }], null, localExit);
