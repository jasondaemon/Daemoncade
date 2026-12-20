import {
  rect,
  sprite,
  backdrop,
  gradient,
  seed,
  colors,
  white,
  yellow,
  burst,
} from "../shared/retro/art.mjs";
const W = 360,
  H = 360,
  N = 20,
  S = 18;
const garden = backdrop((c) => {
  gradient(c, W, H, "#0a2c28", "#102337");
  const r = seed(51);
  for (let i = 0; i < 400; i++) {
    const x = (i % N) * S,
      y = Math.floor(i / N) * S;
    if ((i + Math.floor(i / N)) % 2) rect(c, x, y, S, S, "#76cc8c0b");
    if (r() < 0.21) {
      rect(c, x + 7, y + 9, 2, 3, "#84e0772a");
      rect(c, x + 10, y + 7, 2, 4, "#84e0772a");
    }
  }
});
function place(s) {
  const free = new Set(Array.from({ length: 400 }, (_, i) => i));
  for (const p of s.snake) free.delete(p);
  for (const p of s.rival?.snake || []) free.delete(p);
  free.delete(s.food);
  free.delete(s.bonus);
  return [...free][Math.floor(Math.random() * free.size)] ?? -1;
}
function advance(s, p) {
  while (p.queue.length) {
    const [x, y] = p.queue.shift();
    if (x * s.dx + y * s.dy !== 0) continue;
    s.dx = x;
    s.dy = y;
    break;
  }
  const old = s.snake[0],
    x = (old % N) + s.dx,
    y = Math.floor(old / N) + s.dy;

  return { x, y };
}
function battle(s, inputs) {
  // Plan both moves against the same board. Only a growing tail stays occupied.
  const snakes = [s, s.rival];
  const moves = snakes.map((player, i) => {
    const { x, y } = advance(player, inputs[i]),
      n = y * N + x;
    const wall = x < 0 || x >= N || y < 0 || y >= N;
    return { x, y, n, wall, eats: !wall && (n === s.food || n === s.bonus) };
  });
  const occupied = new Set();
  snakes.forEach((player, i) => {
    for (const cell of player.snake.slice(0, moves[i].eats ? player.snake.length : -1)) occupied.add(cell);
  });
  const crash = moves.map(
    (m, i) => m.wall || occupied.has(m.n) || (!moves[1 - i].wall && moves[1 - i].n === m.n),
  );
  if (crash.some(Boolean)) {
    s.done = true;
    s.winner = crash[0] === crash[1] ? -1 : crash[0] ? 1 : 0;
    crash.forEach((hit, i) => {
      if (hit) {
        const n = snakes[i].snake[0];
        burst(s, (n % N) * S + 9, Math.floor(n / N) * S + 9, 3);
      }
    });
    return;
  }
  snakes.forEach((player, i) => {
    const m = moves[i];
    if (!m.eats) player.snake.pop();
    else {
      s.score[i] += 10;
      burst(s, m.x * S + 9, m.y * S + 9, i);
    }
    player.snake.unshift(m.n);
  });
  if (moves.some((m) => m.n === s.food)) s.food = place(s);
  if (moves.some((m) => m.n === s.bonus)) s.bonus = place(s);
  if (s.food < 0 && s.bonus < 0) {
    s.done = true;
    s.winner = s.score[0] === s.score[1] ? -1 : Number(s.score[1] > s.score[0]);
  }
  s.speed = Math.min(11, 5 + s.opts.level + Math.floor((s.snake.length + s.rival.snake.length - 8) / 5));
}
export default {
  slug: "snake",
  title: "Snake",
  accent: "#baf764",
  W,
  H,
  kind: "grid",
  online: true,
  roomRules:
    "Last snake alive wins. Host is teal and guest is pink. Avoid walls and both tails. A simultaneous crash is a draw.",
  modes: { wrap: "Wrap edges", solid: "Solid walls", local: "Battle · 2 players" },
  hint: "Swipe or tap a direction. Apples grow your snake.",
  help: "Turn with arrows, WASD or swipes. Apples score 10, golden pears score 30. As you grow you move faster. In wrap mode the opposite edge is a shortcut. Fill the board to win. Battle uses solid walls. P1 swipes on the left or uses WASD. P2 swipes on the right or uses arrows. Each apple adds 10 points and grows your tail. Avoid both snakes. Last survivor wins, even with fewer points. Simultaneous crashes draw.",
  make(o, demo) {
    const s = {
      snake: demo
        ? [
            148, 147, 146, 145, 144, 143, 142, 162, 182, 202, 222, 242, 262, 263, 264, 265, 266, 267, 268,
            269, 270, 250, 230, 210,
          ]
        : [210, 209, 208, 207],
      dx: 1,
      dy: 0,
      tick: 0,
      bonus: -1,
      food: 155,
      speed: 5 + o.level,
    };
    if (["local", "online"].includes(o.mode))
      return {
        ...s,
        snake: [264, 263, 262, 261],
        rival: { snake: [135, 136, 137, 138], dx: -1, dy: 0 },
        winner: -1,
        food: 269,
        bonus: 130,
        ready: demo ? 0 : 150,
      };
    if (demo) s.bonus = 286;
    else s.food = place(s);
    return s;
  },
  tick(s, inputs) {
    if (s.ready > 0) {
      s.ready--;
      return;
    }
    if (++s.tick < 60 / s.speed) return;
    s.tick = 0;
    if (s.rival) return battle(s, inputs);
    const { x, y } = advance(s, inputs[0]);
    const n = ((x + N) % N) + ((y + N) % N) * N;
    const eating = n === s.food || n === s.bonus;
    if (
      (s.opts.mode === "solid" && (x < 0 || x >= N || y < 0 || y >= N)) ||
      s.snake.slice(0, eating ? s.snake.length : -1).includes(n)
    ) {
      s.done = true;
      return;
    }
    if (!eating) s.snake.pop();
    s.snake.unshift(n);
    if (!eating) return;
    s.score[0] += n === s.bonus ? 30 : 10;
    burst(s, x * S + 9, y * S + 9, 2);
    if (s.snake.length === 400) {
      s.done = true;
      return;
    }
    if (n === s.food) {
      s.food = place(s);
      if (s.food === -1) {
        s.food = s.bonus;
        s.bonus = -1;
      }
      if (s.bonus === -1 && Math.random() < 0.22) s.bonus = place(s);
    } else s.bonus = -1;
    s.speed = Math.min(
      11 + 2 * s.opts.level,
      5 + s.opts.level + Math.floor(s.score[0] / (50 - s.opts.level * 10)),
    );
  },
  draw(c, s) {
    garden(c);
    c.strokeStyle = s.rival || s.opts.mode === "solid" ? "#ff967a" : "#5ec882";
    c.lineWidth = 3;
    c.strokeRect(0, 0, W, H);
    for (const n of [s.food, s.bonus])
      if (n >= 0)
        sprite(
          c,
          s.rival || n === s.food
            ? "....01./...01../.22222./2212222/2222222/2222222/.22222."
            : "....0../...00../..222../..222../.21222./2222222/.22222.",
          (n % N) * S + 9,
          Math.floor(n / N) * S + 9,
          ["#9ddd5d", white, s.rival || n === s.food ? "#ff546a" : yellow],
        );
    const drawSnake = (body, id) =>
      body.snake.forEach((n, i) => {
        const x = (n % N) * S + 9,
          y = Math.floor(n / N) * S + 9;
        const col = s.rival
          ? i === 0
            ? white
            : colors[id]
          : i === 0
            ? "#dcff72"
            : i % 4 === 0
              ? "#52c56d"
              : "#7ce76a";
        rect(c, x - 8, y - 7, 16, 15, col);
        rect(c, x - 6, y - 8, 12, 16, col);
        rect(c, x - 6, y + 5, 12, 3, "#16463766");
        rect(c, x - 5, y - 6, 7, 2, "#ffffff55");
        if (id && i) rect(c, x - 2, y - 2, 4, 4, "#732654");
        if (!i)
          for (const v of [-1, 1]) {
            const X = x + 3 * body.dx + 4 * body.dy * v,
              Y = y + 3 * body.dy + 4 * body.dx * v;
            rect(c, X - 2, Y - 2, 5, 5, white);
            rect(c, X - 1, Y - 1, 3, 3, "#10122b");
          }
      });
    drawSnake(s, 0);
    if (s.rival) drawSnake(s.rival, 1);
  },
  hud: (s) => (s.ready ? "Ready " + Math.ceil(s.ready / 60) : "Speed " + s.speed),
  summary: (s) =>
    s.rival
      ? "Lengths " + s.snake.length + " / " + s.rival.snake.length
      : s.snake.length === 400
        ? "Garden cleared!"
        : "Length " + s.snake.length,
};
