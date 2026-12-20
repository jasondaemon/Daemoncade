import { openLobby } from "../../arcade/rooms/lobby.mjs?v=room-batch-2";
const zero = () => [0, 0, 0, 0],
  neutral = { steer: 0, throttle: 0, brake: 0 };
const parts = ["grip", "power", "speed"];
const fields =
  "x y angle vx vy speed lap nextCheckpoint checkpoint progress finished finishTime spin skidTimer oilCooldown collisionCooldown impactCooldown integrity crashed crashTimer stuckTime lane skill lapStart fastest hits wrong dnf".split(
    " ",
  );
const list = (a, n, max = 1e8) =>
  Array.isArray(a) && a.length === n && a.every((v) => Number.isFinite(v) && Math.abs(v) <= max);
const index = (i, n = 4) => Number.isInteger(i) && i >= 0 && i < n;
const valid = (p) =>
  p &&
  ["grid", "race", "pit", "final"].includes(p.phase) &&
  Array.isArray(p.slots) &&
  p.slots.length >= 2 &&
  p.slots.length <= 4 &&
  p.slots[0] === 0 &&
  p.slots.every((i) => index(i)) &&
  new Set(p.slots).size === p.slots.length &&
  ["quick", "custom", "prix"].includes(p.cfg?.mode) &&
  index(p.cfg.track, 6) &&
  [1, 3, 5, 7].includes(p.cfg.laps) &&
  typeof p.cfg.hazards === "boolean" &&
  ["normal", "hard", "easy"].includes(p.cfg.difficulty) &&
  [p.ready, p.paints, p.points, p.times, p.bank, p.collected, p.spent].every((a) => list(a, 4)) &&
  p.paints.every((i) => index(i)) &&
  new Set(p.paints).size === 4 &&
  list(p.mods, 12, 5) &&
  typeof p.paused === "boolean" &&
  (p.phase === "grid" ||
    (list(p.clock, 3) &&
      Array.isArray(p.cars) &&
      p.cars.length === 4 &&
      p.cars.every((a) => list(a, fields.length)) &&
      Array.isArray(p.order) &&
      p.order.length <= 4 &&
      p.order.every((i) => index(i)) &&
      Array.isArray(p.items) &&
      p.items.length <= 16 &&
      p.items.every((a) => list(a, 8))));
