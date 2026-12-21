import { openLobby } from "../../arcade/rooms/lobby.mjs?v=r42";
import { Grid, validDrive, validGrid, drive, paints, validModel, validModels, classes } from "./grid.js?v=52";
import { CARS } from "./garage.js?v=39";
import { CIRCUITS } from "./career.js?v=50";
const $ = (id) => document.getElementById(id);
const names = ["Cyan", "Red", "Gold", "Lime", "Lilac", "Orange", "White", "Blue"];
export function connect(action, ui) {
  let race;
  // Choices belong to this room only. Keep them between same-room rematches.
  let models = Array(8).fill("sport");
  const picker = $("grid-car");
  const modelNames = new Map(CARS.map(({ id, name }) => [id, name]));
  picker.replaceChildren(...CARS.map(({ id, name }) => new Option(name, id)));
  let previewKey;
  const dialog = $("grid");
  dialog.oncancel = (e) => e.preventDefault();
  CIRCUITS.forEach((c, i) =>
    c.tracks.forEach((t, j) => $("track").add(new Option(c.name + " · " + t, i * 4 + j))),
  );
  const settings = ["track", "spec", "laps", "series", "contact", "tune", "fill"];
  $("ballot").replaceChildren(
    ...Array.from($("track").options, (o) => new Option(o.text.split(" · ").pop(), o.value)),
  );
  class Race {
    constructor(self, players, net, leave, finish, saved) {
      this.host = self.role === "host";
      this.slot = self.slot;
      this.net = net;
      this.finish = finish;
      this.cfg = {
        track: 0,
        series: 1,
        heat: 0,
        contact: 0,
        tune: 0,
        fill: 0,
        points: Array(8).fill(0),
        laps: 1,
        spec: 0,
        slots: players.map((p) => p.slot),
      };
      this.ready = [];
      this.votes = Array(8).fill(-1);
      this.hasPicker = this.host;
      picker.onchange = () => {
        if (this.grid || picker.disabled) return;
        if (this.host) this.pick(this.slot, picker.value);
        else this.net.input(["car", picker.value]);
      };
      for (const [id, delta] of [
        ["previous-car", -1],
        ["next-car", 1],
      ]) {
        $(id).onclick = () => {
          picker.selectedIndex = (picker.selectedIndex + delta + CARS.length) % CARS.length;
          picker.onchange();
        };
      }
      $("vote").onclick = () => {
        const id = Number($("ballot").value);
        if (this.host) this.vote(0, id);
        else this.net.input(["vote", id]);
      };
      $("watch").onclick = () => {
        if (!this.grid) return;
        const active = this.grid.runs.filter((r) => r.player.finish === null);
        this.watching = active[(active.indexOf(this.watching) + 1) % active.length];
        ui.resetCamera();
      };
      this.inputs = [];
      this.seen = [];
      this.next = 0;
      this.msg = "";
      this.hold = false;
      $("quit-grid").onclick = leave;
      for (const key of settings) {
        $(key).disabled = !this.host;
        $(key).onchange = () => {
          if (!this.host || this.grid) return;
          if (key === "track") this.votes.fill(-1);
          this.cfg[key] = Number($(key).value);
          this.ready = [];
          this.sync();
          this.draw();
        };
      }
      $("launch").onclick = () => {
        ui.unlock();
        if (this.grid?.done) {
          if (this.more) {
            if (!this.host) return;
            this.cfg = {
              ...this.cfg,
              track: (this.cfg.track + 1) % 20,
              heat: this.cfg.heat + 1,
              points: this.grid.scores(),
            };
            this.resetHeat();
            this.sync();
            this.draw();
            return;
          }
          dialog.close();
          this.finish(this.title, this.summary, this.outcome);
          return;
        }
        if (this.grid) {
          if (this.host && !this.msg) {
            this.hold = false;
            this.sync();
            this.draw();
          }
          return;
        }
        if (!this.host) {
          this.net.input(["ready", this.cfg.track, this.cfg.spec, this.cfg.laps, JSON.stringify(this.cfg)]);
          return;
        }
        if (!this.complete()) return;
        this.grid = new Grid(this.cfg, models);
        this.sync();
        this.draw();
      };
      if (this.host && saved) this.receive(saved, true);
      else this.draw();
      this.sync();
    }
    resetHeat() {
      this.grid = null;
      this.inputs = [];
      this.seen = [];
      this.ready = [];
      this.votes.fill(-1);
      this.title = "";
      this.hold = false;
      this.watching = null;
      this.from = this.visual = null;
    }
    get more() {
      return this.cfg.heat + 1 < this.cfg.series;
    }
    name(slot) {
      return this.cfg.slots.includes(slot) ? this.net.display(slot) : "CPU";
    }
    pick(slot, id) {
      if (this.grid || this.ready.includes(slot) || !validModel(id) || models[slot] === id) return;
      models[slot] = id;
      this.sync();
      this.draw();
    }
    vote(slot, id) {
      if (this.grid || !Number.isInteger(id) || id < 0 || id >= 20) return;
      this.votes[slot] = id;
      const tally = Array(20).fill(0);
      for (const s of this.cfg.slots) if (this.votes[s] >= 0) tally[this.votes[s]]++;
      const high = Math.max(...tally);
      const winner = tally[this.votes[0]] === high ? this.votes[0] : tally.indexOf(high);
      if (winner !== this.cfg.track) {
        this.ready = [];
        this.cfg.track = winner;
      }
      this.sync();
      this.draw();
    }
    complete() {
      return this.cfg.slots.slice(1).every((s) => this.ready.includes(s));
    }
    get local() {
      return this.grid.runs[this.cfg.slots.indexOf(this.slot)];
    }
    packet() {
      return {
        models: models.slice(),
        votes: this.votes,
        cfg: this.cfg,
        ready: this.ready,
        hold: this.hold,
        data: this.grid?.pack() || null,
      };
    }
    sync() {
      if (this.host) this.net.state(this.packet());
    }
    receive(v, restore = false) {
      if (
        (this.host && !restore) ||
        !validGrid(v?.cfg) ||
        (v.models !== undefined && !validModels(v.models)) ||
        !Array.isArray(v.cfg.points) ||
        !v.cfg.slots.includes(this.slot) ||
        !Array.isArray(v.ready) ||
        v.ready.length > 8 ||
        !Array.isArray(v.votes) ||
        v.votes.length !== 8 ||
        !v.votes.every((n) => Number.isInteger(n) && n >= -1 && n < 20) ||
        !v.ready.every((i) => v.cfg.slots.includes(i))
      )
        return;
      if (this.grid && v.cfg.heat === this.cfg.heat + 1 && this.more) this.resetHeat();
      this.votes = v.votes;
      const prev = this.grid;
      const previousRivals = prev ? this.local.rivals : null;
      if (prev && (!v.data || JSON.stringify(v.cfg) !== JSON.stringify(this.cfg))) return;
      if (!prev) {
        this.hasPicker = !!v.models || this.host;
        models = v.models?.slice() || Array(8).fill(classes[v.cfg.spec]);
      }
      if (v.data) {
        const g = prev || new Grid(v.cfg, models);
        if (!g.restore(v.data)) return;
        this.grid = g;
        for (const other of g.runs) if (other.player.slot !== this.slot) other.drain();
      }
      const hold = !!v.hold || (restore && !!this.grid && !this.grid.done);
      const change = !prev || this.hold !== hold || (this.grid?.done && !this.title);
      this.cfg = v.cfg;
      this.ready = v.ready;
      this.hold = hold;
      if (change) this.draw();
      else if (previousRivals && !hold) {
        // Keep the previous visual positions for three ticks. The snapshot remains
        // authoritative for ranking, drafting and the local prediction.
        this.from = previousRivals.map((a, i) => ({ ...a, ...this.visual?.[i] }));
        this.blend = 0;
      }
    }
    command(slot, a) {
      const i = this.cfg.slots.indexOf(slot);
      if (!this.host || i < 1 || !Array.isArray(a)) return;
      if (!this.grid && a.length === 2 && a[0] === "car") {
        this.pick(slot, a[1]);
        return;
      }
      if (!this.grid && a[0] === "vote") {
        this.vote(slot, a[1]);
        return;
      }
      if (
        !this.grid &&
        a[0] === "ready" &&
        a[1] === this.cfg.track &&
        a[2] === this.cfg.spec &&
        a[3] === this.cfg.laps &&
        a[4] === JSON.stringify(this.cfg)
      ) {
        this.ready = this.ready.includes(slot) ? this.ready.filter((x) => x !== slot) : [...this.ready, slot];
        this.sync();
        this.draw();
      } else if (this.grid && !this.hold && !this.grid.done) {
        if (a[0] === "pause") this.pause();
        else if (validDrive(a)) {
          this.inputs[i] = drive(a);
          this.seen[i] = performance.now();
        }
      }
    }
    pause() {
      if (!this.grid || this.grid.done || this.hold) return;
      if (!this.host) {
        this.net.input(["pause"]);
        return;
      }
      this.hold = true;
      this.inputs = [];
      this.sync();
      this.draw();
    }
    roster(players, msg) {
      if (!this.grid && this.host && players.length >= 2 && players.length !== this.cfg.slots.length) {
        this.cfg.slots = players.map((p) => p.slot);
        this.ready = this.ready.filter((slot) => this.cfg.slots.includes(slot));
        this.sync();
      }
      this.wait(msg);
    }
    wait(msg) {
      this.msg = msg;
      if (msg && this.grid && !this.grid.done) {
        this.hold = true;
        this.inputs = [];
        this.sync();
      }
      this.draw();
    }
    draw() {
      const g = this.grid,
        go = $("launch"),
        done = g?.done;
      if (g && !done && !this.hold && !this.msg) {
        this.from = null;
        this.visual = null;
        dialog.close();
        ui.play(this.local);
        return;
      }
      $("watch").hidden = true;
      ui.stop();
      $("setup").hidden = !!g;
      $("showroom").hidden = !!g || !this.hasPicker;
      if (!$("showroom").hidden) {
        picker.value = models[this.slot];
        const locked = this.ready.includes(this.slot);
        picker.disabled = $("previous-car").disabled = $("next-car").disabled = locked;
        const key = this.slot + picker.value;
        if (key !== previewKey) {
          ui.preview(picker.value, paints[this.slot]);
          previewKey = key;
        }
      }
      for (const k of settings) {
        $(k).parentElement.hidden = !this.host;
        $(k).value = this.cfg[k];
        $(k).disabled = !this.host || (this.cfg.heat > 0 && k !== "track");
      }
      $("race-summary").hidden = this.host;
      if (!this.host && !g) {
        const selected = (key) => $(key).selectedOptions[0].text;
        $("race-summary").textContent = [
          selected("track"),
          selected("series"),
          this.cfg.laps + (this.cfg.laps === 1 ? " lap" : " laps"),
          selected("spec") + " pace",
          selected("tune"),
          selected("contact") + " contact",
          selected("fill"),
        ].join(" · ");
      }
      const points = done ? g.scores() : this.cfg.points;
      const cup = this.cfg.series > 1;
      const overall = cup && done && !this.more;
      const stage = cup ? "Cup " + (1 + this.cfg.heat) + "/3 · " : "";
      $("vote").textContent = this.votes[this.slot] >= 0 ? "Change vote" : "Vote";
      const rows = g ? g.order() : this.cfg.slots.map((slot) => ({ slot }));
      if (overall) rows.sort((a, b) => points[b.slot] - points[a.slot]);
      $("drivers").replaceChildren(
        ...rows.map(({ slot, finish, z }, i) => {
          const row = document.createElement("li");
          row.style.borderColor = paints[slot];
          row.textContent =
            (g ? i + 1 + " · " : "") +
            this.name(slot) +
            " · " +
            names[slot] +
            (this.cfg.slots.includes(slot) ? " · " + modelNames.get(models[slot]) : "") +
            (cup ? " · " + points[slot] + " pts" : "") +
            (!g && this.votes[slot] >= 0
              ? " · " + $("track").options[this.votes[slot]].text.split(" · ").pop()
              : "") +
            (slot === this.slot ? " (you)" : "") +
            (g
              ? "  " + (finish != null ? ui.time(finish) : Math.floor(z) + " m")
              : slot === 0
                ? " · Host"
                : this.ready.includes(slot)
                  ? " · Ready"
                  : "");
          return row;
        }),
      );
      if (done) {
        const first = rows[0],
          tie = overall
            ? points[first.slot] === points[rows[1].slot]
            : rows[1].finish === first.finish && rows[1].z === first.z;
        this.title =
          (overall ? "Cup · " : stage) +
          (tie
            ? "Draw"
            : (this.cfg.slots.includes(first.slot) ? this.name(first.slot) : "CPU " + names[first.slot]) +
              " wins!");
        this.outcome =
          tie &&
          (overall
            ? points[first.slot] === points[this.slot]
            : this.local.player.finish === first.finish && this.local.player.z === first.z)
            ? "draw"
            : first.slot === this.slot
              ? "win"
              : "loss";
        this.summary =
          (overall ? "Final standings" : g.runs[0].route.name) +
          " · " +
          (overall
            ? points[first.slot] + " pts"
            : first.finish === null
              ? "Distance at timeout"
              : ui.time(first.finish));
        if (!this.more) this.net.record(this.outcome);
      }
      $("grid-title").textContent = done ? this.title : g ? "Race paused" : stage + "Starting grid";
      $("grid-note").textContent =
        this.msg ||
        (done
          ? this.summary
          : g
            ? "The host can resume for everyone."
            : "Most votes wins. Host breaks ties.");
      go.disabled =
        done && this.more
          ? !this.host || !!this.msg
          : !done && (!!this.msg || (g ? !this.host : this.host && !this.complete()));
      go.textContent = done
        ? this.more
          ? this.host
            ? "Next race"
            : "Waiting for host"
          : "Rematch lobby"
        : g
          ? "Resume"
          : this.host
            ? "Start race"
            : this.ready.includes(this.slot)
              ? "Cancel ready"
              : "Ready";
      if (!dialog.open) dialog.showModal();
    }
    display(run) {
      if (
        this.watching &&
        this.grid &&
        run.route === this.local.route &&
        this.watching.player.finish === null
      )
        return this.watching;
      if (!this.visual || this.host || !this.grid || run.route !== this.local.route) return run;
      return Object.assign(Object.create(run), {
        rivals: run.rivals.map((r, i) => ({ ...r, ...this.visual[i] })),
      });
    }
    step(input, now) {
      if (!this.grid || this.hold || this.msg || this.grid.done) return;
      if (this.host) {
        this.inputs[0] = input;
        this.seen.forEach((t, i) => {
          if (now - t > 450) this.inputs[i] = {};
        });
        this.grid.step(this.inputs);
        this.grid.runs.slice(1).forEach((r) => r.drain());
        if (this.grid.done) {
          this.sync();
          this.draw();
          return;
        }
      } else {
        if (this.from) {
          const t = Math.min(1, ++this.blend / 3);
          this.visual = this.local.rivals.map((a, i) => {
            const b = this.from[i];
            return { x: b.x + (a.x - b.x) * t, z: b.z + (a.z - b.z) * t };
          });
        }
        // Predict only this car until the next independent host snapshot.
        if (this.local.time < this.grid.tick / 60 - 3 + 0.12 || this.local.phase === "countdown")
          this.local.update(1 / 60, input);
      }
      if (now >= this.next) {
        this.next = now + 50;
        if (this.host) this.sync();
        else this.net.input([input.steer, !!input.throttle, !!input.brake, !!input.boost, !!input.drift]);
        const watch = $("watch");
        watch.hidden = this.local.player.finish === null;
        if (!watch.hidden) {
          if (this.watching?.player.finish != null) {
            this.watching = null;
            ui.resetCamera();
          }
          watch.textContent = this.watching
            ? "Watching " +
              this.name(this.watching.player.slot) +
              " · " +
              names[this.watching.player.slot] +
              " ›"
            : "Watch drivers ›";
        }
        const seconds = Math.ceil((this.grid.limit - this.grid.tick) / 60);
        $("race-gap").textContent =
          (this.local.player.finish !== null ? "Finished · " : "") +
          (seconds <= 30
            ? seconds + "s left"
            : this.grid
                .order()
                .map((p) => (this.cfg.slots.includes(p.slot) ? this.name(p.slot) : "CPU " + names[p.slot]))
                .join("  ›  "));
      }
    }
  }
  openLobby(action, {
    slug: "racecar",
    version: "1.2.0",
    maxPlayers: 8,
    startLabel: "Set up race",
    start(...args) {
      race = new Race(...args);
    },
    input: (s, a) => race.command(s, a),
    state: (v) => race.receive(v),
    sync: () => race.sync(),
    frame() {},
    wait: (msg) => race.wait(msg),
    roster: (players, msg) => race.roster(players, msg),
    names() {
      if (!race.grid) race.draw();
    },
    checkpoint: () => race?.packet(),
    stop() {
      dialog.close();
      $("watch").hidden = true;
      ui.stop();
      race = null;
    },
  });
  return {
    display: (r) => race?.display(r) ?? r,
    step: (input, now) => race?.step(input, now),
    pause: () => race?.pause(),
  };
}
