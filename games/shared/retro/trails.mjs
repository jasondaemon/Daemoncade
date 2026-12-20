// Both games use a segmented trail. Each severed tail becomes a new head.
import {
  rect,
  circle,
  gradient,
  sun,
  stars,
  sprite,
  seed,
  hit,
  backdrop,
  colors,
  white,
  yellow,
  burst,
} from "./art.mjs";
import { pilots, fly, hurt, drawPilot, scoreHit } from "./pilots.mjs";
const W = 360,
  H = 432;
const rover = ".....1...../.....1...../....000..../.200000002./22111011122/22000000022/22.......22";
const bug = "..0...0../...000.../.0010100./.0000000./.2200022./...222...";
const crawler = "...111.../..10001../.1002001./.0022200./.1002001./..10001../...111...";
const fungi = "..000../.01000./0000100/0222220/..111../..111..";
const cactus = "...10.../.0.10.../.1.10.0./.1110.1./...1111./...10.../...10...";
const pests = [
  "0..0.0..0/.0000000./001000100/..00000../00.000.00/0.0...0.0",
  "..010../.01110./00.0.00/..000../.0...0.",
  ".....000./0...0..0./.000000../010000010/0.00000.0/..0...0..",
];
function terrain(c, sand) {
  const rand = seed(71);
  if (sand) {
    gradient(c, W, H, "#432249", "#ed7153", "#f1a454", "#993945");
    sun(c, 260, 82, 51, "#ffe29c", "#ffbb61");
    for (let i = 0; i < 38; i++) {
      const x = rand() * W,
        y = 60 + rand() * 75;
      rect(c, x, y, 22, 100, "#a2474a");
      rect(c, x + 4, y - 8, 14, 35, "#a2474a");
      rect(c, x, y + 2, 6, 45, "#c45a4a");
    }
    rect(c, 0, 141, W, H, "#682b3a");
    for (let i = 0; i < 250; i++) rect(c, rand() * W, 144 + rand() * 290, rand() * 18, 2, "#bb55464d");
    for (let y = 150; y < H; y += 28)
      for (const x of [3, 343]) {
        rect(c, x, y, 15, 26, "#452435");
        rect(c, x, y, 12, 4, "#b05642");
      }
  } else {
    gradient(c, W, H, "#101332", "#294754", "#112630");
    stars(c, W, 130, 60);
    circle(c, 88, 68, 36, "#809e9c");
    circle(c, 104, 56, 33, "#202d46");
    for (let l = 0; l < 2; l++)
      for (let i = 0; i < 22; i++) {
        const x = rand() * W,
          y = 65 + rand() * 165 + l * 70,
          col = l ? "#111f34" : "#192e40";
        rect(c, x, y, 4, 340, col);
        for (let j = 0; j < 34; j++) rect(c, x - 1 - j * 0.6, y + 3 * j, 5 + 1.2 * j, 3, col);
      }
    for (let i = 0; i < 90; i++) rect(c, rand() * W, rand() * H, 2, 2, "#f9d77577");
  }
  rect(c, 0, 0, W, H, "#090a203b");
  for (let x = 0; x < W; x += 10) rect(c, x, 334, 5, 1, "#ffecba77");
}
function spawn(s, sand) {
  const r = s.opts.mode === "race" ? seed(s.stage) : Math.random;
  s.blocks = [];
  s.trains = [];
  s.pests = [];
  s.shots = [];
  for (let i = 0; i < 42; i++) {
    const x = 9 + 18 * Math.floor(r() * 20),
      y = 81 + 18 * Math.floor(r() * 14);
    if (!s.blocks.some((b) => b.x === x && b.y === y))
      s.blocks.push({ x, y, hp: sand ? 2 : 3, poison: sand && i % 8 === 0 });
  }
  for (let i = 0; i < Math.min(3, 1 + Math.floor((s.stage - 1) / 3)); i++) {
    const dir = i % 2 ? -1 : 1,
      n = Math.min(17, 10 + s.stage);
    s.trains.push({
      dir,
      down: 1,
      nodes: Array.from({ length: n }, (_, j) => ({
        x: dir === 1 ? 9 + (n - 1 - j) * 18 : 351 - (n - 1 - j) * 18,
        y: 27 + i * 18,
      })),
    });
  }
  s.next = 0;
  s.spawn = 140;
  s.serial = 0;
}
export function trails(sand) {
  const bg = backdrop((c) => terrain(c, sand));
  return {
    slug: sand ? "canyon-crawler" : "chilopodophobia",
    title: sand ? "Canyon Crawler" : "Chilopodophobia",
    accent: sand ? "#ffba63" : "#b4ed81",
    W,
    H,
    kind: "flight",
    online: sand,
    modes: sand ? { solo: "Solo", local: "Local co-op", race: "Score race" } : { solo: "Solo" },
    hint: sand
      ? "Split the sandworms. Drag to steer your rover."
      : "Shatter the swarm. Drag between the mushrooms.",
    help:
      "Steer with WASD, arrows or a finger. Your cannon fires automatically. Hit a head for extra points. Each broken chain grows a new head. Dodge spiders, falling fleas and scorpions." +
      (sand
        ? " Shoot violet cacti to trigger a chain blast through nearby segments. Co-op shares four hulls. Score race repeats the same terrain and enemy sequence."
        : " Watch for poisoned mushrooms that send the swarm diving."),
    make(o, demo) {
      const s = {
        opts: o,
        stage: 1,
        players: pilots(o, H),
        lives: ["local", "online"].includes(o.mode) ? 4 : 3,
      };
      spawn(s, sand);
      if (demo) {
        const train = s.trains[0];
        train.nodes.forEach((n, i) => {
          n.y = 45 + Math.round(i / 5) * 18;
          n.x = 270 - i * 18;
        });
        s.pests.push({ x: 82, y: 290, type: 0, vx: 1.3, vy: 0 });
        s.shots.push({ x: 180, y: 354, who: 0 });
      }
      return s;
    },
    tick(s, input) {
      s.players.forEach((p, i) => {
        fly(p, input[i], 344, 418);
        if (p.cool-- <= 0) {
          s.shots.push({ x: p.x, y: p.y - 12, who: i });
          p.cool = 10;
        }
      });
      if (--s.next <= 0) {
        s.next = Math.max(4, 13 - 2 * s.opts.level - Math.floor(s.stage / 2));
        for (const train of s.trains) {
          const h = train.nodes[0];
          let x = h.x + 18 * train.dir,
            y = h.y;
          const rock = s.blocks.find((b) => b.x === x && b.y === y);
          if (x < 0 || x >= W || rock) {
            x = h.x;
            train.dir *= -1;
            if (h.y >= 405) train.down = -1;
            if (h.y <= 333) train.down = 1;
            y = !sand && rock?.poison ? 351 : y + 18 * train.down;
          }
          train.nodes.unshift({ x, y });
          train.nodes.pop();
        }
      }
      if (--s.spawn <= 0) {
        const r = s.opts.mode === "race" ? seed(83 + s.serial * 19) : Math.random,
          type = s.serial++ % 3;
        const d = r() < 0.5 ? 1 : -1;
        s.pests.push({
          x: type === 1 ? r() * 330 + 15 : d > 0 ? -10 : 370,
          y: [352, 5, 81 + 18 * Math.floor(r() * 12)][type],
          type,
          vx: type === 1 ? 0 : d * (1.3 + s.opts.level * 0.4),
          vy: type === 1 ? 2 : 0,
        });
        s.spawn = Math.max(64, 208 - s.stage * 9 - 20 * s.opts.level);
      }
      for (const e of s.pests) {
        e.x += e.vx;
        e.y += e.vy;
        if (e.type === 0) e.y = 354 + 48 * Math.sin(s.age * 0.05);
        if (e.type === 2) for (const b of s.blocks) if (hit(b, e, 11)) b.poison = true;
        if (e.type === 1 && s.age % 40 === 0 && e.y < 300 && s.blocks.length < 55) {
          const x = 9 + Math.floor(e.x / 18) * 18,
            y = 9 + Math.floor(e.y / 18) * 18;
          if (!s.blocks.some((r) => r.x === x && r.y === y)) s.blocks.push({ x, y, hp: 2, poison: false });
        }
      }
      s.pests = s.pests.filter((e) => e.x > -18 && e.x < 378 && e.y < H + 10);
      s.shots = s.shots.filter((b) => {
        b.y -= 6;
        const p = s.players[b.who],
          pest = s.pests.find((e) => hit(b, e, 11));
        if (pest) {
          s.pests.splice(s.pests.indexOf(pest), 1);
          scoreHit(s, p, pest, 180);
          return false;
        }
        for (const train of s.trains) {
          const idx = train.nodes.findIndex((n) => hit(n, b, 10));
          if (idx < 0) continue;
          const tail = train.nodes.splice(idx),
            head = tail.shift();
          if (tail.length) s.trains.push({ dir: -train.dir, down: train.down, nodes: tail });
          if (!train.nodes.length) s.trains.splice(s.trains.indexOf(train), 1);
          if (head.y < 330 && s.blocks.length < 55 && !s.blocks.some((r) => hit(r, head, 10)))
            s.blocks.push({ ...head, hp: 2, poison: false });
          scoreHit(s, p, head, idx === 0 ? 120 : 50);
          return false;
        }
        const rock = s.blocks.find((r) => hit(r, b, 9));
        if (rock) {
          if (--rock.hp <= 0) {
            scoreHit(s, p, rock, 10);
            s.blocks.splice(s.blocks.indexOf(rock), 1);
            if (sand && rock.poison) {
              // Keep each surviving run contiguous after a blast.
              const parts = [];
              for (const train of s.trains) {
                let nodes = [];
                for (const node of train.nodes) {
                  if (hit(rock, node, 47)) {
                    scoreHit(s, p, node, 70);
                    nodes = [];
                  } else {
                    if (!nodes.length) parts.push({ ...train, nodes });
                    nodes.push(node);
                  }
                }
              }
              s.trains = parts;
              burst(s, rock.x, rock.y, 3);
            }
          }
          return false;
        }
        return b.y > 0;
      });
      for (const p of s.players)
        if (s.trains.some((t) => t.nodes.some((n) => hit(n, p, 15))) || s.pests.some((e) => hit(e, p, 15)))
          hurt(s, p);
      if (!s.trains.length) {
        s.stage++;
        spawn(s, sand);
      }
    },
    draw(c, s) {
      bg(c);
      for (const b of s.blocks) {
        sprite(c, sand ? cactus : fungi, b.x, b.y, [
          b.poison ? "#ce76ff" : sand ? "#458578" : "#f1688e",
          sand ? "#a9d589" : "#ffdfa2",
          "#983951",
        ]);
        if (b.hp === 1) rect(c, b.x - 6, b.y - 6, 7, 4, "#1e2434");
      }
      for (const train of s.trains)
        train.nodes.forEach((n, i) => {
          const col = sand ? "#f0a34a" : "#b0ed68";
          if (i === 0) sprite(c, bug, n.x, n.y, [sand ? "#fff3a1" : "#ff9457", "#241939", "#f6db78"]);
          else sprite(c, crawler, n.x, n.y, [col, sand ? "#9b3e37" : "#598952", i % 2 ? white : yellow]);
        });
      for (const e of s.pests) sprite(c, pests[e.type], e.x, e.y, ["#df74fa", yellow]);
      for (const b of s.shots) rect(c, b.x - 1, b.y - 4, 3, 9, colors[b.who]);
      for (const p of s.players) drawPilot(c, p, rover, s.age);
    },
    hud: (s) => "Wave " + s.stage + " · ♥ " + s.lives,
  };
}
