// The relay owns all captions and ballots in online rooms. Only view() crosses the wire.
export const modes = ["Chaos", "Classic", "Speechless", "Breaking News", "Meanwhile…"];
export const sceneCount = 208;
export function clean(raw) {
  if (typeof raw !== "string" || raw.length > 280 || /[\p{Cc}\p{Cs}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(raw))
    return "";
  const text = raw.normalize("NFC").trim().replace(/ +/g, " ");
  return [...text].length <= 140 && /[\p{L}\p{N}\p{So}]/u.test(text) ? text : "";
}
function mix(a) {
  const word = new Uint32Array(1);
  for (let i = a.length; i > 1; i--) {
    do crypto.getRandomValues(word);
    while (word[0] >= 2 ** 32 - (2 ** 32 % i));
    const j = word[0] % i;
    [a[i - 1], a[j]] = [a[j], a[i - 1]];
  }
  return a;
}
function nameOK(x) {
  return (
    typeof x === "string" &&
    x.length <= 24 &&
    [...x].length <= 12 &&
    (!x || /^[\p{L}\p{Nd}]+(?:[ '-][\p{L}\p{Nd}]+)*$/u.test(x)) &&
    !/[\p{C}\p{Default_Ignorable_Code_Point}]/u.test(x) &&
    !/^(host|guest|admin|server|moderator|system|you|player\d*)$/i.test(x.replace(/[ '-]/g, ""))
  );
}
export class Captions {
  constructor(ids, local = false) {
    this.ids = ids;
    this.local = local;
    this.names = {};
    this.serial = 0;
    this.match = 0;
    this.deck = [];
    this.opts = ["Chaos", 5, 60];
    this.reset();
  }
  reset() {
    this.match++;
    this.round = 0;
    this.art = -1;
    this.format = "";
    this.gallery = [];
    this.results = [];
    this.entries = [];
    this.stats = this.ids.map((id) => ({
      id,
      score: 0,
      votes: 0,
      wins: 0,
      sweeps: 0,
      streak: 0,
      best: 0,
      comeback: 0,
    }));
    this.enter("setup");
  }
  enter(phase, seconds = 0) {
    this.phase = phase;
    this.serial++;
    this.actions = {};
    this.until = seconds ? Date.now() + seconds * 1000 : 0;
  }
  pause(on) {
    if (on && !this.paused) this.paused = Date.now();
    if (!on && this.paused) {
      if (this.until) this.until += Date.now() - this.paused;
      this.paused = 0;
    }
  }
  tick(now = Date.now()) {
    if (this.paused || !this.until || now < this.until) return false;
    if (this.phase === "write") this.reveal();
    else if (this.phase === "vote") this.score();
    return true;
  }
  next() {
    const [mode, , time] = this.opts;
    if (!this.deck.length) this.deck = mix(Array.from({ length: sceneCount }, (_, i) => i));
    this.art = this.deck.pop();
    if (mode === "Chaos") {
      if (this.round % 4 === 0) {
        this.cycle = mix(modes.slice(1));
        if (this.cycle[0] === this.format) this.cycle.push(this.cycle.shift());
      }
      this.format = this.cycle[this.round % 4];
    } else this.format = mode;
    this.round++;
    this.entries = [];
    this.results = [];
    this.shown = 0;
    this.enter("write", time);
  }
  reveal() {
    this.entries = mix(
      this.ids.filter((id) => this.actions[id]).map((id) => ({ id, text: this.actions[id] })),
    );
    this.shown = 1;
    if (!this.entries.length) this.score();
    else this.enter("show");
  }
  score() {
    const votes = this.phase === "vote" ? Object.values(this.actions) : [];
    const counts = this.entries.map((_, j) => votes.filter((k) => k === j).length);
    const best = Math.max(0, ...counts),
      factor = this.round === this.opts[1] ? 2 : 1;
    const before = Math.max(...this.stats.map((s) => s.score));
    this.results = this.entries
      .map(({ id, text }, j) => {
        const count = counts[j],
          win = best > 0 && best === count,
          sweep = count === this.ids.length - 1;
        const points = factor * (count * 100 + (win ? 100 : 0) + (sweep ? 250 : 0));
        return { id, text, count, win, sweep, points };
      })
      .sort((a, b) => b.points - a.points);
    for (const p of this.stats) {
      const row = this.results.find((r) => r.id === p.id);
      p.comeback = Math.max(p.comeback, before - p.score);
      p.score += row?.points || 0;
      p.votes += row?.count || 0;
      p.wins += Number(!!row?.win);
      p.sweeps += Number(!!row?.sweep);
      p.streak = row?.count ? p.streak + 1 : 0;
      p.best = Math.max(p.best, p.streak);
    }
    this.gallery.push({
      round: this.round,
      art: this.art,
      format: this.format,
      winners: this.results.filter((r) => r.win).map(({ id, text }) => ({ id, text })),
    });
    this.enter("scores");
  }
  command(id, msg) {
    if (!this.ids.includes(id) || !Array.isArray(msg) || msg.length !== 3) return false;
    const [seq, op, x] = msg;
    if (op === "name" && !Object.hasOwn(this.names, id) && nameOK(x)) {
      this.names[id] = x;
      return true;
    }
    if (this.paused || seq !== this.serial) return false;
    if (this.tick()) return true;
    if (id === 0) {
      if (
        op === "start" &&
        this.phase === "setup" &&
        Array.isArray(x) &&
        x.length === 3 &&
        modes.includes(x[0]) &&
        [5, 8, 12].includes(x[1]) &&
        [0, 30, 60, 90].includes(x[2])
      ) {
        this.opts = x;
        if (this.deck.length < x[1]) {
          const fresh = Array.from({ length: sceneCount }, (_, i) => i).filter(
            (i) => !this.deck.includes(i) && i !== this.gallery.at(-1)?.art,
          );
          this.deck = mix(fresh).concat(this.deck);
        }
        this.next();
        return true;
      }
      if (op === "next" && this.phase === "show") {
        if (this.shown < this.entries.length) {
          this.shown++;
          this.serial++;
        } else if (this.entries.length === 1) this.score();
        else this.enter("vote", this.local || !this.opts[2] ? 0 : 30);
        return true;
      }
      if (op === "next" && this.phase === "scores") {
        if (this.round === this.opts[1]) this.enter("done");
        else this.next();
        return true;
      }
      if (op === "close" && !this.local && Object.keys(this.actions).length) {
        if (this.phase === "write") {
          this.reveal();
          return true;
        }
        if (this.phase === "vote") {
          this.score();
          return true;
        }
      }
    }
    if (Object.hasOwn(this.actions, id)) return false;
    if (this.phase === "done" && op === "again") {
      this.actions[id] = true;
      if (this.complete()) this.reset();
      return true;
    }
    if (this.phase === "write" && op === "write" && (x === "" || clean(x))) {
      this.actions[id] = clean(x);
      if (this.complete()) this.reveal();
      return true;
    }
    if (
      this.phase === "vote" &&
      op === "vote" &&
      Number.isInteger(x) &&
      (x === -1 || (x >= 0 && x < this.entries.length && this.entries[x].id !== id))
    ) {
      this.actions[id] = x;
      if (this.complete()) this.score();
      return true;
    }
    return false;
  }
  complete() {
    return Object.keys(this.actions).length === this.ids.length;
  }
  view(id) {
    const { ids, serial, match, round, phase, opts, names, art, format, stats, results, gallery } = this;
    const vote = phase === "vote",
      show = phase === "show";
    return {
      ids,
      serial,
      match,
      round,
      phase,
      opts,
      names,
      art,
      format,
      stats,
      results,
      gallery: phase === "done" ? gallery : [],
      paused: !!this.paused,
      left: this.until ? Math.max(0, this.until - (this.paused || Date.now())) : 0,
      locked: Object.hasOwn(this.actions, id),
      sent: Object.keys(this.actions).length,
      cards: show ? [this.entries[this.shown - 1].text] : vote ? this.entries.map((e) => e.text) : [],
      own: vote ? this.entries.findIndex((e) => e.id === id) : -1,
      count: show ? this.entries.length : 0,
      index: show ? this.shown : 0,
    };
  }
}
