import { openLobby } from "../../arcade/rooms/lobby.mjs?v=apex1";
import { courses, paints, rank, score, validGrid } from "./grid.js?v=5";
const $ = (id) => document.getElementById(id);
export function connect(action) {
  let grid,
    host,
    players,
    me,
    net,
    finish,
    timer,
    deadline,
    loaded,
    launched,
    ready,
    waitingSince,
    closed = false;
  const stage = $("stage"),
    slots = () => players.map((p) => p.slot);
  const board = $("board"),
    setup = $("setup"),
    screen = $("world"),
    api = () => {
      const car = screen.contentWindow?.apexDriver;
      return car?.heat === grid.heat && car.track === courses[grid.index].id ? car : null;
    };
  for (const [i, c] of courses.entries()) $("course").add(new Option(c.name, i));
  function refreshTimes() {
    const first = Number($("course").value);
    const canSprint = Array.from(
      { length: Number($("rounds").value) },
      (_, i) => courses[(first + i) % courses.length],
    ).every((c) => c.definition);
    const times = $("duration");
    times.options[0].disabled = !canSprint;
    if (!canSprint && times.value === "60") times.value = "180";
  }
  $("course").onchange = $("rounds").onchange = refreshTimes;
  refreshTimes();
  function load() {
    loaded = grid.heat;
    waitingSince = performance.now();
    launched = false;
    ready = new Set();
    setup.hidden = true;
    stage.hidden = false;
    screen.src =
      "?track=" +
      courses[grid.index].id +
      "&heat=" +
      loaded +
      "&seat=" +
      me +
      (grid.duration === 60 ? "&sprint=1" : "");
  }
  function next(index, heat, rounds, duration, points = Array(8).fill(0)) {
    grid = {
      index,
      heat,
      rounds,
      duration,
      points,
      best: Array(8).fill(0),
      poses: Array(8).fill(null),
      phase: "loading",
      left: 0,
    };
    load();
    sync();
  }
  function sync() {
    if (host && grid && !closed) net.state(grid);
  }
  function standings(final) {
    return rank(slots(), grid.best, grid.points, final).map((slot, i) => {
      const b = grid.best[slot],
        pose = grid.poses[slot];
      return (
        i +
        1 +
        "  " +
        net.display(slot) +
        (slot === me ? " •" : "") +
        "   " +
        (b ? b.toFixed(3) + "s" : pose ? "G" + pose[7] : "—") +
        (grid.rounds === 3 ? "   " + grid.points[slot] + "pt" : "")
      );
    });
  }
  function draw() {
    const { phase, left, duration, heat, index } = grid;
    $("clock").textContent =
      courses[index].name +
      "   " +
      (phase === "loading"
        ? "Loading grid…"
        : phase === "live"
          ? Math.ceil(Math.min(left / 1000, duration)) + "s  ·  " + (heat + 1) + "/" + grid.rounds
          : "Results");
    board.textContent = standings(phase === "end").join("\n");
    stage.classList.toggle("podium", phase === "podium" || phase === "end");
    if (phase === "end" && !closed) {
      closed = true;
      clearInterval(timer);
      const order = rank(slots(), grid.best, grid.points, true);
      const outcome = (s) => (grid.rounds === 3 ? grid.points[s] : grid.best[s]);
      const winners = order.filter((s) => outcome(s) === outcome(order[0]));
      finish(
        !outcome(order[0]) ? "No timed finish" : winners.map(net.display).join(" & ") + " on top",
        standings(true).join("\n"),
        !outcome(order[0]) || (winners.length > 1 && winners.includes(me))
          ? "draw"
          : winners.includes(me)
            ? "win"
            : "loss",
      );
    }
  }
  // The joiner's first live frame can arrive between timer ticks. Give the
  // canvas keyboard focus before displaying the clock on that same frame.
  function launchDriver(car) {
    if (!car || launched === car) return;
    screen.focus();
    car.begin(Math.max(0, grid.left / 1000 - grid.duration));
    launched = car;
  }
  function receive(g) {
    if (host || closed || !validGrid(g)) return;
    grid = g;
    if (loaded !== g.heat) load();
    if (grid.phase === "live") launchDriver(api());
    draw();
  }
  function input(slot, msg) {
    if (!host || !grid || !slots().includes(slot) || !Array.isArray(msg) || msg[0] !== grid.heat) return;
    if (msg[1] === "ready") ready.add(slot);
    else score(grid, slot, msg[1]);
  }
  function tick() {
    if (!grid || closed) return;
    const car = api(),
      now = performance.now();
    if (grid.phase === "loading" && car) {
      if (host) ready.add(me);
      else net.input([grid.heat, "ready"]);
      if (host && (slots().every((s) => ready.has(s)) || now - waitingSince > 90000)) {
        grid.phase = "live";
        deadline = now + 3000 + grid.duration * 1000;
      }
    }
    if (host && grid.phase === "live") {
      grid.left = Math.max(0, deadline - now);
      if (!grid.left) {
        rank(slots(), grid.best, grid.points).forEach((s) => {
          if (grid.best[s])
            grid.points[s] += slots().filter((j) => !grid.best[j] || grid.best[j] >= grid.best[s]).length;
        });
        grid.phase = grid.heat + 1 === grid.rounds ? "end" : "podium";
        deadline = now + 5500;
      }
    } else if (host && grid.phase === "podium" && now >= deadline) {
      next((grid.index + 1) % courses.length, grid.heat + 1, grid.rounds, grid.duration, grid.points);
      return;
    }
    if (car && grid.phase === "live") {
      launchDriver(car);
      const pose = car.pose();
      if (host) score(grid, me, pose);
      else net.input([grid.heat, pose]);
      car.rivals(grid.poses, paints);
    }
    if (host) {
      sync();
      draw();
    }
  }
  openLobby(action, {
    slug: "apex-run",
    version: "1.0.0",
    maxPlayers: 8,
    startLabel: "Choose course",
    start(self, list, transport, leave, done, saved) {
      closed = false;
      host = self.role === "host";
      me = self.slot;
      players = list;
      net = transport;
      finish = done;
      loaded = -1;
      grid = null;
      setup.hidden = false;
      $("options").hidden = !host;
      $("notice").textContent = host ? "Set the challenge" : "Waiting for host…";
      $("leave").onclick = $("quit").onclick = leave;
      $("launch").onclick = () => {
        if (host && !grid) next(+$("course").value, 0, +$("rounds").value, +$("duration").value);
      };
      if (host && validGrid(saved)) {
        grid = saved;
        load();
        deadline = performance.now() + saved.left;
      }
      timer = setInterval(tick, 100);
    },
    input,
    state: receive,
    sync,
    checkpoint: () => grid || {},
    frame() {},
    names() {},
    wait(msg) {
      $("clock").textContent = msg;
    },
    roster(p, msg) {
      players = p;
      $("notice").textContent = msg || "Private grid";
    },
    stop() {
      closed = true;
      clearInterval(timer);
      screen.src = "about:blank";
      stage.hidden = setup.hidden = true;
    },
  });
}