const quantize = (x) => Math.round((Number(x) || 0) * 1000) / 1000;
class RaceRoom {
  constructor(d, self, players, net, leave, finish, saved) {
    this.d = d;
    d.room = this;
    this.s = d.s;
    this.host = self.role === "host";
    this.net = net;
    this.leave = leave;
    this.finish = finish;
    this.players = players;
    this.slots = players.map((p) => p.slot);
    this.slot = self.slot;
    this.me = this.slots.indexOf(self.slot);
    this.ready = zero();
    this.spent = zero();
    this.paints = [0, 1, 2, 3];
    this.points = zero();
    this.times = zero();
    this.inputs = [];
    this.phase = "grid";
    this.s.testMode = true;
    this.s.autoTest = false;
    this.s.testResult = null;
    this.s.state = "title";
    this.s.message.setText("");
    this.paused = false;
    this.last = 0;
    this.waiting = "";
    this.warning = "";
    visible("finish", false);
    visible("settings-panel", false);
    this.s.input.keyboard.enabled = true;
    el("event").value = "quick";
    this.cfg = d.config();
    el("start").onclick = el("again").onclick = () => this.advance();
    el("menu").onclick = leave;
    put("menu", "Leave room");
    for (const id of ["event", "laps", "hazards", "difficulty", "circuit"]) el(id).disabled = !this.host;
    if (this.host && saved && valid(saved)) {
      this.receive(saved, true);
      if (this.phase === "race") this.freeze(true);
    } else if (this.host) {
      this.render();
      this.sync();
    } else visible("overlay", false);
  }
  name(i) {
    return this.human(i) ? this.net.display(this.slots[i]) : "CPU " + (i + 1);
  }
  human(i) {
    return this.players.some((p) => p.slot === this.slots[i]);
  }
  roster(players, msg) {
    this.players = players;
    this.waiting = msg;
    if (this.host) {
      if (msg) {
        this.owner = 0;
        this.freeze(true);
      }
      this.sync();
    }
    this.render();
  }
  configure(id) {
    if (id === "paint") this.send(["paint", el(id).selectedIndex]);
    else if (this.host) {
      this.cfg = this.d.config();
      this.ready = zero();
      this.render();
      this.sync();
    }
  }
  send(cmd) {
    if (this.host) this.input(this.slot, cmd);
    else this.net.input(cmd);
  }
  input(slot, cmd) {
    const i = this.slots.indexOf(slot);
    if (i < 0 || !this.human(i) || !Array.isArray(cmd)) return;
    const [op, v, a, b] = cmd;
    if (
      op === "drive" &&
      this.phase === "race" &&
      !this.paused &&
      [-1, 0, 1].includes(v) &&
      [0, 1].includes(a) &&
      [0, 1].includes(b)
    ) {
      this.inputs[i] = { at: performance.now(), steer: v, throttle: a, brake: b };
      return;
    }
    if (!["ready", "upgrade", "paint", "pause"].includes(op)) return;
    if (performance.now() < (this.nextAction?.[op]?.[i] || 0)) return;
    this.nextAction ??= Object.create(null);
    this.nextAction[op] ??= zero();
    this.nextAction[op][i] = performance.now() + 90;
    if (
      op === "pause" &&
      this.phase === "race" &&
      typeof v === "boolean" &&
      !this.waiting &&
      (v || i === 0 || i === this.owner)
    ) {
      if (v === this.paused) return;
      this.owner = i;
      this.freeze(v);
    } else if (op === "paint" && this.phase === "grid" && index(v)) {
      const j = this.paints.indexOf(v);
      if (!this.human(j) || (i === 0 && !this.ready[j])) {
        [this.paints[i], this.paints[j]] = [v, this.paints[i]];
        this.ready[i] = 0;
      }
    } else if (op === "ready" && ["grid", "pit"].includes(this.phase) && i && typeof v === "boolean")
      this.ready[i] = Number(v);
    else if (
      op === "upgrade" &&
      this.phase === "pit" &&
      parts.includes(v) &&
      !this.spent[i] &&
      this.s.playerWrenches[i] >= 2 &&
      this.s.playerUpgrades[i][v] < 5
    ) {
      this.s.playerWrenches[i] -= 2;
      this.s.playerUpgrades[i][v]++;
      this.spent[i] = 1;
    } else return;
    this.render();
    this.sync();
  }
  advance() {
    if (this.phase === "final") {
      const winner = this.leaderboard()[0];
      this.s.stopResultMusic();
      this.finish(
        this.name(winner) + " wins",
        modeNames[this.cfg.mode] +
          " · " +
          this.name(this.me) +
          " " +
          this.s.ordinal(this.leaderboard().indexOf(this.me) + 1),
        winner === this.me ? "win" : "loss",
      );
      return;
    }
    if (!["grid", "pit"].includes(this.phase) || this.waiting || vertical.matches) return;
    if (!this.host) return this.send(["ready", !this.ready[this.me]]);
    if (!this.canStart()) return;
    if (this.phase === "pit") this.cfg.track++;
    this.ready = zero();
    this.spent = zero();
    this.start();
    this.sync();
  }
  canStart() {
    return !this.waiting && this.slots.every((_, i) => !i || !this.human(i) || this.ready[i]);
  }
  start() {
    const s = this.s;
    if (this.phase === "pit") {
      s.selectTrack(this.cfg.track);
      s.trackWrenchesByPlayer = zero();
    } else this.d.prepare(this.cfg, this.slots.length);
    this.inputs = [];
    this.targets = null;
    this.phase = "race";
    this.paused = false;
    this.owner = 0;
    s.startRace();
    this.updateAI();
  }
  updateAI() {
    for (const c of this.s.cars) {
      c.human = this.human(c.i);
      c.ai = !c.human;
    }
  }
  controls(i) {
    if (!i) return this.local();
    const input = this.inputs[i];
    return input && performance.now() - input.at < 300 ? input : neutral;
  }
  local() {
    return vertical.matches || document.hidden || !el("settings-panel").hidden
      ? neutral
      : this.d.drive(this.s.localInput(this.s.player), 0);
  }
  interrupt() {
    if (this.phase === "race" && !this.paused) {
      this.send(["pause", true]);
      if (!this.host) this.net.input(["drive", 0, 0, 0]);
    }
  }
  toggle() {
    if (this.phase === "race" && !this.waiting && !vertical.matches) this.send(["pause", !this.paused]);
  }
  freeze(value) {
    if (this.phase !== "race" || this.paused === value) return;
    this.paused = value;
    this.d.clear();
    this.inputs = [];
    const s = this.s;
    s.updatePauseControl(value);
    if (value) {
      s.state = "paused";
      s.message.setText("PAUSED");
      s.stopEngine();
      s.music.pause();
    } else {
      s.state = s.countdown > -0.35 ? "countdown" : "racing";
      s.message.setText("");
      s.playMusic();
      if (s.state === "racing") s.startEngine();
    }
  }
  finishCheck() {
    const s = this.s;
    if (this.phase !== "race") return;
    const humans = s.cars.filter((c) => c.human);
    if (!humans.some((c) => c.finished)) return;
    s.humanFinishDeadline ??= s.raceTime + 20;
    if (humans.some((c) => !c.finished) && s.raceTime < s.humanFinishDeadline) return;
    const ranking = s.rankCars();
    const fastest = ranking
      .filter((c) => c.finished && c.fastest > 0)
      .sort((a, b) => a.fastest - b.fastest)[0];
    ranking.forEach((c, j) => {
      c.dnf = !c.finished;
      this.points[c.i] += c.finished ? [10, 6, 3, 1][j] + Number(c === fastest) : 0;
      this.times[c.i] += c.finished ? c.finishTime : s.raceTime + 20;
    });
    this.phase = this.cfg.mode === "prix" && this.cfg.track < 5 ? "pit" : "final";
    this.results();
    this.sync();
  }
  leaderboard() {
    return this.s
      .rankCars()
      .map((c) => c.i)
      .sort((a, b) =>
        this.cfg.mode === "prix" ? this.points[b] - this.points[a] || this.times[a] - this.times[b] : 0,
      );
  }
  results() {
    const s = this.s;
    s.state = "results";
    s.accumulator = 0;
    s.stopEngine();
    s.music.pause();
    s.message.setText("");
    this.d.clear();
    s.playResultMusic(this.leaderboard()[0] === this.me);
    this.render();
  }
  render() {
    const s = this.s,
      grid = this.phase === "grid",
      final = this.phase === "final";
    if (!this.host && !this.received) return;
    visible("overlay", grid);
    if (this.phase === "race") {
      this.updateAI();
      return;
    }
    const row = (i, text) => {
      const span = document.createElement("span");
      span.textContent = text;
      span.style.color = "#" + this.d.colors[this.paints[i]].toString(16).padStart(6, "0");
      return span;
    };
    const name = (i) =>
      this.name(i) + (this.me === i ? " (you)" : "") + (!final && this.ready[i] ? " ✓" : "");
    if (grid) {
      const c = this.cfg;
      el("event").value = c.mode;
      el("circuit").value = c.track;
      el("laps").value = c.laps;
      el("hazards").value = c.hazards ? "on" : "off";
      el("difficulty").value = c.difficulty;
      this.d.options();
      if (c.mode === "prix") put("copy", "Six races · 10 / 6 / 3 / 1 points · +1 for fastest lap");
      el("paint").selectedIndex = this.paints[this.me];
      for (const [i, o] of [...el("paint").options].entries()) {
        const j = this.paints.indexOf(i);
        o.disabled = j !== this.me && this.human(j) && (!this.host || !!this.ready[j]);
      }
      visible("paint-label", this.host || this.slots.length < 4);
      el("drivers").replaceChildren(...this.paints.map((_, i) => row(i, name(i))));
    } else {
      visible("finish", true);
      const order = this.leaderboard(),
        prix = this.cfg.mode === "prix";
      put(
        "finish-type",
        s.track.name + " · " + (prix ? "Grand Prix " + (1 + this.cfg.track) + " / 6" : "Race results"),
      );
      put("finish-title", this.name(order[0]) + (final ? " wins" : " leads"));
      put("finish-detail", this.d.stats(s.cars[this.me]) + " · " + s.playerWrenches[this.me] + " banked");
      el("standings").replaceChildren(
        ...order.map((i, j) =>
          row(
            i,
            j +
              1 +
              "  " +
              name(i) +
              " · " +
              (s.cars[i].dnf ? "DNF" : s.formatTime(s.cars[i].finishTime)) +
              (prix ? " · " + this.points[i] + " pts" : ""),
          ),
        ),
      );
      el("pit").replaceChildren();
      if (!final && !this.spent[this.me] && s.playerWrenches[this.me] >= 2)
        for (const part of parts)
          if (s.playerUpgrades[this.me][part] < 5)
            el("pit").append(actionButton("+ " + part + " · 2 🔧", () => this.send(["upgrade", part])));
    }
    const button = grid ? "start" : "again";
    el(button).disabled = !final && (!!this.waiting || (this.host && !this.canStart()));
    put(
      button,
      final
        ? "Rematch lobby"
        : this.waiting
          ? "Waiting for drivers"
          : this.host
            ? this.canStart()
              ? grid
                ? "Lights out"
                : "Next circuit"
              : "Waiting for ready"
            : this.ready[this.me]
              ? "Cancel ready"
              : "Ready",
    );
  }
  // Snapshots contain only racing data. Never copy remote properties onto Phaser objects.
  packet(checkpoint = false) {
    const s = this.s;
    const p = {
      phase: this.phase,
      cfg: this.cfg,
      slots: this.slots,
      paints: this.paints,
      ready: this.ready,
      spent: this.spent,
      paused: this.paused,
      points: this.points,
      times: this.times,
      bank: zero(),
      collected: zero(),
      mods: Array(12).fill(0),
    };
    if (this.phase === "grid") return p;
    const items = [...s.pickups, ...s.hazards];
    p.bank = s.playerWrenches;
    p.collected = s.trackWrenchesByPlayer;
    p.mods = s.playerUpgrades.flatMap((u) => parts.map((k) => u[k]));
    p.clock = [s.countdown, s.raceTime, s.humanFinishDeadline || 0];
    p.order = s.finishOrder.map((c) => c.i);
    p.cars = s.cars.map((c) => fields.map((k) => quantize(c[k])));
    p.items = items.map((o) =>
      [+o.active, o.x, o.y, o.sprite.rotation, o.sprite.frame.name, o.expires, o.seed, o.progress].map(
        quantize,
      ),
    );
    if (checkpoint) {
      p.events = s.trackEvents.map((e) => [items.indexOf(e.item), e.at, !!e.fired]);
      p.contacts = items.map((o) => Array.from(o.contacts));
    }
    return p;
  }
  sync() {
    if (this.host) this.net.state(this.packet());
  }
  receive(p, restore = false) {
    if (!valid(p) || !p.slots.includes(this.slot)) return;
    if (
      this.received &&
      ((p.phase === "grid" && this.phase !== "grid") || p.slots.join() !== this.slots.join())
    )
      return;
    const s = this.s,
      was = this.phase,
      newTrack = was === "grid" || p.cfg.track !== this.cfg.track;
    this.received = true;
    this.slots = p.slots;
    this.me = p.slots.indexOf(this.slot);
    for (const key of ["cfg", "ready", "spent", "points", "times", "paints"]) this[key] = p[key];
    if (p.phase === "grid") {
      this.phase = "grid";
      this.render();
      return;
    }
    if (newTrack) {
      this.start();
      if (vertical.matches || document.hidden) this.interrupt();
    }
    this.phase = p.phase;
    s.playerWrenches = p.bank;
    s.trackWrenchesByPlayer = p.collected;
    s.playerUpgrades = p.bank.map((_, i) => Object.fromEntries(parts.map((k, j) => [k, p.mods[i * 3 + j]])));
    s.syncLegacyProgression();
    [s.countdown, s.raceTime, s.humanFinishDeadline] = p.clock;
    s.finishOrder = p.order.map((i) => s.cars[i]);
    const smooth = !newTrack && this.phase === "race" && !p.paused && s.state === "racing";
    this.targets = p.cars.map((values, i) => {
      const c = s.cars[i];
      fields.forEach((k, j) => {
        if (!smooth || j > 2) c[k] = values[j];
      });
      return values;
    });
    this.at = performance.now();
    const items = [...s.pickups, ...s.hazards];
    items.forEach((o, i) => {
      const data = p.items[i];
      if (!data) return;
      const [on, x, y, rotation, frame, expires, seed, progress] = data;
      Object.assign(o, { active: !!on, x, y, expires, seed, progress });
      o.sprite.setPosition(x, y).setVisible(!!on).setRotation(rotation);
      if (o.type === "tornado" && index(frame, 100)) o.sprite.setFrame(frame);
      if (restore && Array.isArray(p.contacts?.[i])) o.contacts = new Set(p.contacts[i]);
    });
    if (restore && Array.isArray(p.events))
      s.trackEvents = p.events
        .filter((e) => index(e[0], items.length))
        .map(([i, at, fired]) => ({ item: items[i], at, fired }));
    if (this.phase !== "race") {
      if (was !== this.phase) this.results();
      else this.render();
      return;
    }
    this.freeze(p.paused);
    if (!this.paused) {
      if ((document.hidden || vertical.matches) && performance.now() > (this.retryPause || 0)) {
        this.retryPause = performance.now() + 1000;
        this.interrupt();
      }
      const countdown = s.countdown > -0.35;
      if (!countdown && s.state !== "racing") s.startEngine();
      s.state = countdown ? "countdown" : "racing";
      s.message.setText(
        countdown ? String(Math.ceil(s.countdown) > 0 ? Math.min(3, Math.ceil(s.countdown)) : "GO!") : "",
      );
    }
  }
  frame(ms) {
    const s = this.s,
      now = performance.now();
    this.warning = this.waiting || (this.paused ? "Paused · host or pausing driver can resume" : "");
    if (this.phase !== "race") return false;
    if (!this.host && this.targets) {
      const age = Math.min(0.1, (now - this.at) / 1000),
        f = 1 - Math.exp(-ms / 35);
      this.targets.forEach(([x, y, angle], i) => {
        const c = s.cars[i],
          dt = s.state === "racing" && !c.finished ? age : 0;
        const mix = Math.hypot(c.x - x, c.y - y) > 45 || !dt ? 1 : f;
        c.x += (x + c.vx * dt - c.x) * mix;
        c.y += (y + c.vy * dt - c.y) * mix;
        const turn =
          i === this.me && !c.spin && dt
            ? this.local().steer * 2.55 * Math.min(1, c.speed / 70) * (dt + 0.025)
            : 0;
        c.angle += Phaser.Math.Angle.Wrap(angle + turn - c.angle) * mix;
      });
      s.syncSprites();
      s.drawHumanMarkers();
      s.drawEffects();
      s.updateHud();
    }
    if (!this.paused && !this.waiting && now - this.last >= 49) {
      this.last = now;
      if (this.host) this.sync();
      else if (s.state === "racing") {
        const { steer, throttle, brake } = this.local();
        this.send(["drive", steer, throttle, brake]);
      }
    }
    return false;
  }
  stop() {
    this.d.clear();
    this.s.stopEngine();
    this.s.music.pause();
    this.s.stopResultMusic();
    this.s.state = "title";
    this.d.room = null;
    visible("overlay", false);
    visible("finish", false);
  }
}
export function connect(d) {
  let room;
  openLobby(d.action, {
    slug: "circuit-rush",
    version: "1.0.0",
    maxPlayers: 4,
    startLabel: "Set up race",
    start(...args) {
      room = new RaceRoom(d, ...args);
    },
    input: (slot, data) => room.input(slot, data),
    state: (p) => room.receive(p),
    sync: () => room.sync(),
    checkpoint: () => room?.packet(true),
    frame() {},
    roster: (players, msg) => room.roster(players, msg),
    names: () => room?.render(),
    wait(msg) {
      room.waiting = msg;
      room.freeze(true);
      d.clear();
    },
    stop() {
      room?.stop();
    },
  });
}
