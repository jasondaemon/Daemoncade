import {
  rect,
  circle,
  gradient,
  stars,
  sun,
  ridge,
  line,
  backdrop,
  approach,
  clamp,
  colors,
  white,
  yellow,
  burst,
} from "../shared/retro/art.mjs";
const W = 480,
  H = 300;
const sky = backdrop((c) => {
  gradient(c, W, H, "#090b28", "#5e2562", "#140c33");
  stars(c, W, 145, 90);
  sun(c, 240, 115, 64, "#ffbb68", "#fd668d");
  ridge(c, W, H, 145, 21, "#6e3260", 1);
  ridge(c, W, H, 158, 18, "#341c50", 2);
  ridge(c, W, H, 174, 15, "#160f36");
  rect(c, 0, 182, W, 118, "#100d2a");
  for (let i = -12; i <= 12; i++) line(c, 240 + i * 10, 182, 240 + i * 51, 300, "#38205c");
  for (const y of [182, 185, 190, 197, 207, 222, 243, 271, 299]) rect(c, 0, y, W, 1, "#432768");
  rect(c, 0, 0, W, H, "#09092350");
  for (const y of [3, 295]) rect(c, 0, y, W, 2, "#cb8afe");
  for (let y = 8; y < 295; y += 12) rect(c, 239, y, 2, 6, "#fff6");
});
const upright = backdrop((c) => {
  gradient(c, H, W, "#090b28", "#5e2562", "#140c33");
  stars(c, H, 225, 112);
  sun(c, 150, 182, 63, "#ffbb68", "#fd668d");
  ridge(c, H, W, 211, 16, "#6e3260", 1);
  ridge(c, H, W, 223, 18, "#341c50", 2);
  ridge(c, H, W, 236, 14, "#160f36");
  rect(c, 0, 244, H, W - 244, "#100d2a");
  for (let i = -10; i <= 10; i++) line(c, 150 + i * 9, 244, 150 + i * 65, 480, "#38205c");
  for (const y of [244, 248, 254, 262, 272, 286, 305, 331, 367, 415, 479]) rect(c, 0, y, H, 1, "#432768");
  rect(c, 0, 0, H, W, "#09092350");
  for (const x of [3, 295]) rect(c, x, 0, 2, W, "#cb8afe");
  for (let x = 8; x < 295; x += 12) rect(c, x, 239, 6, 2, "#fff6");
});
function serve(s, dir) {
  s.ball = { x: 240, y: 150, vx: dir * 3.2, vy: Math.random() * 3 - 1.5 };
  s.wait = 65;
  s.rally = 0;
  s.trail = [];
}
export default {
  slug: "paddle-duel",
  title: "Paddle Duel",
  accent: "#63f5e6",
  W,
  H,
  kind: "paddle",
  online: true,
  modes: { cpu: "Vs CPU", solo: "Wall ball", local: "Two players" },
  extra: { points: ["5", "9", "11"], ramp: ["On", "Off"] },
  hint: "Drag your paddle. Hit near an end to cut an angle.",
  help: "Move with W/S or ↑/↓. On a tall screen move across with A/D or ←/→. Two players can drag on opposite halves or split WASD and arrows. Wall ball counts returns until you miss. Online plays to five.",
  make(o, demo) {
    const s = {
      pads: [122, 187],
      target: 150,
      rally: 0,
      best: 0,
      wait: 0,
      trail: [],
      ball: { x: 0, y: 0, vx: 0, vy: 0 },
    };
    serve(s, -1);
    if (demo) {
      s.ball.x = 334;
      s.ball.y = 108;
      s.ball.vy = -1.4;
      s.wait = 0;
    }
    return s;
  },
  tick(s, input) {
    const b = s.ball,
      o = s.opts;
    for (let i = 0; i < 2; i++) {
      const p = input[i];
      if (i === 1 && o.mode === "cpu") {
        if (s.age % [19, 12, 6][o.level] === 0) {
          let y = b.vx < 0 ? 150 : b.y + (b.vy * (458 - b.x)) / b.vx;
          y = (((y - 8) % 568) + 568) % 568;
          s.target = 8 + Math.min(y, 568 - y) + (Math.random() - 0.5) * [85, 50, 28][o.level];
        }
        s.pads[i] = approach(s.pads[i], s.target, [2.25, 3.2, 4.4][o.level]);
      } else if (p.y >= 0) s.pads[i] = approach(s.pads[i], p.y, 8);
      else s.pads[i] += (p.dy || p.dx) * 5.5;
      s.pads[i] = clamp(s.pads[i], 34, 266);
    }
    if (s.wait > 0) {
      s.wait--;
      return;
    }
    s.trail.push({ x: b.x, y: b.y });
    if (s.trail.length > 7) s.trail.shift();
    b.x += b.vx;
    b.y += b.vy;
    if (b.y < 10 || b.y > 290) {
      b.y = clamp(b.y, 10, 290);
      b.vy *= -1;
    }
    const i = Number(b.vx > 0),
      dist = i ? W - b.x : b.x;
    if (dist <= 24 && dist + Math.abs(b.vx) > 24) {
      const wall = i === 1 && o.mode === "solo",
        delta = b.y - s.pads[i];
      if (wall || Math.abs(delta) <= 34) {
        b.x = i ? 456 : 24;
        if (wall) {
          s.score[0]++;
          b.vx *= -1;
        } else {
          s.best = Math.max(s.best, ++s.rally);
          const angle = clamp(delta / 34, -1, 1) * 1.02,
            speed = Math.min(7.9, 3.75 + (o.ramp === "On" ? s.rally * 0.18 : 0));
          b.vx = (i ? -1 : 1) * Math.cos(angle) * speed;
          b.vy = Math.sin(angle) * speed;
        }
        burst(s, b.x, b.y, i);
      }
    }
    if (dist < -5) {
      if (o.mode === "solo") {
        s.done = true;
        return;
      }
      s.score[1 - i]++;
      burst(s, i ? 465 : 15, b.y, 2);
      if (s.score[1 - i] >= Number(o.points)) s.done = true;
      else serve(s, i ? 1 : -1);
    }
  },
  draw(c, s, demo) {
    if (c.canvas.width < c.canvas.height) {
      c.save();
      c.setTransform(2, 0, 0, 2, 0, 0);
      upright(c);
      c.restore();
    } else sky(c);
    for (let i = 0; i < 2; i++) {
      const x = i ? 461 : 11,
        wall = i && s.opts.mode === "solo",
        y = wall ? 6 : s.pads[i] - 29,
        h = wall ? 288 : 58;
      rect(c, x - 3, y - 3, 14, h + 6, colors[i] + "35");
      rect(c, x, y, 8, h, colors[i]);
      rect(c, x + 2, y + 2, 3, h - 4, white);
    }
    const b = s.ball;
    for (let i = 0; i < 7; i++) {
      const pt = demo ? { x: b.x - (7 - i) * 6, y: b.y + (7 - i) * 3 } : s.trail[i];
      if (pt) circle(c, pt.x, pt.y, 1 + i * 0.55, "#ffd58288");
    }
    circle(c, b.x, b.y, 8, "#ffd88144");
    circle(c, b.x, b.y, 5, yellow);
    circle(c, b.x - 1, b.y - 1, 3, white);
  },
  hud: (s) =>
    s.opts.mode === "solo" ? "Wall ball" : s.wait ? "Serve · " + Math.ceil(s.wait / 60) : "Rally " + s.rally,
  summary: (s) => "Longest rally " + s.best,
};
