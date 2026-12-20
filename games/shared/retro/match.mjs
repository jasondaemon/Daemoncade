import { openLobby } from "../../../arcade/rooms/lobby.mjs?v=stable-batch-1";
import { pack, unpack, validInput } from "./wire.mjs?v=2";
import { neutral } from "./controls.mjs?v=2";
export function match(action, g, r, control, begin, render, finish) {
  let net,
    leave,
    last = 0,
    received = 0,
    prev = null,
    when = 0;
  const guest = control.inputs[1];
  function sync() {
    if (net && !r.me && !r.wait) net.state([r.paused, pack(g.slug, r.s)]);
  }
  function setPause(value) {
    if (!r.active || r.wait) return;
    control.clear();
    if (r.me) {
      net.input([value]);
      return;
    }
    r.paused = value;
    sync();
    render();
  }
  function wait(reason) {
    r.wait = reason;
    control.clear();
    render();
  }
  openLobby(action, {
    slug: g.slug,
    version: "1.1.0",
    maxPlayers: 2,
    checkpoint: () => pack(g.slug, r.s),
    start(self, players, transport, exit, result, saved) {
      if (players.length !== 2) throw Error("Missing seat");
      net = transport;
      leave = exit;
      r.result = result;
      r.me = Number(self.role !== "host");
      r.name = (i) => transport.display(players[i].slot);
      prev = null;
      r.wait = r.me ? "Connecting…" : "";
      begin();
      if (saved && !r.me) {
        const restored = unpack(g.slug, saved, r.s.opts);
        if (!restored) throw Error("Invalid checkpoint");
        r.s = restored;
        r.paused = !r.s.done;
      }
      render();
      sync();
      if (r.s.done) finish();
    },
    wait,
    names: render,
    frame() {},
    sync,
    stop() {
      r.active = false;
      control.clear();
      net = null;
    },
    roster(players, reason) {
      if (players.length < 2) {
        if (r.active) {
          r.active = false;
          control.clear();
          r.result("Player left", "The other player left the match.", null);
        }
        return;
      }
      if (reason && !r.me) r.paused = true;
      wait(reason);
      sync();
    },
    input(slot, v) {
      if (!r.active || !slot || r.wait) return;
      if (Array.isArray(v) && v.length === 1 && typeof v[0] === "boolean") {
        if (r.paused !== v[0] && (!document.hidden || v[0])) setPause(v[0]);
        return;
      }
      if (r.paused) return;
      if (g.slug === "snake") {
        if (
          Array.isArray(v) &&
          v.length === 2 &&
          v.every(Number.isInteger) &&
          Math.abs(v[0]) + Math.abs(v[1]) === 1 &&
          guest.queue.length < 3
        )
          guest.queue.push(v);
        return;
      }
      if (!validInput(v, g)) return;
      [guest.dx, guest.dy, guest.x, guest.y] = v;
      guest.a ||= v[4];
      guest.b ||= v[5];
      received = performance.now();
    },
    state(v) {
      if (!r.active || !Array.isArray(v) || typeof v[0] !== "boolean") return;
      const s = unpack(g.slug, v[1], r.s.opts);
      if (!s || s.age < r.s.age) return;
      if (v[0] !== r.paused) control.clear();
      prev = r.wait || v[0] || s.done ? null : r.s;
      when = performance.now();
      r.s = s;
      r.paused = v[0];
      r.wait = "";
      render();
      if (s.done) finish();
    },
  });
  return {
    sync,
    setPause,
    exit() {
      if (leave && confirm(r.me ? "Leave match?" : "End the room for both players?")) leave();
    },
    update(now) {
      if (!net || !r.playing()) return;
      if (!r.me && g.slug !== "snake" && now - received > 400) Object.assign(guest, neutral());
      if (now - last < 47) return;
      last = now;
      if (!r.me) sync();
      else {
        const p = guest;
        if (g.slug === "snake") {
          if (p.queue.length) net.input(p.queue.shift());
          return;
        }
        net.input([p.dx, p.dy, p.x, p.y, p.a, p.b]);
        p.a = p.b = false;
      }
    },
    interpolate() {
      const s = r.s;
      if (!prev || prev.stage !== s.stage) return s;
      const a = Math.min(1, (performance.now() - when) / 50);
      const lerp = (x, y) => x + (y - x) * a;
      const mix = (p, q) =>
        !p || Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > 48
          ? q
          : { ...q, x: lerp(p.x, q.x), y: lerp(p.y, q.y) };
      if (s.ball)
        return { ...s, ball: mix(prev.ball, s.ball), pads: s.pads.map((y, i) => lerp(prev.pads[i], y)) };
      if (s.angles) {
        const blend = (x, y) => x + a * Math.atan2(Math.sin(y - x), Math.cos(y - x));
        const orbit = { ...s, angles: s.angles.map((n, i) => blend(prev.angles[i], n)) };
        for (const key of ["shots", "enemy", "foes"]) {
          if (s[key].length !== prev[key].length) continue;
          orbit[key] = s[key].map((b, i) => {
            const old = prev[key][i];
            if (old.who !== b.who || Math.abs(old.r - b.r) > 18 || Math.cos(old.a - b.a) < 0.96) return b;
            return { ...b, a: blend(old.a, b.a), r: lerp(old.r, b.r) };
          });
        }
        return orbit;
      }
      const view = { ...s };
      for (const key of ["players", "shots", "enemy", "foes", "pests"])
        if (s[key] && s[key].length === prev[key].length)
          view[key] = s[key].map((p, i) => mix(prev[key][i], p));
      return view;
    },
  };
}
