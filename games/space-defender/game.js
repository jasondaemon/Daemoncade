import { createGameSurface } from "../daemonos-shared/gameUtils.js?v=1.0.0";
import { createAppLoop } from "../daemonos-shared/appPerformance.js?v=1.0.0";
import { resourceTracker } from "../daemonos-shared/resourceTracker.js?v=1.0.0";
import { audioRegistry } from "../daemonos-shared/audioRegistry.js?v=1.0.0";
import { readName, nickname } from "../../arcade/profile.mjs?v=1";
import { createVoxelRenderer } from "../daemonos-shared/voxelRenderer.js?v=1.0.0";

const SETTINGS_KEY = "space-defender_settings";
const RECORDS_KEY = "space-defender.records.v1";

const BASE_WIDTH = 600;
// Keep the original combat distances below the scoreboard.
const HUD_HEIGHT = 52;
const BASE_HEIGHT = HUD_HEIGHT + 492;
const INVADER_SPACING_X = 46;
const INVADER_SPACING_Y = 32;

const DIFFICULTY = {
  easy: { fireRate: 0.48, speed: 9, lives: 4, playerShots: 4 },
  normal: { fireRate: 0.7, speed: 12, lives: 3, playerShots: 3 },
  hard: { fireRate: 0.95, speed: 16, lives: 2, playerShots: 3 },
};

const SHIP_INTERVAL = 5000;
const WAVE_BONUS = 250;

const shadeHex = (hex, amount) => {
  const value = Number.parseInt(hex.slice(1), 16);
  const channel = (shift) => Math.max(0, Math.min(255, ((value >> shift) & 255) + amount));
  return `rgb(${channel(16)},${channel(8)},${channel(0)})`;
};

const spriteDefs = {
  invaderA: ["001000100", "000101000", "001111100", "011010110", "111111111", "101111101", "101000101"],
  invaderAAlt: ["001000100", "000101000", "001111100", "011010110", "111111111", "101111101", "010000010"],
  invaderB: ["000101000", "001111100", "011111110", "110101011", "111111111", "001010100", "010000010"],
  invaderBAlt: ["000101000", "001111100", "011111110", "110101011", "111111111", "010101010", "100000001"],
  invaderC: ["001111100", "011111110", "111010111", "111111111", "001101100", "010010010", "100000001"],
  invaderCAlt: ["001111100", "011111110", "111010111", "111111111", "001101100", "100010001", "010000010"],
  ship: [
    "00000100000",
    "00001110000",
    "00011111000",
    "00111111100",
    "01111111110",
    "11101110111",
    "11001110011",
  ],
  ufo: ["00011111000", "00111111100", "01101010110", "11111111111", "01111111110", "00101010100"],
};

const rowConfig = [
  { sprite: "invaderA", color: "#e85d5d", score: 50 },
  { sprite: "invaderB", color: "#f0a44a", score: 40 },
  { sprite: "invaderC", color: "#f1d25a", score: 30 },
  { sprite: "invaderB", color: "#6fe0a1", score: 20 },
  { sprite: "invaderA", color: "#5fb6ff", score: 10 },
];

const makeSprite = (pattern, color) => {
  const h = pattern.length;
  const w = pattern[0].length;
  const block = 3;
  const canvas = document.createElement("canvas");
  canvas.width = w * block;
  canvas.height = h * block;
  const sctx = canvas.getContext("2d");
  sctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (pattern[y][x] !== "1") continue;
      const px = x * block;
      const py = y * block;
      sctx.fillStyle = color;
      sctx.fillRect(px, py, block, block);
      if (y === 0 || pattern[y - 1][x] !== "1") {
        sctx.fillStyle = shadeHex(color, 62);
        sctx.fillRect(px, py, block, 1);
      }
      if (x === 0 || pattern[y][x - 1] !== "1") {
        sctx.fillStyle = shadeHex(color, 34);
        sctx.fillRect(px, py + 1, 1, block - 1);
      }
      if (y === h - 1 || pattern[y + 1][x] !== "1") {
        sctx.fillStyle = shadeHex(color, -54);
        sctx.fillRect(px, py + block - 1, block, 1);
      }
      if (x === w - 1 || pattern[y][x + 1] !== "1") {
        sctx.fillStyle = shadeHex(color, -34);
        sctx.fillRect(px + block - 1, py + 1, 1, block - 1);
      }
    }
  }
  return { canvas, w, h };
};

const spriteCache = {
  ship: makeSprite(spriteDefs.ship, "#7bd5ff"),
  gold: makeSprite(spriteDefs.ufo, "#ffd166"),
  ufo: makeSprite(spriteDefs.ufo, "#ff6f91"),
  invaders: rowConfig.map((row) => ({
    primary: makeSprite(spriteDefs[row.sprite], row.color),
    alternate: makeSprite(spriteDefs[`${row.sprite}Alt`], row.color),
  })),
};

const drawSprite = (ctx, sprite, x, y, scale) => {
  const width = sprite.w * scale;
  const height = sprite.h * scale;
  const transform = ctx.getTransform();
  const sx = transform.a || 1;
  const sy = transform.d || 1;
  const drawX = Math.round((x - width / 2) * sx) / sx;
  const drawY = Math.round((y - height / 2) * sy) / sy;
  const drawWidth = Math.round(width * sx) / sx;
  const drawHeight = Math.round(height * sy) / sy;
  ctx.drawImage(sprite.canvas, drawX, drawY, drawWidth, drawHeight);
};

const drawVoxelBlock = (ctx, x, y, size, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = shadeHex(color, 58);
  ctx.fillRect(x, y, size, 1);
  ctx.fillRect(x, y + 1, 1, size - 1);
  ctx.fillStyle = shadeHex(color, -48);
  ctx.fillRect(x, y + size - 1, size, 1);
  ctx.fillRect(x + size - 1, y + 1, 1, size - 1);
};

const voxelGlyphs = {
  0: ["111", "101", "101", "101", "111"],
  1: ["010", "110", "010", "010", "111"],
  2: ["111", "001", "111", "100", "111"],
  3: ["111", "001", "111", "001", "111"],
  4: ["101", "101", "111", "001", "001"],
  5: ["111", "100", "111", "001", "111"],
  6: ["111", "100", "111", "101", "111"],
  7: ["111", "001", "010", "010", "010"],
  8: ["111", "101", "111", "101", "111"],
  9: ["111", "101", "111", "001", "111"],
  A: ["010", "101", "111", "101", "101"],
  C: ["111", "100", "100", "100", "111"],
  E: ["111", "100", "110", "100", "111"],
  H: ["101", "101", "111", "101", "101"],
  I: ["111", "010", "010", "010", "111"],
  O: ["111", "101", "101", "101", "111"],
  P: ["110", "101", "110", "100", "100"],
  R: ["110", "101", "110", "101", "101"],
  S: ["111", "100", "111", "001", "111"],
  V: ["101", "101", "101", "101", "010"],
  W: ["101", "101", "111", "111", "101"],
  "-": ["000", "000", "111", "000", "000"],
  "<": ["001", "010", "100", "010", "001"],
  ">": ["100", "010", "001", "010", "100"],
  " ": ["0", "0", "0", "0", "0"],
};

