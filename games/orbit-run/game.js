import {
  rect,
  circle,
  gradient,
  stars,
  line,
  backdrop,
  clamp,
  colors,
  white,
  yellow,
  burst,
  text,
  sprite,
  hit,
  tau,
} from "../shared/retro/art.mjs";
const W = 360,
  H = 360;
const sky = backdrop((c) => {
  gradient(c, W, H, "#140a2f", "#06071e");
  stars(c, W, H, 146);
});
const pos = (a, r) => ({ x: 180 + Math.cos(a) * r, y: 180 + Math.sin(a) * r });
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function wave(s) {
  s.left = s.stage % 5 ? 7 + s.stage : 1;
  s.delay = 35;
}
export default {
  slug: "orbit-run",
  title: "Orbit Run",
  accent: "#bb96ff",
  W,
  H,
  kind: "orbit",
  modes: { solo: "Tunnel run" },
  hint: "Drag around the rim. Line up your inward fire.",
  help: "Steer around the ring with a finger, mouse, A/D or arrows. Your ship fires automatically. Intercept spirals before they breach the rim and dodge the red shots. Face a guardian every fifth wave. Easy gives five lives, normal three and hard just one.",
  make(o, demo) {
    const s = {
      stage: 1,
      lives: [5, 3, 1][o.level],
      angle: Math.PI / 2,
      inv: 0,
      foes: [],
      shots: [],
      enemy: [],
    };
    wave(s);
    if (demo) {
      s.foes = [0.6, 2.6, 4.6, 5.5].map((a, i) => ({ a, r: 122 - i * 17, hp: 1 }));
      s.shots = [
        { a: s.angle, r: 107 },
        { a: s.angle, r: 75 },
      ];
    }
    return s;
  },
  tick(s, [p]) {
    if (s.inv) s.inv--;
    s.angle = turn(
      s.angle +
        (p.x < 0
          ? -(p.dx || -p.dy) * 0.047
          : clamp(turn(Math.atan2(p.y - 180, p.x - 180) - s.angle), -0.08, 0.08)),
    );
    if (s.age % 7 === 0) s.shots.push({ a: s.angle, r: 151 });
    if (s.left && --s.delay <= 0) {
      const boss = s.stage % 5 === 0;
      s.foes.push({
        r: 15,
        a: Math.random() * tau,
        v: (Math.random() < 0.5 ? -1 : 1) * (boss ? 0.012 : 0.017),
        boss,
        hp: boss ? 18 + s.stage : 1,
      });
      s.delay = Math.max(22, 81 - s.stage * 4 - s.opts.level * 8);
      s.left--;
    }
    const hurt = () => {
      if (!s.inv) {
        burst(s, ...Object.values(pos(s.angle, 157)), 3);
        s.inv = 90;
        if (!--s.lives) s.done = true;
      }
    };
    for (const b of s.shots) b.r -= 4;
    for (const e of s.foes) {
      e.a += e.v;
      e.r += e.boss ? (e.r < 68 ? 0.6 : 0) : Math.min(1.1, 0.35 + s.stage * 0.035 + s.opts.level * 0.11);
      const q = pos(e.a, e.r);
      for (const b of s.shots)
        if (b.r > 0 && hit(q, pos(b.a, b.r), e.boss ? 19 : 10)) {
          b.r = 0;
          burst(s, q.x, q.y, 2);
          if (!--e.hp) {
            s.score[0] += e.boss ? 1500 : 100;
            break;
          }
        }
      if (e.hp && s.age % (e.boss ? 38 : 154) === 0 && e.r < 124)
        s.enemy.push({ a: e.boss ? s.angle : e.a, r: e.r });
      if (e.hp && e.r >= 157) {
        hurt();
        e.hp = 0;
      }
    }
    s.foes = s.foes.filter((e) => e.hp);
    s.shots = s.shots.filter((b) => b.r > 9);
    s.enemy = s.enemy.filter((b) => {
      b.r += 1.7;
      if (b.r >= 151 && Math.abs(turn(b.a - s.angle)) < 0.087) {
        hurt();
        return false;
      }
      return b.r < 170;
    });
    if (!s.foes.length && !s.left) {
      s.stage++;
      wave(s);
      s.enemy = [];
    }
  },
  draw(c, s) {
    sky(c);
    const tone = ["#9163ff", "#ed4278", "#2db6de", "#63cd8b", "#ff994d"][(s.stage - 1) % 5];
    for (let i = 0; i < 24; i++) {
      const a = (i * tau) / 24,
        p = pos(a, 159),
        q = pos(a + 0.44, 14);
      line(c, q.x, q.y, p.x, p.y, tone + "70");
      circle(c, p.x, p.y, 2, tone);
    }
    for (let i = 0; i < 11; i++) {
      c.beginPath();
      c.arc(180, 180, i === 10 ? 159 : 14 + 141 * ((i + (s.age % 40) / 40) / 10) ** 2, 0, tau);
      c.lineWidth = i === 10 ? 2 : 1;
      c.strokeStyle = i === 10 ? tone : tone + "99";
      c.stroke();
    }
    circle(c, 180, 180, 14, "#040415");
    for (const e of s.foes) {
      const p = pos(e.a, e.r);
      sprite(
        c,
        ".0..0..0./.00.0.00./..00000../.0121210./000000000/..0...0../.0.....0.",
        p.x,
        p.y,
        ["#ff647d", white, "#311336"],
        e.boss ? 4 : 2,
      );
      if (e.boss) text(c, e.hp, p.x, p.y - 19);
    }
    for (const [list, col] of [
      [s.shots, colors[0]],
      [s.enemy, "#ff564b"],
    ])
      for (const b of list) {
        const p = pos(b.a, b.r);
        circle(c, p.x, p.y, 4, col);
        circle(c, p.x, p.y, 2, white);
      }
    const p = pos(s.angle, 158);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(s.angle - Math.PI / 2);
    if (s.inv) circle(c, 0, 0, 17, "#ffffff66");
    sprite(
      c,
      "....1..../...101.../..10001../.1002001./000222000/.0..1..0./....1....",
      0,
      0,
      [colors[0], white, "#2562a4"],
      3,
    );
    c.restore();
  },
  hud: (s) => "Wave " + s.stage + " · ♥ " + s.lives,
};
