// Shared by the private-room referee and offline pass-and-play. Only view() goes over the wire.
export const crew = (r) => r === "Mafia" || r === "Godfather";
export const modes = ["Classic", "Family", "Quick Play", "After Dark", "Custom"];
export const extras = ["Mayor", "Bodyguard", "Informant", "Medium", "Trickster", "Godfather"];
export function cast(n, mode, extra = []) {
  const count = n < 7 ? 1 : n < 10 ? 2 : 3;
  const roles = Array(count).fill("Mafia");
  if (mode !== "Quick Play") roles.push("Doctor");
  roles.push("Detective");
  const add =
    mode === "Custom"
      ? extra
      : mode === "After Dark"
        ? [
            "Mayor",
            ...(n >= 7 ? ["Godfather", "Informant"] : []),
            ...(n >= 9 ? ["Trickster", "Medium"] : []),
            ...(n >= 11 ? ["Bodyguard"] : []),
          ]
        : [];
  for (const r of new Set(add)) {
    if (!extras.includes(r)) continue;
    if (r === "Godfather") roles[0] = r;
    else roles.push(r);
  }
  while (roles.length < n) roles.push("Neighbor");
  return roles;
}
const pick = (n) => {
  const a = new Uint32Array(1);
  do crypto.getRandomValues(a);
  while (a[0] >= 2 ** 32 - (2 ** 32 % n));
  return a[0] % n;
};
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const phases = ["deal", "night", "vote", "runoff"];
const timed = { night: 45, vote: 35, runoff: 25 };
export class Creek {
  constructor(ids, local = false) {
    this.ids = ids;
    this.local = local;
    this.round = 1;
    this.names = {};
    this.roles = {};
    this.history = [];
    this.alive = [...ids];
    this.notes = {};
    this.points = {};
    this.day = 0;
    this.serial = 0;
    this.publicMayor = null;
    this.options = { mode: "Classic", talk: 90, safe: true, show: true, extra: [] };
    this.enter("setup");
  }
  enter(phase) {
    this.phase = phase;
    this.serial++;
    this.actions = {};
    this.proposals = {};
    const seconds = phase === "talk" ? this.options.talk : this.local ? 0 : timed[phase] || 0;
    this.until = seconds ? Date.now() + seconds * 1000 : 0;
  }
  pause(b) {
    if (b && !this.paused) this.paused = Date.now();
    if (!b && this.paused) {
      if (this.until) this.until += Date.now() - this.paused;
      this.paused = 0;
    }
  }
  tick(now = Date.now()) {
    if (!this.paused && this.until && now >= this.until) {
      this.next();
      return true;
    }
    return false;
  }
  eligible() {
    if (this.phase === "night") return this.ids;
    if (this.phase === "vote" || this.phase === "runoff") return this.alive;
    return this.ids;
  }
  targets(id) {
    if (this.phase === "vote" || this.phase === "runoff")
      return (this.phase === "runoff" ? this.tied : this.alive).filter(
        (i) => i !== id && this.alive.includes(id),
      );
    if (this.phase !== "night") return [];
    if (!this.alive.includes(id)) return this.alive;
    const r = this.roles[id];
    if (crew(r)) return this.alive.filter((i) => !crew(this.roles[i]));
    if (r === "Doctor") return this.alive;
    if (["Detective", "Bodyguard", "Informant"].includes(r)) return this.alive.filter((i) => i !== id);
    return this.alive;
  }
  command(id, msg) {
    if (!this.ids.includes(id) || !Array.isArray(msg) || msg.length !== 3) return false;
    const [serial, op, x] = msg;
    if (
      op === "name" &&
      !Object.hasOwn(this.names, id) &&
      typeof x === "string" &&
      x.length <= 24 &&
      [...x].length <= 12 &&
      !/[\p{C}\p{Default_Ignorable_Code_Point}]/u.test(x) &&
      (!x || /^[\p{L}\p{Nd}]+(?:[ '-][\p{L}\p{Nd}]+)*$/u.test(x)) &&
      !/^(host|guest|admin|server|moderator|system|you|player\d*)$/i.test(x.replace(/[ '-]/g, ""))
    ) {
      this.names[id] = x;
      return true;
    }
    if (this.paused || serial !== this.serial) return false;
    if (this.tick()) return true;
    const host = id === 0;
    if (host && this.phase === "setup" && op === "start") {
      if (!Array.isArray(x) || x.length !== 5) return false;
      const [mode, talk, safe, show, extra] = x;
      if (
        !modes.includes(mode) ||
        ![0, 45, 90, 150].includes(talk) ||
        typeof safe !== "boolean" ||
        typeof show !== "boolean" ||
        !Array.isArray(extra) ||
        extra.length > 6 ||
        !extra.every((r) => extras.includes(r))
      )
        return false;
      const roles = cast(this.ids.length, mode, extra);
      if (roles.length !== this.ids.length) return false;
      this.options = { mode, talk, safe, show, extra };
      shuffle(roles);
      this.roles = Object.fromEntries(this.ids.map((i, j) => [i, roles[j]]));
      this.enter("deal");
      return true;
    }
    if (host && op === "next" && ["dawn", "talk", "verdict", "tie"].includes(this.phase)) {
      this.next();
      return true;
    }
    if (
      op === "mayor" &&
      this.phase === "talk" &&
      this.roles[id] === "Mayor" &&
      this.alive.includes(id) &&
      this.publicMayor === null
    ) {
      this.publicMayor = id;
      return true;
    }
    if (Object.hasOwn(this.actions, id)) return false;
    if (this.phase === "done" && op === "again") {
      this.actions[id] = true;
      if (this.ids.every((i) => this.actions[i])) {
        const { ids, local, names, round, serial, options } = this;
        Object.assign(this, new Creek(ids, local), {
          names,
          options,
          round: round + 1,
          serial: serial + 1,
          win: null,
          tied: [],
        });
      }
      return true;
    }
    if (!phases.includes(this.phase) || !this.eligible().includes(id)) return false;
    if (x !== -1 && !this.targets(id).includes(x)) return false;
    if (
      op === "propose" &&
      this.phase === "night" &&
      this.alive.includes(id) &&
      crew(this.roles[id]) &&
      x !== -1 &&
      this.proposals[id] !== x
    ) {
      this.proposals[id] = x;
      return true;
    }
    if (op !== "lock") return false;
    this.actions[id] = x;
    if (this.eligible().every((i) => Object.hasOwn(this.actions, i))) this.next();
    return true;
  }
  next() {
    switch (this.phase) {
      case "deal":
      case "verdict":
        this.day++;
        this.enter("night");
        break;
      case "night":
        this.night();
        break;
      case "dawn":
        this.enter("talk");
        break;
      case "talk":
        this.enter("vote");
        break;
      case "tie":
        this.enter("runoff");
        break;
      case "runoff":
      case "vote":
        this.vote();
        break;
    }
  }
  finish(out, phase) {
    if (out != null) this.alive = this.alive.filter((i) => i !== out);
    const bad = this.alive.filter((i) => crew(this.roles[i])).length;
    this.win =
      phase === "verdict" && this.roles[out] === "Trickster"
        ? "Trickster"
        : !bad
          ? "Town"
          : bad * 2 >= this.alive.length
            ? "Mafia"
            : phase === "verdict" && this.day >= 12
              ? "Draw"
              : null;
    this.enter(this.win ? "done" : phase);
  }
  note(i, msg) {
    (this.notes[i] ??= []).push([this.day, ...msg]);
  }
  night() {
    const a = this.actions,
      r = this.roles,
      active = this.alive,
      find = (role) => active.find((i) => r[i] === role);
    const attacks = active.filter((i) => crew(r[i]) && a[i] >= 0).map((i) => a[i]);
    const rank = shuffle([...new Set(attacks)]).sort(
      (i, j) => attacks.filter((k) => k === j).length - attacks.filter((k) => k === i).length,
    );
    const target = rank[0] ?? null,
      guard = find("Bodyguard"),
      doctor = find("Doctor");
    const safe = this.day === 1 && this.options.safe;
    const saved = !safe && target !== null && a[doctor] === target;
    const out = safe || saved ? null : a[guard] === target ? guard : target;
    const secrets = [];
    for (const i of active) {
      const t = a[i];
      if (t >= 0 && (crew(r[i]) || ["Bodyguard", "Doctor", "Detective", "Informant"].includes(r[i])))
        secrets.push([i, t]);
      if (r[i] === "Detective" && t >= 0) this.note(i, [t, r[t] === "Mafia" ? "Mafia" : "clear"]);
      if (r[i] === "Informant" && t >= 0)
        this.note(i, [
          t,
          a[t] >= 0 && ["Doctor", "Detective", "Bodyguard", "Mafia", "Godfather"].includes(r[t])
            ? "active"
            : "quiet",
        ]);
    }
    const medium = find("Medium"),
      ghosts = this.ids.filter((i) => !active.includes(i) && a[i] >= 0);
    if (medium !== undefined && ghosts.length) this.note(medium, [a[ghosts[pick(ghosts.length)]], "whisper"]);
    for (const i of ghosts) if (a[i] === out) this.points[i] = (this.points[i] || 0) + 1;
    this.history.push({ day: this.day, kind: "night", out, saved, safe, secrets, target });
    this.finish(out, "dawn");
  }
  vote() {
    const votes = this.alive.map((i) => [i, this.actions[i] ?? -1]);
    const counts = new Map();
    for (const [i, t] of votes)
      if (t >= 0) counts.set(t, (counts.get(t) || 0) + (i === this.publicMayor ? 2 : 1));
    const high = Math.max(...counts.values());
    this.tied = [...counts.keys()].filter((i) => counts.get(i) === high);
    const out = this.tied.length === 1 ? this.tied[0] : null;
    this.history.push({ day: this.day, kind: this.phase, out, votes });
    if (this.phase === "vote" && this.tied.length > 1) return this.enter("tie");
    this.finish(out, "verdict");
  }
  view(id) {
    const done = this.phase === "done",
      r = this.roles[id],
      team = crew(r) ? this.ids.filter((i) => crew(this.roles[i])) : [];
    const masked = this.history.map(({ secrets, target, ...event }) => event);
    const locked = Object.hasOwn(this.actions, id);
    return {
      serial: this.serial,
      round: this.round,
      phase: this.phase,
      day: this.day,
      options: this.options,
      names: this.names,
      ids: this.ids,
      alive: this.alive,
      role: r || "",
      team,
      mayor: this.publicMayor,
      locked,
      left: this.until ? Math.max(0, this.until - (this.paused || Date.now())) : 0,
      paused: !!this.paused,
      targets: this.targets(id),
      eligible: this.eligible().includes(id),
      notes: this.notes[id] || [],
      ghost: this.points[id] || 0,
      suspects:
        this.phase === "night" && this.alive.includes(id)
          ? team.map((i) => [i, this.actions[i] ?? this.proposals[i] ?? -1])
          : [],
      waiting: this.phase === "night" ? null : this.eligible().length - Object.keys(this.actions).length,
      roles: Object.fromEntries(
        this.ids
          .filter((i) => done || (this.options.show && !this.alive.includes(i)))
          .map((i) => [i, this.roles[i]]),
      ),
      history: done ? this.history : masked,
      win: this.win || "",
      points: done ? this.points : {},
    };
  }
}