export function createApp(osAPI) {
  const appId = "space-defender";
  const controller = new AbortController();
  const { signal } = controller;

  const wrapper = document.createElement("div");
  wrapper.className = "space-defender-app";

  const { content, canvas, ctx, view, resizeObserver, clear } = createGameSurface({
    baseWidth: BASE_WIDTH,
    baseHeight: BASE_HEIGHT,
    fit: "contain",
  });
  wrapper.appendChild(content);
  content.style.flex = "1";
  content.style.minHeight = "0";
  content.style.position = "relative";

  let voxelLayer = null;
  try {
    voxelLayer = createVoxelRenderer({
      surface: canvas.parentElement,
      width: BASE_WIDTH,
      height: BASE_HEIGHT,
    });
  } catch (error) {
    console.error("Space Defender voxel renderer unavailable; using canvas fallback.", error);
  }

  const $ = (id) => document.getElementById(id);
  const cabinet = $("cabinet"),
    panel = $("panel"),
    prefs = $("prefs");
  const pad = $("pad"),
    stage = $("stage"),
    fullscreen = $("fullscreen");
  const coarse = matchMedia("(pointer: coarse)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const listen = (node, event, fn) => node.addEventListener(event, fn, { signal });
  const readLocal = (key) => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  };
  const store = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* Private browsing can block storage. */
    }
  };
  const settings = {
    difficulty: "normal",
    controls: "auto",
    sfx: true,
    music: true,
    ...readLocal(SETTINGS_KEY),
  };
  if (!Object.hasOwn(DIFFICULTY, settings.difficulty)) settings.difficulty = "normal";
  // Old installs stored "keyboard" even if the player never chose a control.
  if (!settings.touchReady && coarse.matches) settings.controls = "auto";
  settings.touchReady = true;
  if (![...$("controls").options].some((o) => o.value === settings.controls)) settings.controls = "auto";
  let highScore = 0,
    shots = 0,
    hits = 0,
    nextShip = SHIP_INTERVAL,
    elapsed = 0;
  let dirty = true,
    playingName = "",
    intermission = 0,
    resumeTime = 0,
    awardTime = 0;
  const fmt = (n) => String(n).padStart(6, "0");
  const stat = Object.fromEntries(
    [...document.querySelectorAll("[data-stat]")].map((el) => [el.dataset.stat, el]),
  );
  const setText = (node, text) => {
    if (node.textContent !== text) node.textContent = text;
  };
  const rows = (target, items) => {
    target.replaceChildren(
      ...items.map((pair) => {
        const line = document.createElement("div");
        for (const text of pair) {
          const span = document.createElement("span");
          span.textContent = text;
          line.append(span);
        }
        return line;
      }),
    );
  };
  const storedScores = readLocal(RECORDS_KEY);
  const records = typeof storedScores === "object" && !Array.isArray(storedScores) ? storedScores : {};
  // The original high score had no difficulty attached. Keep it separate.
  const legacy = Number(readLocal("space-defender_highscore"));
  if (Number.isFinite(legacy) && legacy > 0) $("legacy").textContent = "Original best · " + fmt(legacy);
  const difficultyKey = () => "arcade-" + settings.difficulty;
  const loadRecords = (fallback) => {
    const saved = window.GameScores?.game(appId);
    const key = difficultyKey();
    const best = saved?.best?.["solo:" + key + ":score"];
    const recent = (saved?.recent || []).filter((r) => r.metric === "score" && r.difficulty === key);
    if (best && !recent.some((r) => r.achievedAt === best.achievedAt)) recent.push(best);
    const old = Array.isArray(records[key]) ? records[key].filter((r) => Number.isFinite(r?.score)) : [];
    if (fallback) old.push(fallback);
    const known = new Set(old.map((r) => r.at));
    for (const r of recent)
      if (!known.has(r.achievedAt)) old.push({ name: r.meta?.name, score: r.value, at: r.achievedAt });
    records[key] = old
      .filter((r) => Number.isFinite(r.score))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    highScore = records[key][0]?.score || 0;
    store(RECORDS_KEY, records);
    const lines = records[key]
      .slice(0, 3)
      .map((r, i) => [i + 1 + "  " + (nickname(r.name) || "Player"), fmt(r.score)]);
    if (lines.length) rows($("records"), lines);
    else $("records").textContent = "Stop the fleet before it reaches your ship.";
  };
  const instructions = {
    keyboard: "Move with A/D or ← → · Hold Space to fire · P pauses",
    mouse: "Move to steer · Hold the mouse button to fire · P pauses",
    drag: "Slide below the ship to steer. Hold to fire.",
    buttons: "Hold an arrow to steer. Use a second finger to fire.",
  };
  function syncControls() {
    const mode = settings.controls === "auto" ? (coarse.matches ? "drag" : "keyboard") : settings.controls;
    cabinet.dataset.controls = mode;
    const slide = orient.matches ? "Slide on the pad to steer. Hold to fire." : instructions.drag;
    $("instructions").textContent = mode === "drag" ? slide : instructions[mode];
    $("guide").textContent =
      $("instructions").textContent + (mode === "keyboard" ? " Press R while paused to restart." : "");
  }
  function showPanel() {
    dirty = true;
    const intro = state === "intro",
      ended = state === "gameover";
    panel.hidden = state === "playing";
    $("pause").disabled = state !== "playing";
    $("deck").inert = state !== "playing";
    $("logo").hidden = !intro;
    $("headline").hidden = intro;
    $("headline").textContent = ended ? "Game over" : "Paused";
    $("results").hidden = !ended;
    $("records").hidden = !intro;
    $("legacy").hidden = !intro || !legacy;
    $("restart").hidden = state !== "paused";
    $("start").textContent = intro ? "Defend Earth" : ended ? "Defend again" : "Resume";
    $("subtitle").textContent = intro
      ? settings.difficulty + " · " + (records[difficultyKey()]?.length ? "Local scores" : "Solo defense")
      : "Wave " + level + " · " + fmt(score) + " points";
    panel.scrollTop = 0;
    $("banner").hidden = true;
    $("award").hidden = true;
    cabinet.dataset.state = state;
    updateHud();
  }
  function finish() {
    if (state !== "playing") return;
    const record = score > highScore;
    alive = false;
    state = "gameover";
    clearInput();
    stopMarch();
    const accuracy = shots ? Math.round((hits / shots) * 100) : 0;
    const meta = { name: playingName, runMs: Math.round(elapsed * 1000), wave: level, hits, shots };
    let saved;
    try {
      saved = window.GameScores?.record({
        game: appId,
        mode: "solo",
        difficulty: difficultyKey(),
        value: score,
        meta,
      });
    } catch {}
    loadRecords(saved ? null : { name: playingName, score, at: new Date().toISOString() });
    rows($("results"), [
      ["Pilot", playingName || "Player"],
      ["Destroyed", hits],
      ["Accuracy", accuracy + "%"],
      [record ? "New personal best" : "Best · " + settings.difficulty, fmt(highScore)],
    ]);
    showPanel();
  }
  function award(points) {
    score += points;
    if (score >= nextShip) {
      nextShip += SHIP_INTERVAL;
      lives++;
      awardTime = 2;
      $("award").textContent = "+1 ship · " + lives + " ready";
    }
  }
  const shipScale = 4;
  const invaderScale = 4;
  const ufoScale = 4;

  let player = {
    x: view.baseWidth / 2,
    y: view.baseHeight - 48,
    width: spriteCache.ship.w * shipScale,
    height: spriteCache.ship.h * shipScale,
  };
  let bullets = [];
  let enemyBullets = [];
  let invaders = [];
  let shields = [];
  let formationX = 60;
  let formationY = HUD_HEIGHT + 40;
  let direction = 1;
  let formationFrame = 0;
  let marchDistance = 0;
  let impactFreeze = 0;
  let screenShake = 0;
  let speed = 32;
  let drop = 15;
  let level = 1;
  let score = 0;
  let lives = 3;
  let respawnTimer = 0;
  let alive = true;
  let state = "intro"; // intro | playing | paused | gameover
  let fireCooldown = 0;
  const keys = new Set(),
    pointers = new Map();
  function held(action) {
    for (const item of pointers.values()) if (item.action === action) return true;
    return false;
  }
  let starSeed = 0x51ace;
  const starRandom = () => {
    starSeed |= 0;
    starSeed = (starSeed + 0x6d2b79f5) | 0;
    let value = Math.imul(starSeed ^ (starSeed >>> 15), 1 | starSeed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const stars = Array.from({ length: 125 }, () => ({
    x: starRandom() * view.baseWidth,
    y: starRandom() * view.baseHeight,
    size: starRandom() > 0.88 ? 2 : 1,
    phase: starRandom() * Math.PI * 2,
    speed: 0.35 + starRandom() * 1.15,
    tint: starRandom(),
    depth: 0.2 + starRandom() * 0.8,
  }));

  let invaderFireTimer = 0;
  let ufo = null;
  let ufoCooldown = 12 + Math.random() * 12;
  let particles = [];
  let scorePopups = [];

  const pewAudio = new Audio("./sfx/pew.mp3");
  const explosionAudio = new Audio("./sfx/explosion.mp3");
  const enemyHitAudio = new Audio("./sfx/enemy-hit.mp3");
  const ufoAudio = new Audio("./sfx/gameover2.mp3");
  [pewAudio, explosionAudio, enemyHitAudio, ufoAudio].forEach((audio) => {
    audio.preload = "auto";
    audioRegistry.registerMediaElement(appId, audio);
  });

  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  audioRegistry.registerContext(appId, audioCtx);
  let marchTimer = null;
  let marchStep = 0;
  const marchNotes = [196, 185, 175, 165];
  let lastTempo = 0;

  const markAudioActive = (durationMs) => {
    audioRegistry.setAudioActive(appId, true);
    window.clearTimeout(markAudioActive.timer);
    markAudioActive.timer = window.setTimeout(() => audioRegistry.setAudioActive(appId, false), durationMs);
  };

  const playSfx = (audio) => {
    if (!settings.sfx) return;
    audio.currentTime = 0;
    audio.play().catch(() => {});
    markAudioActive(300);
  };

  const playEnemyHit = () => {
    playSfx(enemyHitAudio);
  };

  const startMarch = (tempo) => {
    if (!settings.music) return;
    if (audioCtx.state !== "running") audioCtx.resume().catch(() => {});
    if (marchTimer && Math.abs(tempo - lastTempo) < 0.03) return;
    if (marchTimer) clearInterval(marchTimer);
    lastTempo = tempo;
    marchStep = 0;
    marchTimer = setInterval(() => {
      if (!settings.music || state !== "playing") return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "square";
      osc.frequency.value = marchNotes[marchStep % marchNotes.length];
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + tempo * 0.8);
      marchStep += 1;
    }, tempo * 1000);
  };

  const stopMarch = () => {
    if (marchTimer) clearInterval(marchTimer);
    marchTimer = null;
  };

  const diffSettings = () => DIFFICULTY[settings.difficulty] || DIFFICULTY.normal;

  const addVoxelText = (target, text, centerX, topY, color, size = 2, depth = 3) => {
    const glyphs = [...text].map((character) => voxelGlyphs[character] || voxelGlyphs[" "]);
    const widths = glyphs.map((glyph) => glyph[0].length);
    const totalWidth =
      (widths.reduce((sum, width) => sum + width, 0) + Math.max(0, glyphs.length - 1)) * size;
    let cursorX = centerX - totalWidth / 2;
    glyphs.forEach((glyph, glyphIndex) => {
      glyph.forEach((row, rowIndex) => {
        for (let column = 0; column < row.length; column += 1) {
          if (row[column] !== "1") continue;
          target.push({
            x: cursorX + column * size + size / 2,
            y: topY + rowIndex * size + size / 2,
            z: depth / 2,
            size: size * 0.9,
            depth,
            color,
          });
        }
      });
      cursorX += (widths[glyphIndex] + 1) * size;
    });
  };

  // Cache the original arcade glyphs until a digit or the viewport scale changes.
  const hud = [];
  let hudKey;
  const updateHud = () => {
    setText(stat.score, fmt(score));
    setText(stat.high, fmt(Math.max(score, highScore)));
    setText(stat.level, String(level).padStart(2, "0"));
    setText(stat.lives, String(lives));
    const compact = view.scale < 0.96;
    const key = [score, highScore, level, lives, compact].join("/");
    if (hudKey === key) return;
    hudKey = key;
    hud.length = 0;
    for (const [x, label, value, color] of [
      [90, "SCORE<1>", stat.score.textContent, "#71dcff"],
      [255, "HI-SCORE", stat.high.textContent, "#938bff"],
      [405, "WAVE", stat.level.textContent, "#ffd166"],
      [530, "SHIPS", stat.lives.textContent, "#76ec9f"],
    ]) {
      addVoxelText(hud, label, x, compact ? 5 : 9, color, compact ? 3.2 : 2.2, 3);
      addVoxelText(hud, value, x, 25, "#f7f7f2", Math.min(compact ? 4 : 3, 32 / value.length), 4);
    }
  };

  const createInvaders = () => {
    invaders = [];
    const rows = 5;
    const cols = 11;
    const spacingX = INVADER_SPACING_X;
    const spacingY = INVADER_SPACING_Y;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        invaders.push({ row: r, col: c, alive: true });
      }
    }
    formationX = 70;
    formationY = HUD_HEIGHT + 36;
  };

  const createShields = () => {
    shields = [];
    const baseY = view.baseHeight - 130;
    const positions = [82, 202, 322, 442];
    const bunker = ["01111110", "11111111", "11111111", "11100111", "11000011"];
    positions.forEach((x) => {
      for (let row = 0; row < bunker.length; row += 1) {
        for (let col = 0; col < bunker[row].length; col += 1) {
          if (bunker[row][col] === "1") shields.push({ x: x + col * 8, y: baseY + row * 8, hp: 3 });
        }
      }
    });
  };

  const spawnImpact = (x, y, color = "#71dcff", count = 9, force = 55) => {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 12 + Math.random() * force;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.18 + Math.random() * 0.3,
        maxLife: 0.48,
        size: Math.random() > 0.65 ? 3 : 2,
        color,
        drag: 0.9,
      });
    }
  };

  const spawnExplosion = (x, y, sourceColor = "#ffd166") => {
    const colors = [shadeHex(sourceColor, 70), sourceColor, shadeHex(sourceColor, -55), "#fff0a8", "#ff8b54"];
    for (let i = 0; i < (reduced.matches ? 9 : 52); i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 145;
      const life = 0.45 + Math.random() * 0.7;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: Math.random() > 0.78 ? 4 : Math.random() > 0.42 ? 3 : 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        drag: 0.975,
      });
    }
    impactFreeze = 0.04;
    screenShake = reduced.matches ? 0 : 0.16;
  };

  const spawnEnemyBurst = (x, y, sourceColor) => {
    const colors = [shadeHex(sourceColor, 55), sourceColor, shadeHex(sourceColor, -40), "#fff0a8"];
    for (let i = 0; i < (reduced.matches ? 5 : 20); i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 72;
      const life = 0.22 + Math.random() * 0.3;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: Math.random() > 0.7 ? 3 : 2,
        color: colors[Math.floor(Math.random() * colors.length)],
        drag: 0.95,
      });
    }
  };

  const reset = () => {
    score = 0;
    nextShip = SHIP_INTERVAL;
    level = 1;
    lives = diffSettings().lives;
    bullets = [];
    enemyBullets = [];
    particles = [];
    scorePopups = [];
    ufo = null;
    ufoCooldown = 12 + Math.random() * 12;
    speed = diffSettings().speed;
    direction = 1;
    formationFrame = 0;
    marchDistance = 0;
    impactFreeze = 0;
    screenShake = 0;
    respawnTimer = 0;
    alive = true;
    player.x = view.baseWidth / 2;
    createInvaders();
    createShields();
    state = "intro";
  };

  const startGame = () => {
    reset();
    clearInput();
    playingName = readName();
    shots = hits = elapsed = awardTime = fireCooldown = invaderFireTimer = resumeTime = 0;
    nextShip = SHIP_INTERVAL;
    intermission = 1.15;
    state = "playing";
    audioCtx.resume().catch(() => {});
    showPanel();
  };

  const firePlayer = () => {
    if (!alive || state !== "playing") return;
    const limit = diffSettings().playerShots;
    if (bullets.length >= limit) return;
    if (fireCooldown > 0) return;
    bullets.push({ x: player.x, y: player.y - 12, vy: -280, trailTimer: 0 });
    spawnImpact(player.x, player.y - 14, "#fff0a8", 6, 35);
    shots++;
    fireCooldown = 0.35;
    playSfx(pewAudio);
  };

  function step(dt) {
    if (state !== "playing" || document.hidden) return;
    if (resumeTime > 0 || intermission > 0) {
      const resume = resumeTime > 0;
      setText(
        $("banner"),
        resume
          ? "Ready · " + Math.ceil(resumeTime)
          : level > 1 && intermission > 1.1
            ? "Wave " + (level - 1) + " clear   +" + WAVE_BONUS
            : "Wave " + String(level).padStart(2, "0"),
      );
      $("banner").hidden = false;
      if (resume) resumeTime = Math.max(0, resumeTime - dt);
      else intermission = Math.max(0, intermission - dt);
      return;
    }
    $("banner").hidden = true;
    elapsed += dt;
    awardTime = Math.max(0, awardTime - dt);
    $("award").hidden = !awardTime;
    screenShake = Math.max(0, screenShake - dt);
    if (impactFreeze > 0) {
      impactFreeze = Math.max(0, impactFreeze - dt);
      return;
    }

    const left = held("left") || keys.has("ArrowLeft") || keys.has("KeyA");
    const right = held("right") || keys.has("ArrowRight") || keys.has("KeyD");
    steer(player.x + (Number(right) - Number(left)) * 220 * dt);
    fireCooldown = Math.max(0, fireCooldown - dt);
    if (keys.has("Space") || held("fire") || held("drag")) firePlayer();
    respawnTimer = Math.max(0, respawnTimer - dt);

    const aliveInvaders = invaders.filter((i) => i.alive);
    const totalInvaders = invaders.length;
    const aliveCount = aliveInvaders.length || 1;
    const speedBoost = 1 + (1 - aliveCount / totalInvaders) * 1.6;
    const moveSpeed = speed * speedBoost * (1 + (level - 1) * 0.04);

    if (aliveInvaders.length) {
      const minCol = Math.min(...aliveInvaders.map((i) => i.col));
      const maxCol = Math.max(...aliveInvaders.map((i) => i.col));
      const leftEdge = formationX + minCol * INVADER_SPACING_X;
      const rightEdge = formationX + maxCol * INVADER_SPACING_X;
      const leftBound = 30;
      const rightBound = view.baseWidth - 30;
      if (leftEdge <= leftBound || rightEdge >= rightBound) {
        direction *= -1;
        formationFrame = formationFrame ? 0 : 1;
        formationY += drop;
        // Nudge back inside bounds to avoid repeated edge-trigger drops.
        formationX = Math.min(
          Math.max(formationX, leftBound - minCol * INVADER_SPACING_X),
          rightBound - maxCol * INVADER_SPACING_X,
        );
        formationX += direction * 4;
      } else {
        const movement = direction * moveSpeed * dt;
        formationX += movement;
        marchDistance += Math.abs(movement);
        if (marchDistance >= 8) {
          formationFrame = formationFrame ? 0 : 1;
          marchDistance %= 8;
        }
      }
      const bottomRow = Math.max(...aliveInvaders.map((i) => i.row));
      if (formationY + bottomRow * INVADER_SPACING_Y > player.y - 30) return finish();
    }

    const beatTempo = Math.max(0.12, 0.4 - speedBoost * 0.08);
    startMarch(beatTempo);

    bullets.forEach((b) => {
      b.fromY = b.y;
      b.y += b.vy * dt;
      b.trailTimer = (b.trailTimer || 0) + dt;
      if (b.trailTimer >= 0.035) {
        b.trailTimer = 0;
        particles.push({
          x: b.x - 1,
          y: b.y + 7,
          vx: (Math.random() - 0.5) * 10,
          vy: 28,
          life: 0.18,
          maxLife: 0.18,
          size: 2,
          color: "#ffd166",
          drag: 0.92,
        });
      }
    });

    enemyBullets.forEach((b) => {
      b.fromY = b.y;
      b.y += b.vy * dt;
      b.trailTimer = (b.trailTimer || 0) + dt;
      if (b.trailTimer >= 0.045) {
        b.trailTimer = 0;
        particles.push({
          x: b.x - 1,
          y: b.y - 5,
          vx: (Math.random() - 0.5) * 8,
          vy: -20,
          life: 0.2,
          maxLife: 0.2,
          size: 2,
          color: "#ff6f91",
          drag: 0.92,
        });
      }
    });
    enemyBullets = enemyBullets.filter((b) => b.y < view.baseHeight + 20);

    particles.forEach((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= p.drag || 0.98;
      p.vy *= p.drag || 0.98;
      p.life -= dt;
    });
    particles = particles.filter((p) => p.life > 0).slice(-520);

    scorePopups.forEach((p) => {
      p.y -= 14 * dt;
      p.life -= dt;
    });
    scorePopups = scorePopups.filter((p) => p.life > 0);

    if (ufo) {
      ufo.x += ufo.vx * dt;
      if (ufo.x < -40 || ufo.x > view.baseWidth + 40) {
        ufo = null;
        ufoCooldown = 12 + Math.random() * 12;
      }
    } else {
      ufoCooldown = Math.max(0, ufoCooldown - dt);
      if (ufoCooldown <= 0) {
        const fromLeft = Math.random() > 0.5;
        const gold = Math.random() < 0.22;
        ufo = {
          x: fromLeft ? -30 : view.baseWidth + 30,
          y: HUD_HEIGHT + 8,
          vx: (fromLeft ? 1 : -1) * (gold ? 165 : 120),
          gold,
        };
        playSfx(ufoAudio);
      }
    }

    bullets.forEach((b) => {
      invaders.forEach((i) => {
        if (!i.alive) return;
        const x = formationX + i.col * INVADER_SPACING_X;
        const y = formationY + i.row * INVADER_SPACING_Y;
        const sprite = spriteCache.invaders[i.row].primary;
        const hitW = sprite.w * invaderScale * 0.6;
        const hitH = sprite.h * invaderScale * 0.6;
        if (Math.abs(b.x - x) < hitW / 2 && Math.abs(b.y - y) < hitH / 2) {
          i.alive = false;
          b.hit = true;
          hits++;
          award(rowConfig[i.row].score);
          scorePopups.push({ x, y, text: `+${rowConfig[i.row].score}`, life: 1 });
          playEnemyHit();
          spawnEnemyBurst(x, y, rowConfig[i.row].color);
        }
      });
      if (ufo && !b.hit) {
        const ufoSprite = spriteCache.ufo;
        const ufoW = ufoSprite.w * ufoScale * 0.6;
        const ufoH = ufoSprite.h * ufoScale * 0.5;
        if (Math.abs(b.x - ufo.x) < ufoW / 2 && Math.abs(b.y - ufo.y) < ufoH / 2) {
          b.hit = true;
          hits++;
          const value = ufo.gold ? 500 : 200;
          award(value);
          scorePopups.push({ x: ufo.x, y: ufo.y, text: `+${value}`, life: 1.4 });
          spawnExplosion(ufo.x, ufo.y, ufo.gold ? "#ffd166" : "#ff6f91");
          ufo = null;
          ufoCooldown = 12 + Math.random() * 12;
        }
      }
    });
    bullets = bullets.filter((b) => !b.hit && b.y >= HUD_HEIGHT);

    // A fast projectile may traverse more than a shield cell in one frame.
    const stopped = (b) => {
      let first;
      for (const s of shields) {
        if (
          !s.hp ||
          b.x < s.x ||
          b.x >= s.x + 8 ||
          Math.min(b.y, b.fromY) > s.y + 8 ||
          Math.max(b.y, b.fromY) < s.y
        )
          continue;
        if (!first || (s.y - first.y) * b.vy < 0) first = s;
      }
      if (!first) return false;
      first.hp--;
      spawnImpact(b.x, first.y + 4, b.vy < 0 ? "#71dcff" : "#ff6f91");
      return true;
    };
    bullets = bullets.filter((b) => !stopped(b));
    enemyBullets = enemyBullets.filter((b) => !stopped(b));

    enemyBullets.forEach((b) => {
      if (
        respawnTimer <= 0 &&
        b.x > player.x - player.width / 2 &&
        b.x < player.x + player.width / 2 &&
        b.y > player.y - player.height / 2 &&
        b.y < player.y + player.height / 2
      ) {
        b.hit = true;
        respawnTimer = 3;
        lives -= 1;
        spawnExplosion(player.x, player.y, "#71dcff");
        playSfx(explosionAudio);
        if (lives <= 0) {
          finish();
        } else {
          player.x = view.baseWidth / 2;
        }
      }
    });
    enemyBullets = enemyBullets.filter((b) => !b.hit);

    if (state !== "playing") return;
    if (invaders.every((i) => !i.alive)) {
      award(WAVE_BONUS);
      stopMarch();
      bullets = [];
      enemyBullets = [];
      ufo = null;
      invaderFireTimer = 0;
      ufoCooldown = 12 + Math.random() * 12;
      intermission = 2.4;
      dirty = true;
      level += 1;
      speed += 6;
      direction = 1;
      createInvaders();
      return;
    }

    const fireChance = diffSettings().fireRate * (1 + level * 0.06) * dt;
    invaderFireTimer += fireChance;
    if (invaderFireTimer > 0.6) {
      invaderFireTimer = 0;
      const shooters = invaders.filter((i) => i.alive);
      if (shooters.length) {
        const shooter = shooters[Math.floor(Math.random() * shooters.length)];
        enemyBullets.push({
          x: formationX + shooter.col * INVADER_SPACING_X,
          y: formationY + shooter.row * INVADER_SPACING_Y,
          vy: 200 + level * 6,
          trailTimer: 0,
        });
      }
    }

    resourceTracker.setAppTotal(
      appId,
      "entities",
      (bullets.length +
        enemyBullets.length +
        invaders.length +
        shields.length +
        particles.length +
        scorePopups.length +
        (ufo ? 1 : 0)) *
        52,
      "Entity buffers",
    );
  }

  // Reuse the voxel descriptions for identical sprites across frames.
  const patterns = new Map();
  const pool = [];
  function addPatternVoxels(target, pattern, cx, cy, color, size, depth) {
    if (!patterns.has(pattern)) patterns.set(pattern, new Map());
    const variants = patterns.get(pattern);
    if (!variants.has(color)) {
      const blocks = [];
      pattern.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] !== "1") continue;
          const shade = pattern[y - 1]?.[x] !== "1" ? 32 : pattern[y + 1]?.[x] !== "1" ? -42 : 0;
          blocks.push({
            dx: (x - (row.length - 1) / 2) * size,
            dy: (y - (pattern.length - 1) / 2) * size,
            color: shade ? shadeHex(color, shade) : color,
          });
        }
      });
      variants.set(color, blocks);
    }
    for (const block of variants.get(color)) {
      const v = (pool[target.length] ??= {});
      v.x = cx + block.dx;
      v.y = cy + block.dy;
      v.z = depth / 2;
      v.size = size * 0.9;
      v.depth = depth;
      v.color = block.color;
      target.push(v);
    }
  }
  // Soft light behind the hard pixel cores, generated once per palette.
  function halo(color) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 48;
    const g = tile.getContext("2d");
    const gradient = g.createRadialGradient(24, 24, 1, 24, 24, 24);
    gradient.addColorStop(0, color + "bd");
    gradient.addColorStop(0.45, color + "47");
    gradient.addColorStop(1, color + "00");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 48, 48);
    return tile;
  }
  const hot = halo("#ff2449"),
    flare = halo("#ffb632");
  const draw = () => {
    if (document.hidden || (!dirty && (state !== "playing" || resumeTime > 0 || intermission > 0))) return;
    dirty = false;
    clear();
    updateHud();
    ctx.imageSmoothingEnabled = false;
    const backdrop = ctx.createLinearGradient(0, 0, 0, view.baseHeight);
    backdrop.addColorStop(0, "#07101a");
    backdrop.addColorStop(0.55, "#080d16");
    backdrop.addColorStop(1, "#03070d");
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, view.baseWidth, view.baseHeight);

    const starTime = reduced.matches ? 0 : elapsed;
    const haze = ctx.createRadialGradient(450, 330, 0, 450, 330, 245);
    haze.addColorStop(0, "#12386352");
    haze.addColorStop(1, "#07101a00");
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, BASE_WIDTH, BASE_HEIGHT);
    stars.forEach((star) => {
      const alpha = 0.14 + star.depth * 0.18 + (Math.sin(starTime * star.speed + star.phase) + 1) * 0.1;
      const rgb = star.tint > 0.9 ? "255,220,151" : star.tint > 0.68 ? "113,220,255" : "198,224,242";
      const starX =
        (star.x +
          14 +
          starTime * star.depth * 0.7 -
          (reduced.matches ? 0 : (player.x - 300) * star.depth * 0.045)) %
        view.baseWidth;
      const starY = (star.y + starTime * star.depth * 1.8) % view.baseHeight;
      if (starY < HUD_HEIGHT) return;
      ctx.fillStyle = `rgba(${rgb},${alpha})`;
      ctx.fillRect(Math.round(starX), Math.round(starY), star.size, star.size);
      if (star.depth > 0.82 && star.tint > 0.94) ctx.fillRect(Math.round(starX), Math.round(starY - 3), 1, 3);
    });

    // Draw outside the shake transform so all four counters stay steady.
    const showHud = state !== "intro";
    const voxelScene = voxelLayer && showHud ? hud.slice() : [];
    if (!voxelLayer && showHud) {
      for (const block of hud) {
        ctx.fillStyle = block.color;
        const size = block.size / 0.9;
        ctx.fillRect(block.x - size / 2, block.y - size / 2, size, size);
      }
    }
    let shakeX = 0;
    let shakeY = 0;
    if (screenShake > 0) {
      const strength = Math.min(2, screenShake * 12);
      shakeX = Math.round((Math.random() - 0.5) * strength);
      shakeY = Math.round((Math.random() - 0.5) * strength);
    }
    ctx.save();
    ctx.translate(shakeX, shakeY);

    if (ufo) {
      if (voxelLayer)
        addPatternVoxels(
          voxelScene,
          spriteDefs.ufo,
          ufo.x + shakeX,
          ufo.y + shakeY,
          ufo.gold ? "#ffd166" : "#ff6f91",
          4.2,
          5.5,
        );
      else drawSprite(ctx, ufo.gold ? spriteCache.gold : spriteCache.ufo, ufo.x, ufo.y, ufoScale);
    }

    invaders.forEach((i) => {
      if (!i.alive) return;
      const pattern = formationFrame
        ? spriteDefs[`${rowConfig[i.row].sprite}Alt`]
        : spriteDefs[rowConfig[i.row].sprite];
      if (voxelLayer) {
        addPatternVoxels(
          voxelScene,
          pattern,
          formationX + i.col * INVADER_SPACING_X + shakeX,
          formationY + i.row * INVADER_SPACING_Y + shakeY,
          rowConfig[i.row].color,
          4,
          5,
        );
      } else {
        const sprite = formationFrame
          ? spriteCache.invaders[i.row].alternate
          : spriteCache.invaders[i.row].primary;
        drawSprite(
          ctx,
          sprite,
          formationX + i.col * INVADER_SPACING_X,
          formationY + i.row * INVADER_SPACING_Y,
          invaderScale,
        );
      }
    });

    if (alive) {
      const shipColor =
        respawnTimer > 0 && (reduced.matches || Math.floor(starTime * 6) % 2) ? "#356276" : "#71dcff";
      if (voxelLayer) {
        addPatternVoxels(voxelScene, spriteDefs.ship, player.x + shakeX, player.y + shakeY, shipColor, 4, 6);
        for (const side of [-1, 1]) {
          voxelScene.push({
            x: player.x + side * 18 + shakeX,
            y: player.y + 6 + shakeY,
            z: 5,
            size: 4,
            depth: 6,
            color: "#ffcb65",
          });
          voxelScene.push({
            x: player.x + side * 8 + shakeX,
            y: player.y + 4 + shakeY,
            z: 5,
            size: 4,
            depth: 6,
            color: "#3276df",
          });
        }
        voxelScene.push({
          x: player.x + shakeX,
          y: player.y - 5 + shakeY,
          z: 5,
          size: 5,
          depth: 7,
          color: "#16384a",
        });
      } else {
        drawSprite(ctx, spriteCache.ship, player.x, player.y, shipScale);
      }
      const flameLength = Math.floor(starTime * 16) % 2 ? 9 : 5;
      ctx.drawImage(flare, player.x - 13, player.y + 8, 26, 20);
      ctx.fillStyle = "#fff0a8";
      ctx.fillRect(Math.round(player.x - 5), Math.round(player.y + 13), 3, flameLength);
      ctx.fillRect(Math.round(player.x + 3), Math.round(player.y + 13), 3, flameLength);
      ctx.fillStyle = "#ff8b54";
      ctx.fillRect(Math.round(player.x - 4), Math.round(player.y + 13 + flameLength), 2, 2);
      ctx.fillRect(Math.round(player.x + 4), Math.round(player.y + 13 + flameLength), 2, 2);
    }

    shields.forEach((s) => {
      if (s.hp <= 0) return;
      const shieldColor = s.hp === 3 ? "#72c8e8" : s.hp === 2 ? "#447dba" : "#d38b50";
      if (voxelLayer)
        voxelScene.push({
          x: s.x + 3.5 + shakeX,
          y: s.y + 3.5 + shakeY,
          z: 3.5,
          size: s.hp + 4,
          depth: s.hp + 4,
          color: shieldColor,
        });
      else drawVoxelBlock(ctx, s.x, s.y, 7, shieldColor);
    });

    bullets.forEach((b) => {
      ctx.drawImage(flare, b.x - 8, b.y - 13, 16, 26);
      ctx.fillStyle = "#fff0a8";
      ctx.fillRect(Math.round(b.x - 1), Math.round(b.y - 6), 3, 9);
      ctx.fillStyle = "#ff9f43";
      ctx.fillRect(Math.round(b.x), Math.round(b.y + 3), 2, 3);
    });
    enemyBullets.forEach((b) => {
      ctx.drawImage(hot, b.x - 11, b.y - 14, 22, 28);
      ctx.fillStyle = "#ff4562";
      ctx.fillRect(b.x - 3, b.y - 4, 7, 9);
      ctx.fillStyle = "#fff6ef";
      ctx.fillRect(Math.round(b.x - 1), Math.round(b.y - 4), 3, 7);
      ctx.fillStyle = "#c43f65";
      ctx.fillRect(Math.round(b.x), Math.round(b.y + 3), 2, 3);
    });

    particles.forEach((p) => {
      if (p.y < HUD_HEIGHT) return;
      if (!reduced.matches && p.maxLife > 0.4 && p.life > p.maxLife - 0.1) {
        ctx.fillStyle = "#ffe9afaa";
        ctx.fillRect(p.x - 2, p.y - 2, 5, 5);
      }
      const size = p.size || 2;
      const lifeRatio = Math.min(1, Math.max(0, p.life / (p.maxLife || 0.7)));
      if (voxelLayer) {
        voxelScene.push({
          x: p.x + shakeX,
          y: p.y + shakeY,
          z: size * lifeRatio * 1.8,
          size: Math.max(1.3, size * lifeRatio),
          depth: Math.max(1.5, size * 1.5 * lifeRatio),
          color: p.color || "#ffd166",
        });
      } else {
        ctx.globalAlpha = lifeRatio;
        drawVoxelBlock(
          ctx,
          Math.round(p.x),
          Math.round(p.y),
          Math.max(2, Math.round(size * lifeRatio)),
          p.color || "#ffd166",
        );
      }
    });
    ctx.restore();
    ctx.globalAlpha = 1;
    voxelLayer?.render(voxelScene);

    scorePopups.forEach((p) => {
      ctx.fillStyle = "rgba(255, 214, 102, 0.95)";
      ctx.font = "12px 'Avenir Next', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.text, p.x, Math.max(HUD_HEIGHT + 14, p.y));
    });
  };
  function steer(x) {
    player.x = Math.max(22, Math.min(BASE_WIDTH - 22, x));
  }
  function release(id) {
    const item = pointers.get(id);
    if (!item) return;
    pointers.delete(id);
    item.target.classList.remove("held");
    if (item.target.hasPointerCapture(id)) item.target.releasePointerCapture(id);
  }
  function clearInput() {
    keys.clear();
    for (const id of pointers.keys()) release(id);
  }
  function pause() {
    clearInput();
    if (state === "playing") {
      state = "paused";
      stopMarch();
      for (const audio of [pewAudio, explosionAudio, enemyHitAudio, ufoAudio]) audio.pause();
      audioCtx.suspend().catch(() => {});
      showPanel();
    }
  }
  function resume() {
    if (prefs.open || state !== "paused" || document.hidden) return;
    audioCtx.resume().catch(() => {});
    state = "playing";
    resumeTime = 3;
    showPanel();
  }
  function openPreferences() {
    pause();
    $("difficulty").value = settings.difficulty[0].toUpperCase() + settings.difficulty.slice(1);
    $("difficulty").disabled = state === "paused";
    $("difficulty-note").hidden = state !== "paused";
    $("controls").value = settings.controls;
    $("music").checked = settings.music;
    $("sfx").checked = settings.sfx;
    prefs.showModal();
    prefs.scrollTop = 0;
  }
  listen(prefs, "change", (e) => {
    const field = e.target;
    if (field.id === "difficulty") {
      if (state === "paused") return;
      settings.difficulty = field.value.toLowerCase();
      reset();
      loadRecords();
      showPanel();
    } else if (field.id === "controls") {
      settings.controls = field.value;
      clearInput();
      syncControls();
    } else if (field.id === "sfx" || field.id === "music") {
      settings[field.id] = field.checked;
    }
    store(SETTINGS_KEY, settings);
  });
  listen($("settings"), "click", openPreferences);
  listen($("pause"), "click", pause);
  listen($("start"), "click", () => {
    if (state === "paused") resume();
    else if (state !== "playing") startGame();
  });
  listen($("restart"), "click", () => {
    if (state === "paused") startGame();
  });
  const framed = window.parent !== window;
  fullscreen.hidden = !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  listen(fullscreen, "click", async () => {
    if (framed) {
      window.parent.postMessage({ type: "daemoncade:request-fullscreen" }, location.origin);
      return;
    }
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement)
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else {
        const root = document.documentElement;
        await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      }
    } catch {
      fullscreen.hidden = true;
    }
  });
  const orient = matchMedia("(orientation: landscape)");
  listen(orient, "change", () => {
    pause();
    syncControls();
  });
  listen(window, "resize", () => {
    dirty = true;
    clearInput();
  });
  listen(coarse, "change", () => {
    pause();
    syncControls();
  });
  listen(stage, "playcancel", pause);
  listen($("deck"), "playcancel", pause);
  listen(window, "pageshow", () => {
    dirty = true;
  });
  listen(document, "visibilitychange", () => {
    if (document.hidden) pause();
    else dirty = true;
  });
  if (voxelLayer) {
    listen(voxelLayer.canvas, "webglcontextlost", pause);
    listen(voxelLayer.canvas, "webglcontextrestored", () => {
      dirty = true;
    });
  }
  const repaint = new ResizeObserver(() => {
    dirty = true;
  });
  repaint.observe(canvas.parentElement);

  function pointerTarget(event) {
    const x = event.clientX;
    const rect = canvas.getBoundingClientRect();
    return ((x - rect.left) * BASE_WIDTH) / rect.width;
  }
  function press(event) {
    if (state !== "playing" || prefs.open || event.button !== 0) return;
    const target = event.currentTarget;
    let action = target.dataset.hold;
    if (target === stage) {
      if (
        event.pointerType === "mouse" &&
        cabinet.dataset.controls !== "mouse" &&
        settings.controls !== "auto"
      )
        return;
      if (
        event.pointerType !== "mouse" &&
        cabinet.dataset.controls !== "drag" &&
        settings.controls !== "auto"
      )
        return;
      action = "drag";
    }
    if (target === pad) action = "drag";
    if (held(action)) return;
    event.preventDefault();
    const anchored = target === stage;
    const item = { target, action, x: event.clientX, start: player.x, anchored };
    pointers.set(event.pointerId, item);
    target.setPointerCapture(event.pointerId);
    target.classList.add("held");
    if (action === "drag" && anchored && !resumeTime) steer(pointerTarget(event));
    if ((action === "fire" || action === "drag") && !resumeTime && !intermission) firePlayer();
  }
  function drag(event) {
    if (state !== "playing" || resumeTime) return;
    const item = pointers.get(event.pointerId);
    if (item?.action === "drag") {
      if (item.anchored) steer(pointerTarget(event));
      else {
        const width = pad.getBoundingClientRect().width;
        steer(item.start + ((event.clientX - item.x) * BASE_WIDTH) / Math.max(80, width * 0.72));
      }
    } else if (
      event.pointerType === "mouse" &&
      cabinet.dataset.controls === "mouse" &&
      event.currentTarget === stage
    )
      steer(pointerTarget(event));
  }
  for (const target of [stage, pad, ...document.querySelectorAll("[data-hold]")]) {
    listen(target, "pointerdown", press);
    listen(target, "pointermove", drag);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      listen(target, type, (e) => release(e.pointerId));
  }
  listen(document, "keydown", (e) => {
    if (prefs.open || e.ctrlKey || e.altKey || e.metaKey) return;
    const focused = e.target.closest?.("button");
    if (e.code === "KeyP" || e.code === "Escape") {
      if (!e.repeat) {
        if (state === "paused") resume();
        else pause();
      }
      return;
    }
    if (focused && ["Enter", "Space"].includes(e.code) && !focused.hidden && focused.getClientRects().length)
      return;
    if (state !== "playing") {
      if (e.code === "KeyR" && !e.repeat) {
        startGame();
        return;
      }
      if (!e.repeat && e.code === "Enter") {
        e.preventDefault();
        if (state === "paused") resume();
        else startGame();
      }
      return;
    }
    if (!["ArrowLeft", "ArrowRight", "KeyA", "KeyD", "Space"].includes(e.code)) return;
    e.preventDefault();
    keys.add(e.code);
    if (e.code === "Space" && !e.repeat && !intermission && !resumeTime) firePlayer();
  });
  listen(document, "keyup", (e) => keys.delete(e.code));

  const canvasToken = resourceTracker.claim(
    appId,
    "canvas",
    view.baseWidth * view.baseHeight * 4,
    "Game canvas",
  );

  const loop = createAppLoop(appId, {
    step,
    render: draw,
    isActive: () => content.isConnected,
  });
  loop.start();

  const observer = new MutationObserver(() => {
    if (!content.isConnected) {
      observer.disconnect();
      controller.abort();
      repaint.disconnect();
      resizeObserver.disconnect();
      loop.stop();
      stopMarch();
      resourceTracker.release(canvasToken);
      audioRegistry.clear(appId);
      if (markAudioActive.timer) clearTimeout(markAudioActive.timer);
      [pewAudio, explosionAudio, enemyHitAudio, ufoAudio].forEach((audio) => {
        audio.pause();
        audio.currentTime = 0;
      });
      audioCtx.close().catch(() => {});
      voxelLayer?.destroy();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  osAPI?.registerAppMenu?.("space-defender", {
    appName: "Space Defender",
    menus: [
      {
        title: "Space Defender",
        items: [
          { label: "Start New Game", onClick: startGame },
          { label: "Preferences", onClick: openPreferences },
        ],
      },
      { title: "Edit", items: [{ label: "Undo", disabled: true }] },
      { title: "View", items: [{ label: "Zoom In", disabled: true }] },
      { title: "Window", items: [{ label: "Minimize All", disabled: true }] },
      { title: "Help", items: [{ label: "Space Defender Help", disabled: true }] },
    ],
  });

  reset();
  syncControls();
  loadRecords();
  showPanel();

  return {
    title: "Space Defender",
    width: 620,
    height: BASE_HEIGHT,
    aspectRatio: view.baseWidth / view.baseHeight,
    content: wrapper,
    onSuspend: () => {
      pause();
      loop.suspend();
      stopMarch();
      audioRegistry.setAudioActive(appId, false);
    },
    onResume: () => {
      loop.resume();
    },
    freeOptionalCaches: () => {
      particles = [];
      scorePopups = [];
      resourceTracker.setAppTotal(appId, "entities", 0, "Entity buffers");
    },
  };
}
