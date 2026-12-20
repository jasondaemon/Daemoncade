import { notation } from "./match.mjs";
import { sector, file, rank } from "./three.mjs";

const NS = "http://www.w3.org/2000/svg";
function svg(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent.append(n);
  return n;
}
const names = { k: "king", q: "queen", b: "bishop", n: "knight", r: "rook", p: "pawn" };
const paths = {
  p: "M-13 15 Q-5 6 -6 -2 A10 10 0 1 1 6 -2 Q5 6 13 15Z",
  r: "M-15 15 L-11 10 L-10 -9 L-16 -14 V-25 H-9 V-19 H-4 V-25 H4 V-19 H9 V-25 H16 V-14 L10 -9 L11 10 L15 15Z M-10 -9 H10",
  n: "M-16 16 Q-16 7 -6 1 Q1 -3 -1 -11 L-14 -2 L-20 -7 L-12 -20 L-9 -28 L-3 -23 Q13 -24 17 -9 Q21 0 15 16Z M-7 -16 h2 M4 -18 Q16 -9 10 9",
  b: "M-15 15 Q-6 11 -7 4 C-19 -3 -10 -17 0 -26 L5 -20 L-3 -8 L9 -15 Q18 -2 7 4 Q6 11 15 15Z M-7 4 H7",
  q: "M-14 15 L-10 9 L-19 -17 L-8 -8 L-10 -23 L-3 -11 L0 -26 L4 -11 L10 -23 L8 -8 L19 -17 L10 9 L14 15Z M-12 3 H12 M-10 8 H10",
  k: "M-15 15 L-10 8 C-11 1 -24 -8 -16 -15 Q-10 -20 -2 -11 V-20 H-8 V-25 H-2 V-30 H2 V-25 H8 V-20 H2 V-11 Q10 -20 16 -15 C24 -8 11 1 10 8 L15 15Z M0 -11 V1 M-12 3 H12 M-10 8 H10",
};
function art(root) {
  const defs = svg("defs", {}, root);
  const colors = [
    ["#d19b5c", "#fffdf1", "#fff1cd", "#cb985f", "#fff1c8"],
    ["#0b0c10", "#535560", "#25242c", "#08090b", "#3b3541"],
    ["#671227", "#ff8272", "#cb3440", "#760e26", "#ed5860"],
    ["#f2ddb3", "#ffeaca", "#ebcea2"],
    ["#885844", "#96634a", "#83533d"],
    ["#41201b", "#99583b", "#4d291f", "#79452c"],
  ];
  colors.forEach((stops, i) => {
    const grad = svg("linearGradient", { id: "g" + i, x2: "100%", y2: i < 3 ? "0%" : "65%" }, defs);
    stops.forEach((color, j) =>
      svg("stop", { offset: j / (stops.length - 1), "stop-color": color }, grad),
    );
  });
  for (const [type, d] of Object.entries(paths)) {
    const g = svg(
      "g",
      { id: "piece-" + type, "stroke-linejoin": "round", "stroke-linecap": "round" },
      defs,
    );
    svg("ellipse", { cx: 1, cy: 23, rx: 21, ry: 4, fill: "#25150f", opacity: 0.38, stroke: "none" }, g);
    svg("path", { d }, g);
    svg("path", { d: "M-15 14 H15 L19 19 V23 H-19 V19Z M-18 19 H18" }, g);
  }
}
export function point(s, x, y) {
  const a = (-s * 2 * Math.PI) / 3,
    t = y / 4;
  const u = (x - 4) * (1 + t * 0.5) * 62.5,
    v = 250 * Math.sqrt(3) * (1 - t + (t * Math.abs(x - 4)) / 8);
  return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)];
}
const points = (pts) => pts.map((p) => p.join(",")).join(" ");
function rim(root, three) {
  const outline = three
    ? Array.from({ length: 6 }, (_, i) => [
        500 * Math.cos((i * Math.PI) / 3),
        500 * Math.sin((i * Math.PI) / 3),
      ])
    : [
        [-500, -500],
        [500, -500],
        [500, 500],
        [-500, 500],
      ];
  for (const [scale, dy, color] of [
    [1.065, 12, "#251513"],
    [1.065, 0, "#bd8860"],
    [1.061, 0, "url(#g5)"],
    [1.015, 0, "#d3a66e"],
    [1.01, 0, "#371b13"],
  ])
    svg(
      "polygon",
      {
        points: points(outline),
        transform: "translate(0 " + dy + ") scale(" + scale + ")",
        fill: color,
      },
      root,
    );
}
export class Board {
  constructor(container, onChoose) {
    this.container = container;
    this.choose = onChoose;
    this.cells = [];
  }
  setup(size, view) {
    const three = size === 3;
    this.size = size;
    this.view = view;
    const node = document.createDocumentFragment();
    const root = svg(
      "svg",
      {
        viewBox: three ? "-540 -470 1080 948" : "-540 -540 1080 1092",
        role: "group",
        "aria-label": three ? "Three-player chess" : "Classic chess",
      },
      node,
    );
    art(root);
    rim(root, three);
    const tiles = svg("g", {}, root),
      pieces = svg("g", { "pointer-events": "none" }, root);
    this.cells = Array.from({ length: size * 32 }, (_, i) => {
      const x = file(i),
        y = three ? rank(i) : i >> 3,
        s = (sector(i) - view + 3) % 3;
      const pos = (a, b) =>
        three ? point(s, a, b) : [(a - 4) * 125 * (view ? -1 : 1), (4 - b) * 125 * (view ? -1 : 1)];
      const center = pos(x + 0.5, y + 0.5),
        [cx, cy] = center;
      const g = svg(
        "g",
        { role: "button", tabindex: 0, "data-square": notation(i, size), class: "square" },
        tiles,
      );
      svg(
        "polygon",
        {
          points: points([pos(x, y), pos(x + 1, y), pos(x + 1, y + 1), pos(x, y + 1)]),
          fill: "url(#g" + ((x + y) % 2 ? 3 : 4) + ")",
          stroke: "#704831",
          "stroke-width": 1.1,
        },
        g,
      );
      svg("circle", { cx, cy, r: three ? 10 : 17, class: "dot" }, g);
      svg("circle", { cx, cy, r: three ? 27 : 52, class: "ring" }, g);
      if (!three) {
        if (y === (view ? 7 : 0)) svg("text", { x: cx + 48, y: cy + 55 }, g).textContent = "abcdefgh"[x];
        if (x === (view ? 7 : 0)) svg("text", { x: cx - 49, y: cy - 37 }, g).textContent = y + 1;
      } else if (y === 0) {
        const [tx, ty] = pos(x + 0.5, -0.145);
        svg("text", { x: tx, y: ty + 5, class: "edge" }, tiles).textContent = "abcdefgh"[x];
      }
      g.onclick = () => this.choose(i);
      g.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.choose(i);
        }
      };
      const token = svg("use", { x: 0, y: 0, "stroke-width": 2.1 }, pieces);
      return { g, token, center };
    });
    this.container.replaceChildren(node);
  }
  render(game, view, labels, selected, moves, animate) {
    if (this.size !== game.size || view !== this.view) this.setup(game.size, view);
    const last = game.actions.at(-1);
    this.cells.forEach(({ g, token, center: [x, y] }, i) => {
      const p = game.board[i],
        m = moves.find((a) => a.to === i);
      g.classList.toggle("selected", selected === i);
      g.classList.toggle("target", !!m && !m.captured);
      g.classList.toggle("capture", !!m?.captured);
      g.classList.toggle("last", !!last && last[0] !== 96 && (last[0] === i || last[1] === i));
      g.classList.toggle("check", !!game.status.check && p?.type === "k" && p.seat === game.turn);
      g.setAttribute(
        "aria-label",
        notation(i, game.size) +
          " " +
          (p ? labels[p.seat] + " " + names[p.type] : "empty") +
          (m ? " legal move" : ""),
      );
      if (!p) {
        token.removeAttribute("href");
        return;
      }
      token.setAttribute("href", "#piece-" + p.type);
      token.setAttribute("fill", "url(#g" + p.seat + ")");
      token.setAttribute("stroke", ["#4e2c17", "#ebce98", "#52101a"][p.seat]);
      const scale = game.size === 3 ? 1.08 : 1.94;
      token.setAttribute("transform", "translate(" + x + " " + y + ") scale(" + scale + ")");
      if (
        animate &&
        last?.[1] === i &&
        last[0] !== 96 &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        const [a, b] = this.cells[last[0]].center;
        token.animate(
          [
            { transform: "translate(" + a + "px," + b + "px) scale(" + scale + ")" },
            { transform: "translate(" + x + "px," + y + "px) scale(" + scale + ")" },
          ],
          { duration: 180, easing: "ease-out" },
        );
      }
    });
  }
}
