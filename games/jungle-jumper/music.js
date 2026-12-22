import { bars, scoreStep } from "./score.js?v=13";

let ctx,
  waves,
  shaker,
  pulse = 0,
  next = 0,
  playing = -1;
// Short, band-limited instrument recipes. Reuse the tables across gates.
function instruments() {
  waves = {};
  for (const [name, partials] of Object.entries({
    wood: [1, 0.12, 0, 0.22],
    reed: [1, 0.26, 0.15, 0.04],
    bell: [1, 0, 0.12, 0, 0.14],
    pipe: [1, 0.05, 0.105],
    brass: [1, 0.36, 0.22, 0.13, 0.055],
    chime: [1, 0.18, 0, 0.24, 0, 0.06],
    bass: [1, 0.19, 0.08],
  })) {
    waves[name] = ctx.createPeriodicWave(
      new Float32Array(partials.length + 1),
      new Float32Array([0, ...partials]),
    );
  }
  shaker = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.08), ctx.sampleRate);
  const samples = shaker.getChannelData(0);
  let previous = 0;
  for (let i = 0; i < samples.length; i++) {
    const value = Math.random() - 0.5;
    samples[i] = value - previous;
    previous = value;
  }
}
export function unlock() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      instruments();
    }
    ctx.resume().catch(() => {});
  } catch {}
}
export function mute() {
  ctx?.suspend().catch(() => {});
}
function envelope(source, t, duration, level, attack) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(level, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  source.connect(g).connect(ctx.destination);
  source.start(t);
  source.stop(t + duration);
}
function note(hz, duration, level, type = "sine", end = hz, delay = 0, start = ctx?.currentTime) {
  if (!ctx || ctx.state !== "running") return;
  const o = ctx.createOscillator(),
    t = start + delay;
  if (waves[type]) o.setPeriodicWave(waves[type]);
  else o.type = type;
  o.frequency.setValueAtTime(hz, t);
  if (end !== hz) o.frequency.exponentialRampToValueAtTime(end, t + duration);
  envelope(o, t, duration, level, type === "pipe" || type === "reed" ? 0.034 : 0.009);
}
function voice(type, hz, duration, level, delay = 0) {
  if (type === "shaker") {
    const source = ctx.createBufferSource();
    source.buffer = shaker;
    envelope(source, next + delay, duration, level, 0.004);
    return;
  }
  if (type === "kick" || type === "tom") {
    note(hz, duration, level, "sine", type === "kick" ? 46 : hz * 0.42, delay, next);
    return;
  }
  const tone = type === "echo" || type === "chord" ? "sine" : type;
  const tail = type === "bell" || type === "chime" ? 1.9 : type === "reed" || type === "pipe" ? 1.6 : 1.23;
  note(hz, duration * tail, level, tone, hz, delay, next);
}
// Schedule against the audio clock rather than quantizing notes to video
// frames. Keep the phrase across gates, retries, and the escape tempo change.
export function soundtrack(chase, world) {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  if (playing !== world) {
    playing = world;
    pulse = 0;
    next = now;
  }
  next = Math.max(now, next);
  while (next < now + 0.105) {
    next += scoreStep(world, pulse, chase, voice);
    pulse = (pulse + 1) % (bars * 8);
  }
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
