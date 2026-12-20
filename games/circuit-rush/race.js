"use strict";
const el = (id) => document.getElementById(id);
const put = (id, text) => (el(id).textContent = text);
const visible = (id, show) => (el(id).hidden = !show);
const actionButton = (text, fn) => {
  const b = document.createElement("button");
  b.textContent = text;
  b.onclick = fn;
  return b;
};
const modeNames = {
  tour: "Championship",
  quick: "Quick race",
  practice: "Practice",
  trial: "Time trial",
  custom: "Custom race",
  prix: "Grand Prix",
};
const coarse = matchMedia("(pointer:coarse)");
const vertical = matchMedia("(pointer:coarse) and (orientation:portrait)");
const active = (s) => ["racing", "countdown"].includes(s.state);
const gameMenu = () => location.replace(location.pathname);
class RaceDirector {
  constructor(scene, tracks, colors) {
    this.s = scene;
    this.tracks = tracks;
    this.colors = colors;
    this.mode = "tour";
    this.hazards = true;
    this.pointers = new Map();
    this.reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const requested = new URLSearchParams(location.search).get("room");
    this.action = ["host", "join"].includes(requested) ? requested : null;
  }
  cacheSurface() {
    const s = this.s;
    if (this.surface === s.track.surface) return;
    this.surface = s.track.surface;
    // Read both masks once per circuit instead of four canvas readbacks per car per physics tick.
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 640;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    for (const layer of ["road", "runoff"]) {
      ctx.clearRect(0, 0, 960, 640);
      ctx.drawImage(s.textures.get(this.surface[layer]).getSourceImage(), 0, 0);
      const pixels = ctx.getImageData(0, 0, 960, 640).data,
        mask = new Uint8Array(960 * 640);
      for (let i = 0; i < mask.length; i++) mask[i] = Number(pixels[4 * i + 3] > 24);
      this[layer] = mask;
    }
  }
  init() {
    const s = this.s;
    for (const [i, t] of this.tracks.entries()) el("circuit").add(new Option(t.name, i));
    el("start").disabled = false;
    if (this.action) {
      el("event").replaceChildren(...["quick", "prix", "custom"].map((k) => new Option(modeNames[k], k)));
      visible("overlay", false);
      import("./rooms.mjs?v=1.5.0")
        .then((m) => m.connect(this))
        .catch(() => {
          put("notice", "Rooms unavailable · Return to the arcade to retry");
          visible("notice", true);
        });
    }
    el("start").onclick = () => this.launch();
    el("setup").onclick = () => this.settings(true);
    el("quit").onclick = () => {
      if (confirm(this.room ? "Leave this room?" : "Leave this race?")) {
        if (this.room) this.room.leave();
        gameMenu();
      }
    };
    el("menu").onclick = gameMenu;
    el("auto").checked = localStorage.getItem("circuit.auto") === "1";
    el("auto").onchange = () => localStorage.setItem("circuit.auto", Number(el("auto").checked));
    for (const id of ["event", "player-count", "circuit", "laps", "hazards", "difficulty", "paint"])
      el(id).onchange = () => (this.room ? this.room.configure(id) : this.options());
    if (coarse.matches) el("player-count").value = "1";
    this.options();
    this.bindControls();
    this.layout();
    new ResizeObserver(() => this.layout()).observe(el("game-host"));
    if (window === parent) {
      document.body.classList.add("direct");
      const fit = () => {
        const v = window.visualViewport;
        if (v?.scale === 1 && v.height > 0) document.body.style.setProperty("--view", v.height + "px");
      };
      window.visualViewport?.addEventListener("resize", fit);
      fit();
    }
    const fs = () => {
      const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
      el("fullscreen").setAttribute("aria-label", on ? "Exit fullscreen" : "Enter fullscreen");
      this.layout();
    };
    for (const e of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(e, fs);
    visible(
      "fullscreen",
      window === parent &&
        !navigator.standalone &&
        !matchMedia("(display-mode:standalone)").matches &&
        !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
    );
    const orient = () => {
      document.querySelector(".shell").inert = vertical.matches;
      if (vertical.matches) this.interrupt();
      else this.layout();
    };
    vertical.addEventListener("change", orient);
    orient();
    window.addEventListener("message", (e) => {
      if (
        window !== parent &&
        e.source === parent &&
        e.origin === location.origin &&
        e.data?.type === "daemoncade:suspend"
      )
        this.interrupt();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el("settings-panel").hidden) this.settings(false);
    });
  }
  options() {
    const m = el("event").value,
      tour = m === "tour",
      solo = ["trial", "practice"].includes(m);
    visible("track-choice", !tour && m !== "prix");
    visible("lap-choice", m === "custom");
    visible("hazard-choice", m === "custom");
    visible("mode-control", !this.action && !coarse.matches && !solo);
    visible("difficulty-control", !solo && m !== "quick");
    visible(
      "continue-game",
      tour &&
        localStorage.getItem("circuit_rush_a9_active") === "1" &&
        (!coarse.matches || localStorage.getItem("circuit_rush_a9_players") !== "2"),
    );
    const two = !coarse.matches && !solo && el("player-count").value === "2" && !this.action;
    visible("paint-label", !two);
    put("start", tour ? "Start new game" : "Start " + modeNames[m].toLowerCase());
    put(
      "copy",
      {
        tour: "Four cars. Five laps. One championship.",
        practice: "Three solo laps · No hazards or elimination",
        trial: "One clean lap against your personal best",
        quick: "Four cars · Three laps · Arcade pace",
        custom: "Set the distance, rivals and hazards",
        prix: "Six circuits · Three laps each · Fastest lap bonus",
      }[m],
    );
    put(
      "control-help",
      coarse.matches
        ? "Left thumb for pedals · Right thumb to steer"
        : two
          ? "P1 · WASD     P2 · arrows or numpad     P · pause"
          : "WASD or arrows to drive · P to pause",
    );
  }
  config() {
    const mode = el("event").value;
    return {
      mode,
      track: mode === "prix" ? 0 : Number(el("circuit").value),
      laps: mode === "custom" ? Number(el("laps").value) : mode === "trial" ? 1 : 3,
      hazards: mode !== "custom" || el("hazards").value === "on",
      difficulty: mode === "quick" ? "normal" : el("difficulty").value,
    };
  }
  launch() {
    const s = this.s;
    if (vertical.matches) return;
    if (el("event").value === "tour") {
      if (
        localStorage.getItem("circuit_rush_a9_active") === "1" &&
        !s.testMode &&
        !confirm("Replace your saved championship?")
      )
        return;
      s.beginNewChampionship();
      return;
    }
    this.prepare(this.config(), coarse.matches ? 1 : Number(el("player-count").value));
    s.startRace();
  }
  prepare(cfg, count) {
    const s = this.s;
    this.mode = cfg.mode;
    this.solo = ["practice", "trial"].includes(this.mode);
    this.hazards = !this.solo && cfg.hazards;
    s.testMode = true;
    s.unlocked = this.tracks.length - 1;
    s.playerCount = this.solo ? 1 : count;
    s.tour = 0;
    s.playerWrenches = [0, 0, 0, 0];
    s.playerUpgrades = this.colors.map(() => s.blankUpgrades());
    s.trackWrenchesByPlayer = [0, 0, 0, 0];
    s.syncLegacyProgression();
    s.difficulty = cfg.difficulty;
    s.raceLaps = cfg.laps;
    s.selectTrack(cfg.track);
  }
  layout() {
    const s = this.s;
    this.clear();
    s.scale.getParentBounds();
    s.scale.refresh();
    s.positionTitleScreen();
    s.positionWorkshop();
    s.positionResultStage();
  }
  bindControls() {
    const pad = document.querySelector(".touch-controls");
    const buttons = [...pad.querySelectorAll("button")];
    const update = () => {
      for (const b of buttons) {
        const down = [...this.pointers.values()].some((p) => p.button === b);
        b.classList.toggle("held", down);
        this.s.touch[b.id === "touch-throttle" ? "gas" : b.id.slice(6)] = down;
      }
    };
    pad.addEventListener("pointerdown", (e) => {
      const b = e.target.closest("button");
      if (!active(this.s) || !b || e.button !== 0 || vertical.matches) return;
      e.preventDefault();
      pad.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, {
        button: b,
        group: b.parentElement,
        boxes: [...b.parentElement.children].map((btn) => [btn, btn.getBoundingClientRect()]),
      });
      update();
    });
    pad.addEventListener("pointermove", (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      p.button = p.boxes.find(
        ([, r]) =>
          e.clientX >= r.left - 4 &&
          e.clientX <= r.right + 4 &&
          e.clientY >= r.top - 14 &&
          e.clientY <= r.bottom + 14,
      )?.[0];
      update();
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      pad.addEventListener(type, (e) => {
        if (this.pointers.delete(e.pointerId)) update();
      });
    pad.addEventListener("playcancel", () => this.interrupt());
    this.refreshInput = update;
  }
  clear() {
    const pad = document.querySelector(".touch-controls");
    for (const id of this.pointers.keys()) if (pad.hasPointerCapture(id)) pad.releasePointerCapture(id);
    this.pointers.clear();
    this.refreshInput?.();
    this.s.input.keyboard.resetKeys();
  }
  drive(input, i) {
    if (i === 0 && el("auto").checked) input.throttle = Number(!input.brake);
    return input;
  }
  interrupt() {
    this.clear();
    if (this.room) this.room.interrupt();
    else if (active(this.s)) this.pause();
    this.s.stopEngine();
    this.s.music.pause();
    this.s.resultMusic.pause();
  }
  settings(show) {
    if (show && active(this.s) && !this.room) this.pause();
    if (show && this.room) this.room.interrupt();
    this.clear();
    visible("settings-panel", show);
    this.s.input.keyboard.enabled = !show;
    put("quit", this.room ? "Leave room" : "Main menu");
    visible("quit", !!this.room || this.s.state !== "title");
  }
  async fullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        screen.orientation?.unlock?.();
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else {
        await (
          document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen
        ).call(document.documentElement);
        if (coarse.matches) await screen.orientation?.lock?.("landscape");
      }
    } catch {}
  }
  pause() {
    const s = this.s;
    if (!el("settings-panel").hidden || (vertical.matches && s.state === "paused")) return;
    if (this.room) return this.room.toggle();
    if (active(s)) {
      this.before = s.state;
      this.clear();
      s.state = "paused";
      s.stopEngine();
      s.music.pause();
      s.message.setText("PAUSED");
      s.updatePauseControl(true);
    } else if (s.state === "paused") {
      s.state = this.before;
      s.message.setText("");
      s.playMusic();
      s.updatePauseControl(false);
      if (s.state === "racing") s.startEngine();
    }
  }
  reset() {
    const s = this.s;
    this.clear();
    visible("finish", false);
    visible("overlay", false);
    s.updatePauseControl(false);
    s.bestLabel.setText(
      this.mode === "prix" ? "POINTS" : this.room || this.mode === "practice" ? "BEST LAP" : "BEST",
    );
    s.wrenchLabel.setVisible(!this.solo);
    s.wrenchIcons.forEach((icon) => icon.setVisible(!this.solo));
    s.humanFinishDeadline = null;
    s.accumulator = 0;
    s.statusText.setAlpha(0);
    const paints = [0, 1, 2, 3],
      pick = el("paint").selectedIndex;
    if (s.playerCount === 1) [paints[0], paints[pick]] = [pick, 0];
    this.paints = this.room?.paints || paints;
    for (const c of s.cars) {
      c.sprite.setTint(this.colors[this.paints[c.i]]);
      c.hits = 0;
      c.lapStart = 0;
      c.fastest = 0;
      c.wrong = 0;
    }
    this.ghost?.destroy();
    this.ghost = null;
    this.samples = [];
    this.best = null;
    if (this.mode === "trial") {
      this.ghostKey = "circuit.ghost.v1." + s.trackIndex;
      const best = s.readJson(this.ghostKey, null);
      if (
        best &&
        Number.isFinite(best.time) &&
        Array.isArray(best.path) &&
        best.path.length > 1 &&
        best.path.length < 13000 &&
        best.path.every((row) => Array.isArray(row) && row.length === 4 && row.every(Number.isFinite))
      ) {
        this.best = best;
        this.ghost = s.add
          .image(0, 0, "f1-car")
          .setTint(0xffffff)
          .setAlpha(0.38)
          .setScale(0.38 * (s.track.scale || 1))
          .setDepth(9);
      }
    }
  }
  lap(car) {
    const time = this.s.raceTime - car.lapStart;
    car.fastest = car.fastest ? Math.min(car.fastest, time) : time;
    car.lapStart = this.s.raceTime;
  }
  tick() {
    const s = this.s;
    if (s.state !== "racing") return;
    for (const c of s.cars)
      if (c.human) {
        const p = s.points[Math.floor(c.progress) % s.points.length];
        if (p)
          c.wrong =
            c.speed > 16 && c.vx * Math.cos(p.angle) + c.vy * Math.sin(p.angle) < -10 ? c.wrong + 1 / 120 : 0;
      }
    if (this.mode === "trial" && this.samples.length < 12000 && s.raceTime * 20 >= this.samples.length) {
      const c = s.player;
      this.samples.push([s.raceTime, c.x, c.y, c.angle]);
    }
  }
  mark() {
    const s = this.s,
      me = this.room?.me || 0,
      c = s.cars[me];
    if (!c || c.crashed) return;
    s.humanMarkers.lineStyle(2.8, this.colors[this.paints[me]], 1).strokeCircle(c.x, c.y, 18 * c.scale);
    s.humanMarkers.fillStyle(0xffffff, 1).fillTriangle(c.x - 6, c.y - 31, c.x + 6, c.y - 31, c.x, c.y - 23);
  }
  hud() {
    const s = this.s,
      i = this.room?.me || 0,
      c = s.cars[i];
    if (!c) return;
    s.positionText.setText(this.solo ? "SOLO" : s.rankCars().indexOf(c) + 1 + " / 4");
    s.lapText.setText(Math.min(c.lap + 1, s.raceLaps) + " / " + s.raceLaps);
    s.timeText.setText(s.formatTime(s.raceTime));
    s.bestText.setText(
      this.mode === "prix"
        ? String(this.room.points[i])
        : this.best
          ? s.formatTime(this.best.time)
          : c.fastest
            ? s.formatTime(c.fastest)
            : "—",
    );
    s.wrenchPlayerLabels.forEach((t) => t.setVisible(false));
    s.wrenchIcons2.forEach((t) => t.setVisible(false));
    s.wrenchIcons.forEach((t, j) =>
      t.setAlpha(j < s.playerWrenches[i] ? 1 : 0.2).setTint(j < s.playerWrenches[i] ? 0xffd05b : 0x52606d),
    );
    if (s.engine) s.engine.frequency.setTargetAtTime(48 + c.speed * 0.72, s.audio.currentTime, 0.04);
  }
  frame(ms) {
    const s = this.s;
    if (this.room?.frame(ms)) return true;
    const a = active(s),
      playing = a || s.state === "paused";
    if (this.shown !== playing) {
      this.shown = playing;
      document.body.classList.toggle("driving", playing);
    }
    const lights = s.state === "countdown";
    visible("signals", lights);
    if (lights) {
      const n = Math.min(3, Math.ceil(s.countdown));
      if (this.light !== n) {
        this.light = n;
        el("signals").className = n <= 0 ? "green" : "red" + n;
      }
    }
    let notice = "";
    if (s.state === "racing") {
      if (s.humanFinishDeadline) notice = Math.ceil(s.humanFinishDeadline - s.raceTime) + "s to finish";
      else if (s.cars[this.room?.me || 0]?.wrong > 0.65) notice = "Wrong way · turn around";
    }
    if (this.room?.warning) notice = this.room.warning;
    else if (this.room && s.state === "racing" && s.raceTime < 2)
      notice = this.room.name(this.room.me) + " · " + el("paint").options[this.paints[this.room.me]].text;
    if (notice !== this.notice) {
      this.notice = notice;
      put("notice", notice);
      visible("notice", !!notice);
    }
    if (this.ghost && a) {
      const t = s.raceTime,
        rows = this.best.path;
      const i = Math.min(rows.length - 2, Math.floor(t * 20)),
        [at, x, y, angle] = rows[i],
        next = rows[i + 1];
      const f = Phaser.Math.Clamp((t - at) / (next[0] - at || 1), 0, 1);
      this.ghost
        .setPosition(x + (next[1] - x) * f, y + (next[2] - y) * f)
        .setRotation(angle + Phaser.Math.Angle.Wrap(next[3] - angle) * f + Math.PI / 2)
        .setVisible(t < this.best.time);
    }
    return !!this.room && !this.room.host;
  }
  stats(c) {
    return [
      c.fastest ? "Best lap " + this.s.formatTime(c.fastest) : "",
      c.hits + " contacts",
      this.s.trackWrenchesByPlayer[c.i] + " wrenches",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  tourStats() {
    const s = this.s;
    if (s.playerCount === 1)
      el("result-detail").textContent += " · " + this.stats(s.player).split(" · ").slice(0, 2).join(" · ");
    document.querySelectorAll("#podium-cars i").forEach((marker) => {
      const c = s.rankCars()[Number(marker.dataset.place) - 1];
      marker.className = "car-" + this.paints[c.i];
    });
  }
  end(position) {
    const s = this.s;
    s.state = "results";
    s.stopEngine();
    s.music.pause();
    let record = false;
    if (
      this.mode === "trial" &&
      s.player.finished &&
      (!this.best || s.player.finishTime < this.best.time) &&
      this.samples.length < 12000
    ) {
      try {
        localStorage.setItem(
          this.ghostKey,
          JSON.stringify({ time: s.player.finishTime, path: this.samples }),
        );
        record = true;
      } catch {}
    }
    const winner = s.rankCars()[0];
    put("finish-type", s.track.name + " · " + modeNames[this.mode]);
    put(
      "finish-title",
      record
        ? "Personal best"
        : this.solo
          ? "Run complete"
          : s.playerCount === 2
            ? "P" + (s.rankCars().find((c) => c.human).i + 1) + " finishes ahead"
            : "Finished " + s.ordinal(position),
    );
    put(
      "finish-detail",
      s.cars
        .filter((c) => c.human)
        .map(
          (c) =>
            (s.playerCount === 2 ? "P" + (c.i + 1) + " · " : "") +
            (c.dnf || !c.finished ? "DNF" : s.formatTime(c.finishTime)) +
            " · " +
            this.stats(c),
        )
        .join(" / "),
    );
    s.playResultMusic(record || winner.human);
    el("standings").replaceChildren(
      ...(this.solo
        ? []
        : s.rankCars().map((c, i) => {
            const row = document.createElement("span");
            row.style.color = "#" + this.colors[this.paints[c.i]].toString(16).padStart(6, "0");
            row.textContent =
              i +
              1 +
              " · " +
              (c.human ? (s.playerCount === 1 ? "You" : "P" + (c.i + 1)) : "CPU " + (c.i + 1)) +
              " · " +
              (c.dnf ? "DNF" : c.finished ? s.formatTime(c.finishTime) : "Racing");
            return row;
          })),
    );
    put("again", "Race again");
    el("again").onclick = () => {
      s.trackWrenchesByPlayer = [0, 0, 0, 0];
      s.playerWrenches = [0, 0, 0, 0];
      s.startRace();
    };
    visible("finish", true);
  }
}
