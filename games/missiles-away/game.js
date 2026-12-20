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
  text,
  sprite,
  hit,
} from "../shared/retro/art.mjs";
const W = 360,
  H = 400,
  ground = 362;
const sky = backdrop((c) => {
  gradient(c, W, H, "#090d2e", "#4a387b", "#f67568");
  stars(c, W, 208, 106);
  sun(c, 90, 300, 48, "#ffdc88", "#ffb66f");
  ridge(c, W, H, 310, 27, "#74407e");
  ridge(c, W, H, 325, 19, "#3a2854", 2);
  ridge(c, W, H, 344, 13, "#191c39", 1);
  rect(c, 0, ground, W, H, "#0d1028");
  rect(c, 0, ground, W, 2, "#ffb770");
});
const silo = [20, 180, 340],
  city = [55, 97, 137, 223, 263, 305];
function inbound(s, x = Math.random() * W, y = 0, type = 0) {
  const targets = [...silo.filter((_, i) => s.ammo[i]), ...city.filter((_, i) => s.cities[i])];
  const goal = targets[Math.floor(Math.random() * targets.length)] ?? 180;
  s.incoming.push({ x, y, ox: x, oy: y, goal, type });
}
function blast(s, p) {
  s.clouds.push({ x: p.x, y: p.y, t: 0, r: 3 });
  burst(s, p.x, p.y, 2);
}
export default {
  slug: "missiles-away",
  title: "Missiles Away",
  accent: "#ffb472",
  W,
  H,
  kind: "aim",
  modes: { solo: "City defense" },
  hint: "Tap ahead of a missile to start a chain reaction.",
  help: "Tap or click to launch. On a keyboard, aim with arrows or WASD and fire with Space. Each silo holds ten interceptors per wave. Protect at least one city. Later waves add bombers, splitting warheads and smart missiles that dodge blasts. Spare ammo and surviving cities earn points.",
  make(o, demo) {
    const s = {
      ammo: [10, 10, 10],
      cities: city.map(() => true),
      incoming: [],
      shots: [],
      clouds: [],
      aim: { x: 180, y: 184 },
      left: 9,
      next: 36,
      bomber: null,
      bonus: 0,
    };
    if (demo) {
      for (let i = 0; i < 5; i++) {
        inbound(s, 25 + i * 81);
        Object.assign(s.incoming[i], { x: 63 + i * 55, y: [110, 201, 72, 153, 101][i] });
      }
      s.shots.push({ x: 202, y: 244, ox: 180, oy: 356 });
      s.clouds.push({ x: 99, y: 166, t: 20, r: 30 });
      s.bomber = { x: 258, y: 49 };
    }
    return s;
  },
  tick(s, [u]) {
    const a = s.aim;
    a.x = clamp(u.x >= 0 ? u.x : a.x + u.dx * 4, 2, W - 2);
    a.y = clamp(u.y >= 0 ? u.y : a.y + u.dy * 4, 5, 341);
    if (s.bonus) {
      if (!--s.bonus) {
        s.stage++;
        s.ammo.fill(10);
        s.left = Math.min(36, 7 + 2 * s.stage);
        s.next = 30;
        s.clouds = [];
        if (s.stage >= 2) s.bomber = { x: -10, y: 58 };
      }
      return;
    }
    if (u.a) {
      const i = [0, 1, 2]
        .filter((i) => s.ammo[i])
        .sort((i, j) => Math.abs(silo[i] - a.x) - Math.abs(silo[j] - a.x))[0];
      if (i !== undefined) {
        s.ammo[i]--;
        s.shots.push({ x: silo[i], y: 356, ox: silo[i], oy: 356, to: { ...a } });
      }
    }
    if (s.left && --s.next <= 0) {
      inbound(
        s,
        undefined,
        0,
        s.stage >= 3 && s.left % 5 === 0 ? 1 : s.stage >= 4 && s.left % 4 === 0 ? 2 : 0,
      );
      s.left--;
      s.next = Math.max(17, 61 - s.stage * 3 - s.opts.level * 6);
    }
    for (const b of s.clouds) b.r = Math.max(1, Math.min(34, 2 * ++b.t, 65 - b.t));
    s.clouds = s.clouds.filter((b) => b.t < 65);
    s.shots = s.shots.filter((p) => {
      const d = Math.hypot(p.to.x - p.x, p.to.y - p.y);
      if (d < 7) {
        blast(s, p.to);
        return false;
      }
      p.x += ((p.to.x - p.x) * 7) / d;
      p.y += ((p.to.y - p.y) * 7) / d;
      return true;
    });
    const touched = (p) => s.clouds.some((b) => hit(b, p, b.r + 3));
    const b = s.bomber;
    if (b) {
      b.x += 1.1;
      if (touched(b)) {
        blast(s, b);
        s.score[0] += 200;
        s.bomber = null;
      } else if (b.x > 375) s.bomber = null;
      else if (s.age % 91 === 0) inbound(s, b.x, b.y);
    }
    const arrivals = s.incoming;
    s.incoming = [];
    for (const p of arrivals) {
      if (touched(p)) {
        blast(s, p);
        s.score[0] += p.type ? 100 : 50;
        continue;
      }
      const v = 0.54 + 0.17 * s.opts.level + Math.min(1.4, 0.075 * s.stage);
      p.x += (p.goal - p.x) * Math.min(1, v / (ground - p.y));
      p.y += v;
      if (p.type === 2 && p.y < 300)
        for (const r of s.clouds)
          if (hit(r, p, r.r + 22)) p.x = clamp(p.x + Math.sign(p.x - r.x) * 1.2, 1, 359);
      if (p.type === 1 && p.y > 139) {
        p.type = 0;
        inbound(s, p.x, p.y);
        inbound(s, p.x, p.y);
      }
      if (p.y >= ground) {
        const i = silo.indexOf(p.goal);
        if (i >= 0) s.ammo[i] = 0;
        else s.cities[city.indexOf(p.goal)] = false;
        burst(s, p.x, p.y, 3);
      } else s.incoming.push(p);
    }
    if (!s.cities.some(Boolean)) s.done = true;
    else if (!s.bomber && !s.left && !s.incoming.length && !s.shots.length) {
      s.bonus = 95;
      s.points = s.cities.filter(Boolean).length * 100 + s.ammo.reduce((a, b) => a + b) * 5;
      s.score[0] += s.points;
    }
  },
  draw(c, s) {
    sky(c);
    city.forEach((x, i) => {
      if (s.cities[i])
        sprite(
          c,
          "....1..../.1..0..0./.0.100.0./010010010/000000000/010101010/000000000",
          x,
          351,
          ["#34457c", yellow],
          3,
        );
      else rect(c, x - 12, 358, 24, 4, "#944858");
    });
    silo.forEach((x, i) => {
      sprite(c, "...0.../..010../.01110./0000000", x, 356, [s.ammo[i] ? colors[0] : "#743957", "#18345a"], 3);
      text(c, s.ammo[i], x, 385, 14, colors[0]);
    });
    for (const p of [...s.incoming, ...s.shots]) {
      const col = p.oy === 356 ? colors[0] : p.type === 2 ? "#fd84ed" : "#ff815a";
      line(c, p.ox, p.oy, p.x, p.y, col, 1.4);
      circle(c, p.x, p.y, p.type ? 6 : 4, col);
      circle(c, p.x, p.y, 2, white);
    }
    if (s.bomber)
      sprite(c, "0...0....../00..00...../0000000000./.1111111111/....00.....", s.bomber.x, s.bomber.y, [
        "#ff667c",
        white,
      ]);
    for (const b of s.clouds) {
      circle(c, b.x, b.y, b.r, yellow);
      circle(c, b.x, b.y, b.r * 0.93, "#e9443a");
      circle(c, b.x, b.y, b.r * 0.76, "#ff9435");
      circle(c, b.x, b.y, b.r * 0.55, white);
    }
    const { x, y } = s.aim;
    line(c, x - 8, y, x + 8, y, white);
    line(c, x, y - 8, x, y + 8, white);
    if (s.bonus) text(c, "WAVE CLEARED  +" + s.points, 180, 196, 18);
  },
  hud: (s) => "Wave " + s.stage + " · " + s.cities.filter(Boolean).length + " cities",
};
