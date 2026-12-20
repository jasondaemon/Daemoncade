import { gearbox, mass } from "./dynamics.js?v=50";
export class Sound {
  constructor(enabled = true) {
    this.enabled = enabled;
    this.context = null;
    this.music = new Audio();
    this.music.loop = true;
    this.music.volume = 0.12;
    this.music.preload = "none";
  }
  track(name, loop = true) {
    const src = new URL(`../circuit-rush/assets/${name}.mp3`, import.meta.url).href;
    if (this.music.src !== src) {
      this.music.src = src;
      this.music.loop = loop;
    }
    if (this.enabled && !document.hidden) this.music.play().catch(() => {});
  }
  raceMusic(circuit) {
    this.track(
      ["harbor-loop", "sunscar", "harbor-loop", "alpine-crown", "midnight-crown"][circuit] || "harbor-loop",
    );
  }
  pauseMusic() {
    this.music.pause();
  }
  resumeMusic() {
    if (this.enabled && this.music.src && !document.hidden) this.music.play().catch(() => {});
  }
  unlock() {
    if (!this.enabled) return;
    try {
      this.context ??= new (window.AudioContext || window.webkitAudioContext)();
      this.context.resume().catch(() => {});
    } catch {}
  }
  drive(speed, active, run) {
    if (!this.enabled || !active) {
      this.stop();
      return;
    }
    if (!this.context) return;
    if (!this.osc) {
      this.osc = this.context.createOscillator();
      this.gain = this.context.createGain();
      const c = this.context;
      this.osc.type = run?.car?.hover ? "sine" : "sawtooth";
      this.passing = c.createOscillator();
      this.passing.type = "triangle";
      this.passLevel = c.createGain();
      this.passLevel.gain.value = 0;
      this.passing.connect(this.passLevel).connect(c.destination);
      this.passing.start();
      const noise = c.createBuffer(1, c.sampleRate, c.sampleRate),
        data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.crowd = c.createBufferSource();
      this.crowd.buffer = noise;
      this.crowd.loop = true;
      this.band = c.createBiquadFilter();
      this.band.type = "bandpass";
      this.band.frequency.value = 720;
      this.cheer = c.createGain();
      this.cheer.gain.value = 0;
      this.crowd.connect(this.band).connect(this.cheer).connect(c.destination);
      this.crowd.start();
      this.gain.gain.value = 0.012;
      this.osc.connect(this.gain).connect(this.context.destination);
      this.osc.start();
    }
    const t = this.context.currentTime,
      car = run?.car;
    const { gear, rpm } = gearbox(speed, 66 * (car?.speed || 1));
    if (this.gear && gear !== this.gear && !car?.hover && t - (this.shiftAt ?? -1) > 0.22) {
      this.shiftAt = t;
      this.gain.gain.setValueAtTime(0.002, t);
      this.effect("shift");
    }
    this.gear = gear;
    this.osc.frequency.setTargetAtTime(
      car?.hover ? 140 + speed * 4 : (31 + rpm / 53) / Math.sqrt(mass(car?.id)),
      t,
      0.055,
    );
    const z = run?.player.z % run?.route.length,
      offset = z - run?.route.length * 0.36;
    const tunnel = ["mountain", "city"].includes(run?.route.environment) && offset >= 0 && offset < 96;
    this.gain.gain.setTargetAtTime(tunnel ? 0.023 : 0.012, t, 0.09);
    this.cheer.gain.setTargetAtTime(
      run?.route.circuit ? Math.max(0, 1 - Math.abs(z - 27) / 65) * 0.044 : 0,
      t,
      0.2,
    );
    let nearest = 36,
      freq = 120;
    for (const a of run?.rivals || []) {
      const d = a.z - run.player.z;
      if (Math.abs(d) >= nearest || a.finish != null) continue;
      nearest = Math.abs(d);
      freq = (60 + a.speed * 2) * (1 + (Math.sign(d) * (speed - a.speed)) / 340);
    }
    this.passing.frequency.setTargetAtTime(Math.max(35, freq), t, 0.06);
    this.passLevel.gain.setTargetAtTime(0.022 * (1 - nearest / 36) ** 2 * Math.min(1, speed / 10), t, 0.09);
  }
  stopSkid() {
    if (this.skid) {
      for (const node of this.skid.sources) {
        node.stop();
        node.disconnect();
      }
      for (const node of this.skid.nodes) node.disconnect();
      this.skid = null;
    }
  }
  stop() {
    this.stopSkid();
    if (this.osc) {
      this.gear = null;
      this.crowd.stop();
      this.passing.stop();
      for (const node of [this.crowd, this.band, this.cheer, this.passing, this.passLevel]) node.disconnect();
      this.osc.stop();
      this.osc.disconnect();
      this.gain.disconnect();
      this.osc = null;
    }
  }
  drift(speed, amount, active) {
    if (!this.enabled || !active) {
      this.stopSkid();
      return;
    }
    if (!this.context) return;
    const c = this.context,
      level = Math.max(0, Math.min(1, amount)) * Math.min(1, Math.max(0, speed - 5) / 25);
    if (!this.skid && level > 0.01) {
      const buffer = c.createBuffer(1, c.sampleRate, c.sampleRate),
        data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const noise = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        tone = c.createOscillator(),
        gain = c.createGain(),
        toneGain = c.createGain();
      noise.buffer = buffer;
      noise.loop = true;
      filter.type = "bandpass";
      filter.Q.value = 1.8;
      tone.type = "triangle";
      toneGain.gain.value = 0.13;
      gain.gain.value = 0;
      noise.connect(filter).connect(gain);
      tone.connect(toneGain).connect(gain);
      gain.connect(c.destination);
      noise.start();
      tone.start();
      this.skid = { sources: [noise, tone], nodes: [filter, toneGain, gain], filter, tone, gain };
    }
    if (this.skid) {
      this.skid.gain.gain.setTargetAtTime(level * 0.065, c.currentTime, level > 0.01 ? 0.06 : 0.12);
      this.skid.filter.frequency.setTargetAtTime(1100 + speed * 13, c.currentTime, 0.1);
      this.skid.tone.frequency.setTargetAtTime(
        680 + speed * 6 + Math.sin(c.currentTime * 19) * 30,
        c.currentTime,
        0.06,
      );
    }
  }
  effect(type, event = {}) {
    if (!this.enabled || !this.context) return;
    const c = this.context,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type === "hit" ? "square" : "triangle";
    o.frequency.setValueAtTime(
      type === "shift"
        ? 170
        : type === "hit"
          ? event.kind === "rail"
            ? 530
            : 100
          : type === "go"
            ? 750
            : 520,
      c.currentTime,
    );
    o.frequency.exponentialRampToValueAtTime(
      type === "shift" ? 65 : type === "hit" ? (event.kind === "rail" ? 125 : 35) : 1000,
      c.currentTime + 0.15,
    );
    g.gain.setValueAtTime(
      type === "hit" ? 0.006 + 0.045 * (event.power ?? 0.6) : type === "shift" ? 0.013 : 0.035,
      c.currentTime,
    );
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.2);
    o.connect(g).connect(c.destination);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
    o.start();
    o.stop(c.currentTime + 0.21);
  }
}
