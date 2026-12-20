export const sizes = [3, 4, 5];

// Horizontal edges first, then vertical edges, both in row order.
export class Board {
  constructor(n) {
    if (!sizes.includes(n)) throw new RangeError("Invalid board size");
    this.n = n;
    this.half = n * (n + 1);
    this.edges = Array(2 * this.half).fill(null);
    this.boxes = Array(n * n).fill(null);
    this.adjacent = this.edges.map(() => []);
    this.sides = this.boxes.map((_, i) => {
      const top = i,
        left = this.half + i + Math.floor(i / n);
      const edges = [top, top + n, left, left + 1];
      for (const edge of edges) this.adjacent[edge].push(i);
      return edges;
    });
    this.score = [0, 0];
    this.turn = 0;
    this.winner = null;
    this.last = -1;
    this.gain = 0;
  }
  between(a, b) {
    const first = Math.min(a, b),
      delta = Math.abs(a - b),
      stride = this.n + 1;
    if (first < 0 || Math.max(a, b) >= stride * stride) return -1;
    if (delta === 1 && first % stride !== this.n) return first - Math.floor(first / stride);
    if (delta === stride) return this.half + first;
    return -1;
  }
  open(box) {
    return this.sides[box].filter((id) => this.edges[id] === null).length;
  }
  play(id) {
    if (this.winner !== null || !Number.isInteger(id) || this.edges[id] !== null) return false;
    this.edges[id] = this.turn;
    this.last = id;
    this.gain = 0;
    for (const box of this.adjacent[id]) {
      if (this.open(box)) continue;
      this.boxes[box] = this.turn;
      this.gain++;
    }
    this.score[this.turn] += this.gain;
    if (!this.gain) this.turn = 1 - this.turn;
    const [a, b] = this.score;
    if (a + b === this.boxes.length) this.winner = a === b ? -1 : Number(b > a);
    return true;
  }
  computer(random = Math.random) {
    let best = -Infinity,
      options = [];
    this.edges.forEach((owner, id) => {
      if (owner !== null) return;
      // Prefer double captures, then single captures. Avoid gifting a third side.
      const value = this.adjacent[id].reduce((sum, box) => {
        const remaining = this.open(box);
        return sum + (remaining === 1 ? 4 : remaining === 2 ? -1 : 0);
      }, 0);
      if (value > best) {
        best = value;
        options = [];
      }
      if (value === best) options.push(id);
    });
    return options[Math.floor(random() * options.length)];
  }
}
