import { rect, sprite, seed, clamp, backdrop, burst, yellow, white } from "../shared/retro/art.mjs";
const W = 360,
  H = 390,
  T = 30;
const frog =
  "..00...00../.0100.0010./.000000000./00.00000.00/...02220.../.000000000./.00.....00./00.......00";
const turf = "..0..../0.00.0./.01000./...0...";
const landscape = (river) =>
  backdrop((c) => {
    const r = seed(30);
    for (let row = 0; row < 13; row++) {
      const y = row * T,
        safe = [0, 4, 8, 12].includes(row);
      if (safe) {
        rect(c, 0, y, W, T, "#45894d");
        rect(c, 0, y, W, 4, "#9fc858");
        rect(c, 0, y + 26, W, 4, "#254c43");
        for (let i = 0; i < 30; i++)
          sprite(c, turf, r() * W, y + 7 + r() * 16, ["#28644d", i % 4 ? "#8cc456" : "#fff083"], 1);
      } else if (river && row < 4) {
        rect(c, 0, y, W, T, row % 2 ? "#167492" : "#116086");
        for (let i = 0; i < 20; i++) rect(c, r() * W, y + r() * 29, 9, 1, "#42a9bc");
      } else {
        rect(c, 0, y, W, T, "#33334b");
        if (row % 4 !== 1) for (let x = 0; x < W; x += 30) rect(c, x, y, 15, 2, "#eacc8788");
      }
    }
    for (let i = 0; i < 24; i++) rect(c, i * 15, 1, 15, 5, i % 2 ? white : "#242239");
  });
const scene = landscape(true),
  road = landscape(false);
const carColors = ["#fa6757", "#f6c24c", "#6ac4f1", "#cb91ea", "#fc9762"];
function reset(s) {
  s.row = 12;
  s.x = 165;
  s.furthest = 12;
  s.cool = 10;
}
function lose(s, p) {
  burst(s, s.x, s.row * T + 15, 3);
  p.queue.length = 0;
  if (--s.lives === 0) s.done = true;
  else reset(s);
}
export default {
  slug: "road-hopper",
  title: "Road Hopper",
  accent: "#ffcd62",
  W,
  H,
  kind: "grid",
  modes: { classic: "River crossing", road: "Road only" },
  hint: "Hop past traffic. Ride logs to the checkered bank.",
  help: "Swipe, use the direction keys or tap the field to hop toward a spot. Grass is safe. Ride a floating log to cross each blue lane. The next crossing gets faster.",
  make(o) {
    const s = { lanes: [], stage: 1 };
    reset(s);
    for (let row = 1; row < 12; row++)
      if (row % 4) {
        const river = row < 4 && o.mode !== "road";
        const len = river ? 92 : row % 3 === 0 ? 61 : 43;
        const gap = river ? 154 : 151 + (row % 3) * 18;
        for (let j = 0; j < 3; j++)
          s.lanes.push({
            x: j * gap - 60 + ((row * 13) % 100),
            row,
            river,
            len,
            v: (row % 2 ? 1 : -1) * (river ? 0.54 : 0.82 + (row % 5) * 0.21),
            wrap: gap * 3,
            col: (row + j) % 5,
          });
      }
    return s;
  },
  tick(s, [p]) {
    if (s.cool > 0) s.cool--;
    if (!s.cool && p.queue.length) {
      const [dx, dy] = p.queue.shift();
      s.x = clamp(s.x + T * dx, 12, W - 12);
      s.row = clamp(s.row + dy, 0, 12);
      s.cool = 7;
      if (s.row < s.furthest) {
        s.furthest = s.row;
        s.score[0] += 10;
      }
      if (s.row === 0) {
        s.stage++;
        s.score[0] += 100;
        burst(s, s.x, 15, 2);
        p.queue = [];
        reset(s);
      }
    }
    const rate = Math.min(2.7, 0.83 + s.opts.level * 0.17 + (s.stage - 1) * 0.09);
    let afloat = false;
    for (const a of s.lanes) {
      const v = a.v * rate;
      a.x += v;
      if (a.x > W + a.len / 2) a.x -= a.wrap;
      if (a.x < W + a.len / 2 - a.wrap) a.x += a.wrap;
      if (a.row !== s.row) continue;
      if (a.river && Math.abs(a.x - s.x) < a.len / 2 + 3) {
        afloat = true;
        s.x += v;
      }
      if (!a.river && Math.abs(a.x - s.x) < a.len / 2 + 7) {
        lose(s, p);
        return;
      }
    }
    if (s.row < 4 && s.opts.mode !== "road" && (!afloat || s.x < 5 || s.x > 355)) lose(s, p);
  },
  draw(c, s) {
    (s.opts.mode === "road" ? road : scene)(c);
    for (const a of s.lanes) {
      const x = a.x - a.len / 2,
        y = a.row * T + 5,
        w = a.len;
      rect(c, x, y + 4, w, 19, "#13263c99");
      if (a.river) {
        rect(c, x, y + 2, w, 17, "#884931");
        rect(c, x + 2, y + 2, w - 4, 13, "#bd7346");
        rect(c, x + 4, y + 3, w - 8, 3, "#eca760");
        for (let j = 5; j < w; j += 17) rect(c, x + j, y + 9, 10, 2, "#71402f");
      } else {
        c.save();
        c.translate(a.x, y);
        c.scale(Math.sign(a.v), 1);
        for (const i of [-1, 1]) rect(c, i * (w / 2 - 9) - 4, -2, 8, 24, "#17152b");
        rect(c, -w / 2, 1, w, 18, carColors[a.col]);
        rect(c, -w / 2 + 2, 2, w - 4, 3, "#fff7");
        rect(c, -14, 3, 25, 14, "#13233c");
        rect(c, -10, 3, 14, 14, carColors[a.col]);
        for (const z of [2, 13]) {
          rect(c, w / 2 - 2, z, 3, 5, white);
          rect(c, -w / 2, z, 3, 5, "#ed4051");
        }
        c.restore();
      }
    }
    sprite(c, frog, s.x, s.row * T + 15 - (s.cool > 4 ? 3 : 0), ["#c5ff5c", "#152340", "#6fbd48"]);
  },
  hud: (s) => "Run " + s.stage + " · ♥ " + s.lives,
};
