// A small pentatonic marimba and a syncopated low drum.
let ctx,
  beat = 0,
  next = 0;
export function unlock() {
  try {
    ctx ??= new AudioContext();
    ctx.resume().catch(() => {});
  } catch {}
}
export function mute() {
  ctx?.suspend().catch(() => {});
}
function note(hz, duration, level, type = "sine", end = hz, delay = 0) {
  if (!ctx || ctx.state !== "running") return;
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime + delay;
  o.type = type;
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(end, t + duration);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(level, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + duration);
}
export function percussion(chase, level = 0, chapter = 0) {
  if (!ctx || ctx.currentTime < next) return;
  next = ctx.currentTime + (chase ? 0.126 : 0.182);
  if (beat % 8 === 0)
    note([110, 123, 82, 147, 98, 165][level] * (chapter % 2 ? 1.5 : 1), 0.64, 0.047, "triangle");
  if (chase && beat % 2 === 1) note(370, 0.044, 0.041, "triangle", 90);
  if (beat % 4 === 0 || beat % 8 === 5) note(146, 0.19, 0.15, "sine", 48);
  const n = [
    0,
    5,
    7,
    null,
    12,
    null,
    9,
    7,
    0,
    null,
    5,
    2,
    null,
    7,
    5,
    null,
    0,
    5,
    7,
    null,
    14,
    null,
    12,
    9,
    5,
    null,
    2,
    5,
    null,
    2,
    0,
    null,
  ][beat++ % 32];
  if (n !== null) note([220, 247, 165, 294, 196, 330][level] * 2 ** (n / 12), 0.34, 0.052, "triangle");
}
export function chime(e) {
  if (e === "throw") {
    note(670, 0.15, 0.05, "triangle", 185);
    return;
  }
  if (e === "hit" || e === "saved") {
    note(192, 0.17, 0.08, "triangle", 63);
    return;
  }
  if (e === "flutter" || e === "loaded") {
    note(980, 0.12, 0.035, "sine", 1490);
    return;
  }
  if (e === "fall" || e === "lost") note(240, 0.41, 0.13, "triangle", 51);
  else if (e === "theft") note(950, 0.23, 0.05, "triangle", 280);
  else if (e === "grab") note(140, 0.12, 0.06, "triangle", 420);
  else if (e === "Seal" || e === "won") {
    for (const [i, f] of [330, 494, 659, 830, 988].entries())
      note(f, 0.65, 0.056, "sine", f * 1.02, i * 0.083);
  } else if (e === "spring") note(250, 0.36, 0.078, "triangle", 960);
  else if (e === "crack") note(113, 0.18, 0.06, "triangle", 28);
  else if (e === "jump") note(270, 0.14, 0.06, "sine", 540);
  else if (e === "seed") note(1150, 0.16, 0.063);
  else if (e === "escape") note(115, 0.78, 0.19, "sawtooth", 38);
  else for (const f of [440, 554, 659, 880]) note(f, 0.67, 0.04, "sine", f * 1.04);
}
