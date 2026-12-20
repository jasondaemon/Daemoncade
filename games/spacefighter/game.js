import {
  rect,
  circle,
  gradient,
  stars,
  seed,
  hit,
  sprite,
  backdrop,
  clamp,
  colors,
  white,
  yellow,
  burst,
  text,
  tau,
} from "../shared/retro/art.mjs";
import { pilots, fly, hurt, drawPilot, scoreHit } from "../shared/retro/pilots.mjs";
const W = 360,
  H = 432;
const alien = [
  "..0...0../...000.../.0000000./010000010/000000000/.0022200./.0.....0./0.......0",
  "...000.../..01110../..00000../000000000/001101100/.0000000./..02220../.02...20.",
  ".0.....0./..0...0../.0000000./000101000/000000000/.0000000./.0.0.0.0./0..0.0..0",
];
const ship =
  ".....1...../.....0...../....000..../....010..../.0.01110.0./.000222000./00000000000/00110001100/0..2...2..0";
const craft =
  ".....00000...../...001111100.../..01100000110../.0000000000000./000220000022000/001002222200100/.0011111111100./..0..0...0..0..";
const sky = backdrop((c) => {
  gradient(c, W, H, "#070821", "#22153e", "#100c2b");
  const rand = seed(83);
  for (let i = 0; i < 300; i++) circle(c, rand() * W, rand() * H, rand() * 28, "#8a53ff06");
  c.save();
  c.translate(281, 123);
  c.rotate(-0.31);
  for (let y = -65; y <= 65; y++) {
    const r = Math.sqrt(65 * 65 - y * y);
    rect(c, -r, y, r * 2, 1, y % 9 < 2 ? "#53366b" : "#462e67");
    rect(c, r - 5, y, 6, 1, "#915289");
  }
  for (let y = 0; y < 6; y++) lineRing(c, y);
  c.restore();
});
function lineRing(c, y) {
  c.beginPath();
  c.ellipse(0, y, 104, 14, 0, 0, Math.PI);
  c.strokeStyle = y % 3 ? "#bd6790" : "#7b4e85";
  c.stroke();
}
function wave(s) {
  s.foes = [];
  s.fire = 55;
  if (s.stage % 4 === 0) {
    const hp = 40 + s.stage * 4 + (s.players.length - 1) * 30;
    s.foes.push({ x: 180, y: 68, home: 180, base: 68, type: 3, hp, max: hp, dive: false });
    return;
  }
  for (let r = 0; r < 3 + Math.min(2, Math.floor(s.stage / 3)); r++)
    for (let k = 0; k < 7; k++) {
      const x = 45 + k * 45,
        y = 47 + r * 34,
        type = (s.stage + r) % 3,
        hp = type === 2 ? 2 : 1;
      s.foes.push({ x, y, home: x, base: y, type, hp, max: hp, dive: false });
    }
}
function award(s, p, e, points) {
  scoreHit(s, p, e, points);
  if (Math.random() < 0.15 && s.items.length < 6)
    s.items.push({ x: e.x, y: e.y, type: Math.floor(Math.random() * 5) });
}
function damage(s, e, p, n) {
  if (e.hp <= 0) return;
  if ((e.hp -= n) <= 0) award(s, p, e, e.type === 3 ? 1000 : 100 + 50 * e.type);
}
export default {
  slug: "spacefighter",
  title: "Spacefighter",
  accent: "#ff9fdf",
  kind: "flight",
  W,
  H,
  online: true,
  modes: { solo: "Solo", local: "Local co-op" },
  actions: ["Missile", "Bomb"],
  hint: "Drag to fly. Auto-fire is on. Dodge the volleys.",
  help: "Move with WASD or arrows. M launches a seeker, B clears incoming fire. Player two uses arrows and K/L. Collect W for spread, S for shield, M for missiles, B for bombs or T for slow time. Every fourth wave brings a boss. Co-op shares hulls, each pilot scores their own hits.",
  make(o, demo) {
    const s = {
      stage: 1,
      players: pilots(o, H),
      foes: [],
      shots: [],
      enemy: [],
      items: [],
      fire: 55,
      slow: 0,
    };
    wave(s);
    if (demo) {
      s.shots = [
        { x: 180, y: 248, who: 0, vx: 0, vy: -5, rocket: false },
        { x: 180, y: 302, who: 0, vx: 0, vy: -5, rocket: false },
      ];
      s.enemy = [
        { x: 86, y: 190, vx: 0, vy: 1 },
        { x: 265, y: 226, vx: 0, vy: 1 },
      ];
      s.items.push({ x: 124, y: 260, type: 0 });
    }
    return s;
  },
  tick(s, input) {
    const level = s.opts.level,
      pace = (s.slow > 0 ? 0.55 : 1) * (0.83 + level * 0.17),
      t = s.age;
    if (s.slow > 0) s.slow--;
    s.players.forEach((p, i) => {
      const u = input[i];
      fly(p, u, 145, H - 18);
      if (p.cool-- <= 0) {
        for (let j = 1 - p.gun; j < p.gun; j++)
          s.shots.push({ x: p.x, y: p.y - 10, who: i, vx: j * 1.1, vy: -6, rocket: false });
        p.cool = 10;
      }
      if (u.a && p.missiles > 0 && p.reload <= 0) {
        p.missiles--;
        p.reload = 15;
        s.shots.push({ x: p.x, y: p.y - 14, who: i, vx: 0, vy: -6, rocket: true });
      }
      if (u.b && p.bombs > 0 && p.reload <= 0) {
        p.bombs--;
        p.reload = 30;
        s.enemy = [];
        for (const e of s.foes) damage(s, e, p, 1);
        burst(s, p.x, p.y, 2);
      }
    });
    for (const e of s.foes) {
      if (e.hp <= 0) continue;
      e.x = e.home + Math.sin(t * 0.022) * (e.type === 3 ? 108 : 22);
      if (e.dive) {
        e.y += (1.45 + s.stage * 0.08) * pace;
        if (e.y > H + 14) {
          e.dive = false;
          e.y = e.base;
        }
      } else e.y = e.base + 6 * Math.sin(t * 0.04 + e.home);
      for (const p of s.players) if (hit(e, p, e.type === 3 ? 34 : 16)) hurt(s, p);
    }
    if (--s.fire <= 0) {
      const live = s.foes.filter((e) => e.hp > 0);
      if (live.length) {
        const e = live[Math.floor(Math.random() * live.length)],
          boss = e.type === 3;
        if (!boss && Math.random() < 0.28) e.dive = true;
        // Alternate targets so a stationary pilot cannot hide in a cleared column.
        const pilot = s.players[Math.floor(t / 90) % s.players.length];
        const aim = clamp(((pilot.x - e.x) * 2.45) / Math.max(100, pilot.y - e.y), -2.2, 2.2);
        const drift = Math.random() < 0.65 ? aim : 0;
        for (let j = 0; j < (boss ? 14 : 1) && s.enemy.length < 90; j++)
          s.enemy.push({
            x: e.x,
            y: e.y + 8,
            vx: boss ? 2 * Math.cos((tau * j) / 14) : drift,
            vy: boss ? 2 * Math.sin((tau * j) / 14) : 2.45,
          });
      }
      s.fire = Math.max(13, 44 - 3 * s.stage - 6 * level);
    }
    s.shots = s.shots.filter((b) => {
      if (b.rocket) {
        const target = s.foes
          .filter((e) => e.hp > 0 && e.y < b.y)
          .sort((a, d) => Math.abs(a.x - b.x) - Math.abs(d.x - b.x))[0];
        if (target) b.vx = clamp((target.x - b.x) * 0.22, -5, 5);
      }
      b.x += b.vx;
      b.y += b.vy;
      const e = s.foes.find((e) => e.hp > 0 && hit(e, b, e.type === 3 ? 32 : 12));
      if (e) {
        damage(s, e, s.players[b.who], b.rocket ? 7 : 1);
        return false;
      }
      return b.y > -10 && b.x > 0 && b.x < W;
    });
    s.enemy = s.enemy.filter((b) => {
      b.x += b.vx * pace;
      b.y += b.vy * pace;
      const p = s.players.find((p) => hit(p, b, 10));
      if (p) {
        hurt(s, p);
        return false;
      }
      return b.x > 0 && b.x < W && b.y > 0 && b.y < H;
    });
    s.items = s.items.filter((b) => {
      b.y += 1.1;
      const p = s.players.find((p) => hit(p, b, 17));
      if (!p) return b.y < H;
      if (b.type === 0) p.gun = Math.min(3, p.gun + 1);
      if (b.type === 1) p.inv = 300;
      if (b.type === 2) p.missiles += 3;
      if (b.type === 3) p.bombs++;
      if (b.type === 4) s.slow = 330;
      scoreHit(s, p, b, 50);
      return false;
    });
    s.foes = s.foes.filter((e) => e.hp > 0);
    if (!s.foes.length) {
      s.enemy = [];
      s.stage++;
      wave(s);
    }
  },
  draw(c, s) {
    sky(c);
    stars(c, W, H, 135, s.age * 0.24);
    for (const e of s.foes) {
      const color = ["#ff86a0", "#7af3b0", "#caa2ff", yellow][e.type];
      sprite(
        c,
        e.type === 3 ? craft : alien[e.type],
        e.x,
        e.y,
        [color, "#231531", "#fff0ba"],
        e.type === 3 ? 5 : 2,
        Math.floor(s.age / 20) % 2,
      );
      if (e.type === 3) {
        rect(c, e.x - 36, e.y - 27, 72, 3, "#412948");
        rect(c, e.x - 36, e.y - 27, (72 * e.hp) / e.max, 3, yellow);
      }
    }
    for (const b of s.shots) {
      rect(c, b.x - 1, b.y - 4, b.rocket ? 5 : 2, 10, b.rocket ? yellow : colors[b.who]);
      rect(c, b.x, b.y - 4, 1, 4, white);
    }
    for (const b of s.enemy) {
      rect(c, b.x - 2, b.y - 5, 4, 10, "#ff5470");
      rect(c, b.x - 1, b.y, 2, 5, white);
    }
    for (const b of s.items) {
      circle(c, b.x, b.y, 9, yellow);
      text(c, "WSMBT"[b.type], b.x, b.y + 4, 12, "#281234");
    }
    for (const p of s.players) drawPilot(c, p, ship, s.age, true);
  },
  hud: (s) => "Wave " + s.stage + " · ♥ " + s.lives,
};
