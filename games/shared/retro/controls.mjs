import { clamp } from "./art.mjs";
import { $ } from "./view.mjs";
export const neutral = () => ({ dx: 0, dy: 0, x: -1, y: -1, a: false, b: false, queue: [] });
export function controls(g, run, play, pause) {
  const el = $("screen"),
    keys = new Set(),
    touches = new Map(),
    pad = $("pad"),
    inputs = [neutral(), neutral()];
  const dirs = [
      [-1, 0],
      [0, -1],
      [0, 1],
      [1, 0],
    ],
    arrows = ["ArrowLeft", "ArrowUp", "ArrowDown", "ArrowRight"],
    wasd = ["KeyA", "KeyW", "KeyS", "KeyD"];
  const local = () => run.s.opts.mode === "local";
  function clear() {
    keys.clear();
    inputs.forEach((p) => Object.assign(p, neutral()));
    for (const [id, t] of touches) if (t.el.hasPointerCapture(id)) t.el.releasePointerCapture(id);
    touches.clear();
  }
  function direction(p, x, y) {
    const next = Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y) || -1];
    // A long swipe must not fill the queue with copies of the same turn.
    if (g.slug === "snake" && p.queue.at(-1)?.every((v, i) => v === next[i])) return;
    if (p.queue.length < 3) p.queue.push(next);
  }
  function axes() {
    inputs.forEach((p, i) => {
      const held = (j) =>
        Number(
          ((!local() || i === 0) && keys.has(wasd[j])) ||
            ((!local() || i === 1) && keys.has(arrows[j])) ||
            [...touches.values()].some((t) => t.dir === j && t.i === i),
        );
      p.dx = held(3) - held(0);
      p.dy = held(2) - held(1);
      if (p.dx || p.dy) p.x = p.y = -1;
    });
  }
  addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
    const k = e.code;
    if (k === "KeyP") {
      if (!e.repeat && run.active) pause();
      return;
    }
    if (e.target.closest?.("button,select,input") && ["Space", "Enter"].includes(k)) return;
    if (k === "Enter" || (k === "Space" && (!run.active || run.paused))) {
      e.preventDefault();
      if (!e.repeat && (!run.active || run.paused)) play();
      return;
    }
    if (!run.playing()) return;
    const j = Math.max(arrows.indexOf(k), wasd.indexOf(k)),
      i = local() && (arrows.includes(k) || ["KeyK", "KeyL"].includes(k)) ? 1 : run.me,
      p = inputs[i];
    if (j < 0 && !["Space", "KeyM", "KeyB", "KeyK", "KeyL"].includes(k)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (j >= 0) {
      keys.add(k);
      axes();
      if (g.kind === "grid") direction(p, ...dirs[j]);
    } else if (k === "KeyB" || k === "KeyL") p.b = true;
    else p.a = true;
  });
  addEventListener("keyup", (e) => {
    if (keys.delete(e.code)) axes();
  });
  function point(e) {
    const r = el.getBoundingClientRect(),
      u = clamp((e.clientX - r.x) / r.width, 0, 1),
      v = clamp((e.clientY - r.y) / r.height, 0, 1);
    return run.rotate ? [(1 - v) * g.W, u * g.H] : [u * g.W, v * g.H];
  }
  function move(e, down = false) {
    if (!run.playing()) return;
    const [x, y] = point(e);
    if (down) {
      const i = local() ? Number(x > g.W / 2) : run.me;
      if ([...touches.values()].some((t) => t.el === el && t.i === i)) return;
      el.focus({ preventScroll: true });
      el.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, { el, x, y, i });
    }
    const t = touches.get(e.pointerId);
    if (!t && !(e.pointerType === "mouse" && !local() && g.kind !== "grid" && !touches.size)) return;
    const p = inputs[t?.i ?? run.me];
    if (g.kind === "grid") {
      if (Math.hypot(t.x - x, t.y - y) > 19) {
        direction(p, x - t.x, y - t.y);
        Object.assign(t, { x, y, swiped: true });
      }
    } else {
      p.x = x;
      p.y = clamp(y - (g.kind === "flight" && e.pointerType === "touch" ? 26 : 0), 0, g.H);
      if (down && g.kind === "aim") p.a = true;
    }
  }
  el.onpointerdown = (e) => {
    if (e.button === 0) move(e, true);
  };
  el.onpointermove = (e) => move(e);
  function release(e) {
    const t = touches.get(e.pointerId);
    if (!t) return;
    if (t.el === el && g.kind === "grid" && !t.swiped && e.type === "pointerup") {
      const s = run.s,
        n = (t.i && s.rival ? s.rival : s).snake?.[0];
      direction(
        inputs[t.i],
        t.x - (s.x ?? (n % 20) * 18 + 9),
        t.y - (s.snake ? Math.floor(n / 20) * 18 + 9 : s.row * 30 + 15),
      );
    }
    touches.delete(e.pointerId);
    if (t.el === el && e.type !== "pointerup") inputs[t.i].x = inputs[t.i].y = -1;
    axes();
  }
  function attach(b) {
    for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(k, release);
  }
  attach(el);
  function buttons() {
    pad.replaceChildren();
    const dualTurns = local() && (g.kind === "orbit" || g.slug === "snake");
    const names = dualTurns
      ? ["↶", "↷"]
      : g.actions || { grid: ["←", "↑", "↓", "→"], orbit: ["↶", "↷"] }[g.kind] || [];
    for (let i = 0; i < (local() && (g.actions || dualTurns) ? 2 : 1); i++)
      names.forEach((name, j) => {
        const b = document.createElement("button"),
          id = local() ? i : run.me;
        b.textContent = (local() ? "P" + (i + 1) + " " : "") + name;
        if (dualTurns) {
          b.style.color = i ? "#ff89b9" : "#56f5df";
          b.style.fontSize = "15px";
          b.style.padding = "2px";
        }
        b.ariaLabel = dualTurns
          ? "Player " + (i + 1) + (j ? " clockwise" : " counterclockwise")
          : g.actions
            ? b.textContent
            : g.kind === "grid"
              ? arrows[j]
              : j
                ? "Clockwise"
                : "Counterclockwise";
        if (g.kind === "orbit") {
          b.onpointerdown = (e) => {
            if (run.playing()) {
              b.setPointerCapture(e.pointerId);
              touches.set(e.pointerId, { el: b, i: id, dir: j ? 0 : 3 });
              axes();
            }
          };
          attach(b);
          b.onclick = (e) => {
            if (!e.detail && run.playing()) {
              const angle = run.s.angles[id] + (j ? 0.24 : -0.24);
              inputs[id].x = 180 + 150 * Math.cos(angle);
              inputs[id].y = 180 + 150 * Math.sin(angle);
            }
          };
        } else
          b.onclick = () => {
            if (!run.playing()) return;
            if (g.actions) inputs[id][j ? "b" : "a"] = true;
            else if (dualTurns) {
              const p = inputs[id],
                body = id ? run.s.rival : run.s;
              const [x, y] = p.queue.at(-1) || [body.dx, body.dy];
              direction(p, j ? -y : y, j ? x : -x);
            } else direction(inputs[id], ...dirs[j]);
          };
        pad.append(b);
      });
  }
  return { clear, inputs, buttons };
}
