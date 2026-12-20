import { openLobby } from "../../arcade/rooms/lobby.mjs?v=r42";
import { Grid, validDrive, validGrid, drive, paints } from "./grid.js?v=42";
import { CIRCUITS } from "./career.js?v=39";
const $ = (id) => document.getElementById(id);
const names = ["Cyan", "Red", "Gold", "Lime"];
export function connect(action, ui) {
  let race;
  const dialog = $("grid");
  dialog.oncancel = (e) => e.preventDefault();
  CIRCUITS.forEach((c, i) =>
    c.tracks.forEach((t, j) => $("track").add(new Option(c.name + " · " + t, i * 4 + j))),
  );
  class Race {
    constructor(self, players, net, leave, finish, saved) {
      this.host = self.role === "host";
      this.slot = self.slot;
      this.net = net;
      this.finish = finish;
      this.cfg = { track: 0, laps: 1, spec: 0, slots: players.map((p) => p.slot) };
      this.ready = [];
      this.inputs = [];
      this.seen = [];
      this.next = 0;
      this.msg = "";
      this.hold = false;
      $("quit-grid").onclick = leave;
      for (const key of ["track", "laps", "spec"]) {
        $(key).disabled = !this.host;
        $(key).onchange = () => {
          if (!this.host || this.grid) return;
          this.cfg[key] = Number($(key).value);
          this.ready = [];
          this.sync();
          this.draw();
        };
      }
      $("launch").onclick = () => {
        ui.unlock();
        if (this.grid?.done) {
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
          this.net.input(["ready", this.cfg.track, this.cfg.spec, this.cfg.laps]);
          return;
        }
        if (!this.complete()) return;
        this.grid = new Grid(this.cfg);
        this.sync();
        this.draw();
      };
      if (this.host && saved) this.receive(saved, true);
      else this.draw();
      this.sync();
    }
    complete() {
      return this.cfg.slots.slice(1).every((s) => this.ready.includes(s));
    }
    get local() {
      return this.grid.runs[this.cfg.slots.indexOf(this.slot)];
    }
    packet() {
      return { cfg: this.cfg, ready: this.ready, hold: this.hold, data: this.grid?.pack() || null };
    }
    sync() {
      if (this.host) this.net.state(this.packet());
    }
    receive(v, restore = false) {
      if (
        (this.host && !restore) ||
        !validGrid(v?.cfg) ||
        !v.cfg.slots.includes(this.slot) ||
        !Array.isArray(v.ready) ||
        v.ready.length > 4 ||
        !v.ready.every((i) => v.cfg.slots.includes(i))
      )
        return;
      const prev = this.grid;
      const previousRivals = prev ? this.local.rivals : null;
      if (prev && (!v.data || JSON.stringify(v.cfg) !== JSON.stringify(this.cfg))) return;
      if (v.data) {
        const g = prev || new Grid(v.cfg);
        if (!g.restore(v.data)) return;
        this.grid = g;
      }
      const hold = !!v.hold || (restore && !!this.grid);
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
      if (
        !this.grid &&
        a[0] === "ready" &&
        a[1] === this.cfg.track &&
        a[2] === this.cfg.spec &&
        a[3] === this.cfg.laps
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
      ui.stop();
      $("setup").hidden = !!g;
      for (const k of ["track", "spec", "laps"]) $(k).value = this.cfg[k];
      const rows = g ? g.order() : this.cfg.slots.map((slot) => ({ slot }));
      $("drivers").replaceChildren(
        ...rows.map(({ slot, finish, z }, i) => {
          const row = document.createElement("li");
          row.style.borderColor = paints[slot];
          row.textContent =
            (g ? i + 1 + " · " : "") +
            this.net.display(slot) +
            " · " +
            names[slot] +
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
          tie = rows[1].finish === first.finish && rows[1].z === first.z;
        this.title = tie ? "Photo finish · Draw" : this.net.display(first.slot) + " wins!";
        this.outcome =
          tie && this.local.player.finish === first.finish && this.local.player.z === first.z
            ? "draw"
            : first.slot === this.slot
              ? "win"
              : "loss";
        this.summary =
          g.runs[0].route.name +
          " · " +
          (first.finish === null ? "Distance at timeout" : ui.time(first.finish));
        this.net.record(this.outcome);
      }
      $("grid-title").textContent = done ? this.title : g ? "Race paused" : "Starting grid";
      $("grid-note").textContent =
        this.msg ||
        (done
          ? this.summary
          : g
            ? "The host can resume for everyone."
            : "Equal cars · Ghost contact · Slipstream and drift to refill nitro");
      go.disabled = !done && (!!this.msg || (g ? !this.host : this.host && !this.complete()));
      go.textContent = done
        ? "Rematch lobby"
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
        const seconds = Math.ceil((this.grid.limit - this.grid.tick) / 60);
        $("race-gap").textContent =
          (this.local.player.finish !== null ? "Finished · " : "") +
          (seconds <= 30
            ? seconds + "s left"
            : this.grid
                .order()
                .map((p) => this.net.display(p.slot))
                .join("  ›  "));
      }
    }
  }
  openLobby(action, {
    slug: "racecar",
    version: "1.1.0",
    maxPlayers: 4,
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
