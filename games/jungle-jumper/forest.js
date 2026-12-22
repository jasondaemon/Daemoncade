import { offset, drift, pursuit, piston } from "./crossings.js?v=12";
import * as T from "../vendor/three/three.module.min.js";
import { snakeX } from "./wilds.js?v=12";
import { floorAt } from "./trails.js?v=12";
const box = new T.BoxGeometry(),
  rock = new T.DodecahedronGeometry(1),
  ball = new T.IcosahedronGeometry(1, 1),
  pole = new T.CylinderGeometry(0.8, 1, 1, 8),
  cone = new T.ConeGeometry(1, 1, 7),
  gem = new T.OctahedronGeometry(1);
const paint = new T.MeshLambertMaterial({ flatShading: true }),
  glow = new T.MeshBasicMaterial();
const colors = new Map();
function color(c) {
  if (!colors.has(c)) colors.set(c, new T.Color(c));
  return colors.get(c);
}
const obj = new T.Object3D();
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
// Batch rigid scenery by shape and lighting. Characters have independent joints.
function batch(parent) {
  const bins = new Map();
  function add(shape, c, x, y, z, w, h = w, d = w, roll = 0, yaw = 0, lit = true) {
    const key = shape.id + ":" + lit + ":" + Math.floor(x / 22);
    if (!bins.has(key)) bins.set(key, { shape, lit, parts: [] });
    obj.position.set(x, y, z);
    obj.rotation.set(0, yaw, roll);
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    bins.get(key).parts.push([obj.matrix.clone(), color(c)]);
  }
  add.done = () => {
    for (const { shape, parts, lit } of bins.values()) {
      const mesh = new T.InstancedMesh(shape, lit ? paint : glow, parts.length);
      parts.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, c);
      });
      parent.add(mesh);
    }
  };
  return add;
}
function hero(scene, coat = 0xffad35) {
  const avatar = group(scene),
    root = group(avatar),
    body = group(root, 0, 0.6),
    a = batch(body);
  // Canvas jacket, harness, field pack and a wide brimmed expedition hat.
  a(pole, coat, 0, 0.22, 0, 0.245, 0.49, 0.21);
  a(pole, 0x452c32, 0, 0.025, 0, 0.257, 0.1, 0.217);
  a(box, 0xffc647, 0.23, 0.02, 0, 0.06, 0.08, 0.15);
  a(box, 0x773e29, -0.24, 0.26, 0, 0.27, 0.42, 0.43);
  a(box, 0xae6231, -0.28, 0.39, 0, 0.29, 0.14, 0.47);
  a(box, 0xffdf9a, -0.27, 0.526, 0, 0.135, 0.125, 0.6);
  a(ball, 0xc97943, 0.03, 0.71, 0, 0.31, 0.32, 0.3);
  a(ball, 0x3e2630, -0.09, 0.78, 0, 0.31, 0.31, 0.319);
  a(ball, 0xf8a86c, 0.16, 0.68, 0, 0.246, 0.24, 0.29);
  a(ball, 0xed955e, 0.391, 0.67, 0, 0.073, 0.064, 0.083);
  for (const sign of [-1, 1]) {
    a(ball, 0x271c29, 0.264, 0.737, 0.235 * sign, 0.046, 0.066, 0.043);
    a(ball, 0xffcb8c, 0.014, 0.665, 0.283 * sign, 0.075, 0.088, 0.05);
  }
  a(pole, 0xffce6c, 0.05, 0.954, 0, 0.49, 0.075, 0.444, -0.05);
  a(pole, 0xe99c34, 0.014, 1.068, 0, 0.349, 0.219, 0.343);
  a(pole, 0x723826, 0.02, 1.01, 0, 0.366, 0.083, 0.356);
  a(rock, 0xff492a, 0, 0.471, 0, 0.318, 0.119, 0.292);
  a(box, 0xff4422, -0.398, 0.442, 0, 0.49, 0.118, 0.1, 0.22);
  a.done();
  const crest = group(body),
    badge = batch(crest);
  for (let i = -1; i <= 1; i++)
    badge(
      gem,
      0xffcf32,
      i * 0.135,
      1.28 - Math.abs(i) * 0.065,
      0.03,
      0.102,
      0.223,
      0.095,
      -i * 0.25,
      0,
      false,
    );
  badge(gem, 0x51fff1, 0, 1.17, 0.31, 0.101, 0.114, 0.066, 0, 0, false);
  badge.done();
  const limbs = [];
  for (const side of [-1, 1])
    for (const arm of [false, true]) {
      const limb = group(root, 0, arm ? 0.987 : 0.62, side * (arm ? 0.246 : 0.114)),
        l = batch(limb);
      l(pole, arm ? coat : 0x194653, 0, -0.16, 0, 0.106, 0.325, 0.11);
      l(ball, arm ? 0xf19a55 : 0x473039, 0.02, -0.37, 0, 0.103, 0.185, 0.106);
      if (!arm) l(box, 0x3a2930, 0.085, -0.528, 0, 0.32, 0.154, 0.205);
      else l(ball, 0x522833, 0.032, -0.512, 0, 0.106, 0.106, 0.115);
      l.done();
      limbs.push({ limb, arm, side });
    }
  return (s, t) => {
    crest.visible = !!s.crowned;
    root.scale.y = s.slide ? 1 : 1 - (s.landing || 0) * 1.13;
    root.rotation.z = s.swim ? -0.77 * s.face : 0;
    avatar.position.set(s.x, s.y, 0);
    root.rotation.y = s.climbing ? Math.PI / 2 : s.face === 1 ? -0.25 : Math.PI + 0.25;
    const speed = Math.abs(s.vx) / 5.8,
      phase = Math.sin(t * 16) * speed;
    body.position.y = 0.6 + (s.standing ? 0.045 * Math.abs(phase) : 0) + 0.013 * Math.sin(4 * t);
    body.rotation.z = -0.13 * speed;
    const slide = s.slide
      ? Math.min(
          1,
          ((s.trail.slideDuration ?? 1.42) - s.slide + 0.016) * 8 +
            Math.max(0, 2.9 - Math.abs(s.slideEnd - s.x)),
        )
      : 0;
    if (slide) {
      // Recline around the hips. Keep the boots forward and brace one hand behind.
      body.position.y += (0.39 - body.position.y) * slide;
      body.rotation.z += (1.31 - body.rotation.z) * slide;
    }
    for (const { limb, arm, side } of limbs) {
      limb.position.x = arm ? -0.35 * slide : 0;
      limb.position.y = arm ? 0.987 - 0.487 * slide : 0.62 - 0.24 * slide;
      limb.rotation.z = s.climbing
        ? (arm ? 2.55 : 0.32) + side * Math.sin(s.y * 7) * (arm ? -0.48 : 0.55)
        : s.swing || s.gliding || s.cling
          ? arm
            ? Math.PI - 0.1 * side
            : side * 0.4
          : s.standing
            ? phase * side * (arm ? -1 : 1) + 0.05
            : side * (arm ? -1.8 : 1.05) + 0.25;
      const skid = arm ? (side > 0 ? -0.67 : 1.2) : 1.08 + side * 0.12;
      limb.rotation.z += (skid - limb.rotation.z) * slide;
    }
    avatar.visible = !s.wait || s.wait > 0.36;
  };
}
export function forest(canvas, redraw) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const camera = new T.OrthographicCamera(-10, 10, 5, -5, 0.1, 110);
  let world,
    tier = 1,
    width;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(2050000 / (w * h))) * tier);
    renderer.setSize(w, h, false);
    width = Math.max(18, (10 * w) / h);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = (width * h) / w / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
  }
  resize();
  // Resizing the WebGL buffer clears it, including on idle title and pause screens.
  new ResizeObserver(() => {
    resize();
    redraw();
  }).observe(canvas);
  let slow = 0;
  return (s, dt, title, reduce) => {
    if (!title && dt > 0.031 && ++slow > 55 && tier > 0.65) {
      tier -= 0.18;
      slow = 0;
      resize();
    }
    if (dt < 0.023) slow = Math.max(0, slow - 1);
    if (world?.trail !== s.trail) {
      world?.release();
      world = makeWorld(renderer, camera, s.trail, s.trail.world ?? s.level);
    }
    world.draw(s, dt, title, reduce, width);
  };
}

// Each depth band shares one dynamic buffer. Wrap individual drops beyond
// the camera, keeping their motion independent of jumps and camera pans.
function weather(scene, trail, random) {
  const fire = trail.world === 4;
  if (!fire && trail.stage % 4 !== 2) return;
  const layers = [0, 1, 2].map((depth) => {
    const count = fire ? 32 : [104, 67, 28][depth];
    const geometry = new T.BufferGeometry();
    const positions = new T.BufferAttribute(new Float32Array(count * 9 * (depth === 1 && !fire ? 2 : 1)), 3);
    positions.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute("position", positions);
    const material = new T.MeshBasicMaterial({
      color: fire ? [0xff7932, 0xffaf44, 0xffeb8c][depth] : [0x9ad8e9, 0xcaf1ff, 0xe7fcff][depth],
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    });
    material.forceSinglePass = true;
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.position.z = [-3.2, -0.85, 1.4][depth];
    scene.add(mesh);
    const drops = Array.from({ length: count }, () => ({
      x: random(),
      y: random(),
      phase: random() * 6.28,
      speed: (0.78 + random() * 0.5) * (fire ? 1.1 + depth * 0.52 : 7 + depth * 3.6),
      length: (0.6 + random() * 0.75) * (fire ? 0.09 : 0.24 + depth * 0.13),
      radius: (0.75 + random() * 0.5) * (fire ? 0.033 : 0.012 + depth * 0.005),
    }));
    return { mesh, positions, drops, depth };
  });
  const banks = trail.ground.filter(([, , , kind]) => !["crack", "croc", "ferry"].includes(kind));
  const wrap = (a, size) => a - size * Math.floor(a / size) - size / 2;
  return {
    release() {
      for (const { mesh } of layers) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
    draw(t, X, Y, width, height, reduce) {
      const gust = 0.15 + 0.105 * Math.sin(t * 0.83) + 0.059 * Math.sin(t * 1.61);
      const drift = 0.15 * t - (0.105 / 0.83) * Math.cos(t * 0.83) - (0.059 / 1.61) * Math.cos(t * 1.61);
      const shower = 0.84 + 0.17 * Math.sin(t * 0.47) + 0.1 * Math.sin(1.23 * t);
      const w = width + 2,
        h = height + 4;
      for (const { mesh, positions, drops, depth } of layers) {
        mesh.visible = !reduce;
        if (reduce) continue;
        mesh.position.set(X, Y, mesh.position.z);
        mesh.material.opacity = fire ? 0.68 : [0.23, 0.46, 0.28][depth] * shower;
        const parallax = 0.6 + depth * 0.24;
        let i = 0;
        for (const d of drops) {
          const sway = Math.sin(t * 1.7 + d.phase);
          const x = wrap(d.x * w - X * parallax + (fire ? sway * 0.48 : d.speed * drift), w);
          const y = wrap(d.y * h - Y + d.speed * t * (fire ? 1 : -1), h);
          // The middle band hits the highest fixed platform below the drop.
          if (depth === 1 && !fire) {
            let surface = -Infinity;
            for (const bank of banks) {
              if (X + x >= bank[0] && X + x <= bank[1]) surface = Math.max(surface, bank[2] - Y);
            }
            if (y < surface) {
              const age = (surface - y) / (d.speed * 0.14);
              if (age < 1) {
                const height = surface + 0.55 * age * (1 - age);
                for (let side = -1; side <= 1; side += 2) {
                  const px = x + side * 0.21 * age;
                  positions.setXYZ(i++, px - 0.024, height, 0);
                  positions.setXYZ(i++, px + 0.024, height, 0);
                  positions.setXYZ(i++, px - side * 0.065, height - 0.08, 0);
                }
              }
              continue;
            }
          }
          const dx = fire ? 0.026 * sway : -d.length * (gust + 0.035 * sway);
          positions.setXYZ(i++, x - d.radius, y, 0);
          positions.setXYZ(i++, x + d.radius, y, 0);
          positions.setXYZ(i++, x + dx, y + d.length, 0);
        }
        mesh.geometry.setDrawRange(0, i);
        positions.needsUpdate = true;
      }
    },
  };
}

function makeWorld(renderer, camera, trail, level) {
  const { ground, bridge, items, camps, snakes, vine: VINE, bloom: gap, finish, shrine } = trail;
  let [sky, haze, light, turf, cliff, foamColor, wave] = [
    [0xffefbb, 0x9de5cf, 0xffe7a6, 0x80bd24, 0x573240, 0xc7fff8, 0x06939b],
    [0xffdfac, 0xffb598, 0xffdbb5, 0x8bd866, 0x54315a, 0xffedef, 0x0a87a3],
    [0x0b1431, 0x204679, 0xbabaff, 0x56c9bd, 0x242347, 0xa78dc3, 0x453452],
    [0xfff4b6, 0xb5e2ff, 0xfff2cc, 0xe0ecad, 0x535675, 0xecfdff, 0x708db7],
    [0x401533, 0xa53b38, 0xffb65c, 0xe89640, 0x302033, 0xffdc43, 0xd3350a],
    [0xffbf70, 0xdb8a65, 0xffe5a8, 0xffc749, 0x215d5e, 0xffeea5, 0x533761],
  ][level];
  // Sky, distance haze, rim of the playable terrain and stone beneath it.
  if (trail.campaign)
    [sky, haze, turf, cliff] = [
      [0xffefbb, 0x9de5cf, 0x80bd24, 0x573240],
      [0xcdfbff, 0x68c6d7, 0x53cd91, 0x374655],
      [0x392453, 0x5e5385, 0xc0cf44, 0x4e2943],
      [0xfbb654, 0xd67759, 0x91ab38, 0x492439],
      [0x80e6dc, 0x6ed4cb, 0x86d85b, 0x235864],
      [0xffc895, 0xef8c75, 0xe3be56, 0x673947],
      [0x182d50, 0x226967, 0x8dca5e, 0x25384d],
      [0x565079, 0x7590ba, 0x68c9b5, 0x433758],
      [0x15152f, 0x514d99, 0xffc450, 0x322343],
      [0x140f23, 0x995e53, 0xd78e55, 0x392336],
      [0x132440, 0x255e9f, 0x68ddea, 0x243957],
      [0x311432, 0xb43c75, 0xfda89c, 0x542843],
      [0xc4efff, 0x9bd2ff, 0xbade78, 0x5a6488],
      [0xffcfcc, 0xd0a0e9, 0xfac58d, 0x664c7a],
      [0x133457, 0x477da9, 0x90d3cd, 0x2d3f62],
      [0x552c68, 0xf37f65, 0xffc351, 0x503c61],
      [0x3d1232, 0xb73826, 0xe89b38, 0x35222b],
      [0x240f2d, 0x784496, 0xb1cfc9, 0x40233a],
      [0x571e26, 0xe67d25, 0xffce73, 0x4d2732],
      [0x310d23, 0xd31736, 0xff8958, 0x270e22],
      [0xffd474, 0xf7985b, 0xffdb78, 0x285966],
    ][trail.stage];
  const scene = new T.Scene();
  scene.background = color(sky);
  if (trail.kingdom && !trail.campaign && trail.stage % 4 === 2) scene.background = color(0x334575);
  if (trail.kingdom && !trail.campaign && trail.stage % 4 === 1) scene.background = color(0xf39865);
  scene.fog = new T.FogExp2(haze, level === 0 ? 0.022 : 0.027);
  const sun = new T.DirectionalLight(light, trail.stage % 4 === 2 ? 1.25 : 2.22);
  sun.position.set(-6, 11, 5);
  scene.add(new T.HemisphereLight(0xfff9e3, 0x80a2bb, 1.91), sun);
  let X = 5,
    Y = 2,
    lastX = -40;
  let seed = 3261 + level * 971 + (trail.chapter || 0) * 31 + (trail.stage || 0) * 101;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const pick = (a) => a[Math.floor(rand() * a.length)];
  function tuft(a, x, y, z, r = 1, bright = false) {
    for (let i = -3; i <= 3; i++) {
      const angle = i * 0.393,
        h = r * (0.45 + 0.5 * rand());
      a(
        gem,
        pick(bright ? [0xa9df2e, 0x75bb23, 0xd9eb43] : [0x117a43, 0x1f9955, 0x52b542, 0x338738]),
        x + 0.52 * h * Math.sin(angle),
        y + 0.41 * h * Math.cos(angle),
        z + rand() * 0.4,
        h * 0.19,
        h * 0.71,
        0.106,
        -angle,
        rand(),
      );
    }
  }
  function tree(a, x, y, z, h, r) {
    const bend = rand() - 0.5;
    a(pole, 0x503039, x, y + h * 0.5, z, r, h, r, -bend * 0.23);
    for (let k = 0; k < 4; k++) {
      const Y = 2 + rand() * 4,
        sign = k % 2 ? 1 : -1;
      a(pole, 0x483035, x + sign * r, Y, z, 0.19, 2.6, 0.16, -sign * 0.85);
      tuft(a, x + sign * (r + 0.72), Y + 0.78, z, 1.16);
    }
    for (let i = 0; i < 7; i++) {
      const sign = i % 2 ? -1 : 1,
        k = y + h * (0.59 + 0.3 * rand());
      a(pole, 0x53333b, x + sign * r, k, z, r * 0.35, r * 4, r * 0.4, -sign * 0.95);
      a(
        rock,
        pick([0x155940, 0x176646, 0x1a7844, 0x398c42]),
        x + sign * (rand() * 3),
        k + 1,
        z,
        3.8,
        1.9,
        2.7,
      );
    }
    for (let i = 0; i < 4; i++)
      a(pole, 0x3d3333, x + (i - 1.5) * r * 0.67, y + 0.64, z + 0.2, r * 0.52, 3, r * 0.54, (1.5 - i) * 0.54);
    for (let i = 0; i < 5; i++) {
      const u = x + (rand() - 0.5) * 6,
        v = y + h * 0.67,
        L = rand() * 4 + 1;
      a(pole, 0x164936, u, v - L * 0.5, z, 0.044, L, 0.045);
      for (let j = 0; j < L; j += 0.4)
        a(gem, 0x48883c, u + 0.1 * Math.sin(9 * j), v - j, z, 0.13, 0.22, 0.13, 0.61 * Math.sin(9 * j));
    }
  }
  function face(a, x, y, z, k) {
    const stone = 0x53776a,
      accent = 0x66ffe2;
    for (let i = 0; i < 5; i++)
      a(box, i % 2 ? 0x3d625c : stone, x, y + (i + 0.5) * k, z, (i === 4 ? 3.8 : 3) * k, k, 1.9 * k);
    for (const i of [-1, 1]) {
      a(box, 0x213735, x + i * 0.79 * k, y + 3 * k, z + k, 0.89 * k, 0.65 * k, 0.21 * k);
      a(box, accent, x + i * 0.79 * k, y + 3 * k, z + 1.13 * k, 0.53 * k, 0.17 * k, 0.19 * k, 0, 0, false);
      a(box, 0x78957b, x + i * 0.82 * k, y + 3.6 * k, z + 1.12 * k, 1.5 * k, 0.48 * k, 0.5 * k, i * 0.18);
      a(pole, 0xd09338, x + i * 1.6 * k, y + 2 * k, z + 0.6 * k, 0.32 * k, 1.3 * k, 0.32 * k);
    }
    a(box, 0x93a28a, x, y + 2.5 * k, z + 1.25 * k, 0.51 * k, 1.31 * k, 0.72 * k);
    a(box, 0x203637, x, y + 1.23 * k, z + k, 1.96 * k, 0.57 * k, 0.26 * k);
    a(gem, 0xffb526, x, y + 4.48 * k, z + k, 0.49 * k, 0.52 * k, 0.28 * k);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        a(gem, 0xb88435, x + side * (0.55 + j * 0.34) * k, y + 4.48 * k, z + k, 0.13 * k, 0.22 * k, 0.11 * k);
      for (let j = 0; j < 3; j++)
        a(
          box,
          0x709071,
          x + side * (0.65 + j * 0.34) * k,
          y + 1.28 * k,
          z + 1.16 * k,
          0.22 * k,
          0.29 * k,
          0.16 * k,
        );
      tuft(a, x + side * 1.44 * k, y + 0.15 * k, z + 1.4 * k, 1.36 * k);
    }
    tuft(a, x, y + 4.97 * k, z, 1.6 * k, true);
  }
  const land = batch(scene),
    farLayer = group(scene),
    far = batch(farLayer),
    back = batch(scene);
  const falls =
    trail.campaign && level < 2
      ? Array.from(
          { length: [2, 7, 0, 1, 4, 1, 0, 3][trail.stage] },
          (_, i) => 8 + trail.chapter * 2 + i * 24,
        )
      : level === 0
        ? [10, 39, 76, 114, 155]
        : level === 1
          ? [9, 48, 78, 124, 157]
          : [];
  for (let x = -25; x < finish + 24; x += 4) {
    const h = 10 + rand() * 19;
    if (level === 5) {
      far(box, 0x286369, x, h / 4 - 6, -20, 3.3, h / 2, 4);
      far(cone, 0xffb425, x, h / 2 - 4.5, -20, 2.7, 3, 2.7);
      continue;
    }
    if (level === 3) {
      far(cone, 0x557cad, x, h * 0.5 - 9, -28, 8, h, 8);
      far(cone, 0xfaffff, x, h * 0.89 - 9, -28, 1.86, h * 0.23, 1.86);
      back(rock, 0xfff8f1, x, -3 + rand() * 2, -10, 5, 1.5, 2);
      if (rand() < 0.4) far(rock, 0xfff9ff, x, 3 + rand() * 4, -24, 4, 1.1, 2);
    } else if (level === 2 || level === 4) {
      const hot = level === 4;
      far(cone, hot ? 0x372440 : 0x103669, x, h * 0.5 - 12, -23, 7, h, 7);
      back(cone, hot ? 0x442536 : 0x223158, x, 9, -7, 2.4, rand() * 10 + 3, 2, Math.PI);
      for (let j = 0; j < 5; j++) {
        const size = 0.45 + rand() * 2;
        back(
          gem,
          hot ? pick([0xff6028, 0xffab24, 0xbc3724]) : pick([0x267bd1, 0x714bc6, 0x58ffe5]),
          x + rand() * 3,
          -1 + size * 0.55,
          -6,
          0.49,
          size,
          0.55,
          rand() - 0.5,
        );
      }
      if (hot && rand() < 0.32) back(box, 0xff5122, x, 2, -7.6, 0.38, 16, 0.24, 0, 0, false);
    } else {
      far(cone, 0x347e74, x, h * 0.5 - 10, -47, 10, h, 10);
      far(rock, 0x288f75, x, 1 + rand() * 6, -28, 8, 6, 4);
      far(rock, 0x126b55, x, -2 + rand() * 2, -18, 5, 3, 3);
    }
  }
  if (level < 2) {
    for (let x = -15; x < finish + 18; x += 5 + rand() * 5)
      tree(far, x, -7, -18 - rand() * 12, 16 + rand() * 9, 1.27);
    for (let x = -10; x < finish + 18; x += 11 + rand() * 10) tree(back, x, -8, -6, 19.8, 1.05);
    // Root the distant undergrowth in a continuous bank, below the playable edge.
    back(box, 0x164d41, finish / 2, -4.6, -4, finish + 32, 6, 1.5);
    for (const [a, b, y, kind] of ground) {
      if (y < 0 || kind === "crack") continue;
      for (let x = a + 1.1; x < b - 1; x += 1.2) tuft(back, x, -1.69, -3.8, 2.35);
    }
  }
  if (level === 1 || level === 4) {
    back(box, wave, finish / 2, -3.8, -1, finish + 36, 4, 4);
    for (let i = -8; i < finish + 8; i += 1.3)
      back(rock, level === 1 ? 0x70dfda : 0xff9933, i, -1.83, -0.5, 1.2, 0.14, 1.48);
  }
  // Each region has a recognizable skyline and its own landmarks.
  const wheels = [];
  if (!level && (!trail.kingdom || (!trail.stage && !trail.chapter))) face(back, 6, -3.2, -6, 1.74);
  if (level === 1 && (!trail.campaign || [4, 7].includes(trail.stage)))
    for (const x of [8, 76, 156]) {
      for (const sign of [-1, 1]) {
        back(pole, 0x70402c, x + sign * 1.19, 0.62, -4.8, 0.23, 5.85, 0.24, sign * 0.47);
        back(box, 0x552e27, x + sign * 3.7, 0.3, -6, 0.6, 6, 0.6);
      }
      back(box, 0x643828, x, 3, -6, 9, 0.52, 1);
      const hub = group(scene, x, 2.82, -5.3),
        mill = batch(hub);
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        mill(box, 0x99502d, 3 * Math.cos(a), 3 * Math.sin(a), 0, 0.33, 1.27, 0.42, a);
        mill(box, 0xd18c46, 3.13 * Math.cos(a), 3.13 * Math.sin(a), 0.18, 0.55, 0.19, 1.08, a);
        if (i % 2 === 0) mill(box, 0xa86739, 1.44 * Math.cos(a), 1.44 * Math.sin(a), 0, 3, 0.22, 0.31, a);
      }
      mill(ball, 0xffb53b, 0, 0, 0.04, 0.65, 0.65, 0.48);
      mill.done();
      wheels.push(hub);
    }
  if (level === 2 && (!trail.campaign || trail.stage < 10))
    for (const x of [6, 29, 60, 91, 120, 158, 183]) {
      // A suspended mine railway with lanterns.
      for (const sign of [-1, 1]) {
        back(box, 0x54334a, x + sign * 3.8, 1, -6, 0.54, 9, 0.54, sign * 0.13);
        back(box, 0x985b4a, x + sign * 2.65, 4.05, -5.75, 0.32, 2.84, 0.42, sign * 0.82);
      }
      back(box, 0x794046, x, 5, -6, 11, 0.44, 0.91);
      for (let i = -1; i <= 1; i++) {
        const y = 2.6 + 0.63 * Math.sin(i * 2 + x);
        back(pole, 0x211d3a, x + 2.5 * i, (5 + y) / 2, -5.5, 0.044, 5 - y, 0.045);
        back(ball, 0xffb13d, x + 2.5 * i, y, -5.5, 0.22, 0.39, 0.22, 0, 0, false);
        back(cone, 0x8f543a, x + 2.5 * i, y + 0.33, -5.5, 0.39, 0.36, 0.4);
      }
    }
  if (level === 3 && (!trail.campaign || [12, 15].includes(trail.stage)))
    for (const x of [7, 36, 63, 95, 121, 157, 185]) {
      const size = 0.9 + rand() * 0.5;
      back(rock, 0x63758b, x, -1.35, -9, 4.62, 2.58, 3.62);
      for (let i = 0; i < 3; i++) {
        const y = 1.23 + i * 1.55 * size,
          w = (3.48 - 0.55 * i) * size;
        back(box, 0x963e2c, x, y, -9, w, 1.56 * size, 2);
        for (const side of [-1, 1]) {
          back(box, 0xffcc70, x + side * w * 0.23, y, -7.95, 0.36, 0.85, 0.15);
          back(box, 0x26546c, x + side * w * 0.4, y + 0.82 * size, -9, w * 0.99, 0.31, 3.3, -side * 0.16);
        }
      }
      back(cone, 0x993125, x, 1.5 + 4.3 * size, -9, 0.39, 2, 0.39);
    }
  if (level === 4 && (!trail.campaign || [16, 19].includes(trail.stage)))
    for (const x of [7, 44, 87, 123, 157, 196, 223]) {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          back(box, 0x382134, x + side * 2.95, i - 1, -5, 1.51, 0.93, 1.52);
          back(box, 0xff7422, x + side * 2.95, i - 1.42, -4.2, 1.26, 0.08, 0.22, 0, 0, false);
        }
      }
      back(box, 0x291934, x, 6, -5, 8, 0.9, 2);
      for (let j = 0; j < 7; j++) back(box, 0x241525, x, 5.6 - j * 0.38, -5, 0.22, 0.42, 0.3);
      back(gem, 0xff6427, x, 2.48, -5, 1.1, 1.52, 0.98, 0, 0, false);
      back(gem, 0xffd63d, x, 2.48, -4.45, 0.6, 1, 0.69, 0, 0, false);
    }
  // Distant silhouettes echo the current trail's mechanics. Keep outlines
  // behind the playable plane and leave the near edge clear for hazards.
  if (trail.campaign)
    for (let x = 7 + trail.chapter * 2; x < finish; x += 25 + rand() * 15) {
      const h = 3 + rand() * 2.6,
        z = -5.9;
      switch (trail.stage) {
        case 2:
        case 5:
        case 14: {
          const market = trail.stage === 5,
            canopy = market ? 0xc73b51 : trail.stage === 2 ? 0x664570 : 0x556c88;
          const y = market ? 1 : h - 1.4;
          for (const side of [-1, 1]) back(box, 0x573243, x + side * 2, y / 2 - 0.75, z, 0.28, y + 5, 0.29);
          back(box, 0x744039, x, y, z, 5, 0.46, 1.6);
          if (trail.stage === 14) {
            for (let j = 0; j < 8; j++)
              back(box, 0xb36b3e, x, y + 0.23 * j, z, 5 - j * 0.34, 0.28, 1.6, j % 2 ? 0.09 : -0.09);
            for (const k of [-1, 0, 1]) back(ball, 0xffecb7, x + k, y + 1.9, z, 0.46, 0.74, 0.47);
          } else {
            for (let j = -3; j <= 3; j++) {
              back(box, j % 2 ? canopy : 0xffc26b, x + j * 0.78, y + 2.58, z, 0.78, 0.33, 2.4);
              back(cone, j % 2 ? canopy : 0xffc26b, x + j * 0.78, y + 2.12, z + 1, 0.46, 0.71, 0.4, Math.PI);
              back(ball, market ? 0xe26928 : 0xf9bb62, x + j * 0.48, y + 0.54, z, 0.3);
            }
          }
          break;
        }
        case 6:
          for (let j = 0; j < 10; j++) {
            const r = x + j * 0.45,
              y = rand() * 3.4;
            back(pole, 0x376854, r, y / 2 - 1, z, 0.055, y + 2, 0.055);
            back(rock, 0xab7747, r, y, z, 0.17, 0.55, 0.17);
          }
          break;
        case 10:
        case 11:
        case 18:
          for (let j = -2; j <= 2; j++) {
            const length = h + 2 - Math.abs(j) * 1.25;
            back(
              gem,
              trail.stage === 18 ? 0xff8022 : trail.stage === 11 ? 0xc755ae : 0x548ceb,
              x + j * 1.05,
              0,
              z,
              0.92,
              length,
              1,
              -j * 0.16,
            );
            back(gem, foamColor, x + j * 1.05, 0, z + 0.3, 0.45, length * 0.68, 0.8, -j * 0.16);
          }
          break;
        case 13:
          for (const sign of [-1, 1]) {
            back(box, 0x654453, x + sign * 0.63, h - 1.6, z, 0.065, 2.6, 0.08, sign * 0.29);
            back(ball, sign === 1 ? 0xe55746 : 0xf2a03d, x + sign * 0.65, h + 1, z, 1.55, 2.35, 1.36);
          }
          back(box, 0x804030, x, h - 3, z, 1.66, 0.92, 1);
          break;
        case 7:
        case 17:
        case 20: {
          const hub = group(scene, x, h - 1, z),
            gear = batch(hub);
          for (let j = 0; j < 16; j++) {
            const a = (j * Math.PI) / 8;
            gear(
              box,
              trail.stage === 17 ? 0xa77d85 : 0xe8a548,
              2.6 * Math.cos(a),
              2.6 * Math.sin(a),
              0,
              j % 2 ? 0.5 : 1.04,
              1.05,
              0.45,
              a,
            );
            if (j % 4 === 0) gear(box, 0x9b6235, 0, 0, 0, 5, 0.29, 0.32, a / 2);
          }
          gear(ball, 0xffb848, 0, 0, 0, 0.87);
          gear.done();
          wheels.push(hub);
          if (trail.stage !== 20) back(box, 0x694336, x, h / 2 - 2, z - 0.6, 1.01, h + 3, 1.1);
          break;
        }
      }
    }
  for (const x of falls) {
    for (let i = 0; i < 9; i++)
      back(box, i % 2 ? 0x6ddfcf : 0x9feee7, x + i * 0.4, 1, -9, 0.43, 16 + rand(), 0.22);
    back(rock, 0x1c7853, x + 1, 9, -9, 4, 1.1, 2.8);
  }
  if (!level && !trail.kingdom) {
    // Recessed cavern with luminous mineral seams.
    land(box, 0x0d2537, 63, -5, -2.6, 31, 9, 0.6);
    for (let i = 0; i < 70; i++) {
      const x = 48 + rand() * 30;
      land(cone, 0x284457, x, -1.65, -1.9, 0.5, rand() * 3, 0.45, Math.PI);
      land(gem, 0x47e8dd, x, -5 + rand() * 3, -2.1, 0.1, 0.39, 0.12, rand(), 0, false);
    }
  }
  const cracks = [],
    gusts = [];
  for (const [a, b, y, kind] of ground) {
    if (kind === "croc" || kind === "ferry") continue;
    if (kind === "shelf" || kind === "windShelf") {
      for (const x of [a + 0.3, b - 0.3]) land(pole, 0x5f3830, x, y / 2, -1, y * 0.036, y, 0.15);
      for (let x = a; x < b; x++) land(box, 0xb26935, x + 0.5, y - 0.109, -0.26, 0.96, 0.21, 1.42);
      land(box, 0xffc646, (a + b) / 2, y - 0.046, 0.46, b - a, 0.094, 0.08);
      continue;
    }
    if (kind === "crack") {
      const platform = group(scene, (a + b) / 2, y),
        pieces = batch(platform);
      for (let i = 0; i < b - a; i++) {
        const x = i - (b - a - 1) / 2;
        pieces(box, 0xc86324, x, -0.35, 0, 0.97, 0.66, 2.22);
        pieces(box, 0xffbf29, x, -0.094, 0, 0.94, 0.188, 2.29);
        pieces(box, 0x4d2935, x, -0.4, 1.12, 0.072, 0.53, 0.05, i % 2 ? 0.63 : -0.71);
      }
      pieces.done();
      cracks.push({ platform, a, y });
      continue;
    }
    if (kind === "spring") {
      for (let i = 0; i < 10; i++) {
        const angle = (i * Math.PI) / 5;
        land(
          gem,
          0x28caff,
          b - 1.2 + 0.68 * Math.cos(angle),
          0.15 + y,
          0.68 * Math.sin(angle),
          0.63,
          0.189,
          0.29,
          0.08,
          -angle,
        );
      }
      land(ball, 0xffdf27, b - 1.2, y + 0.27, 0, 0.55, 0.18, 0.54);
    }
    if (kind === "wind") {
      for (let i = 0; i < 3; i++) {
        const vane = group(scene, b + 1 + i * 1.7, y, -0.5),
          arrows = batch(vane);
        for (const sign of [-1, 1])
          arrows(box, 0xb6ffff, sign * 0.21, 0, 0, 0.57, 0.11, 0.15, -sign * 0.68, 0, false);
        arrows.done();
        gusts.push({ vane, i, y });
      }
    }
    const cave = y < 0,
      thin = kind === "shelf" || kind === "croc" || (!trail.kingdom && !level && a >= 53 && b <= 75 && !cave);
    const depth = thin ? 1.08 : cave ? 4 : 8;
    land(box, cave ? 0x233b53 : cliff, (a + b) / 2, y - depth / 2 - 0.15, 0, b - a, depth, 2.17);
    land(box, cave ? 0x35b9b1 : turf, (a + b) / 2, y - 0.11, 0, b - a, 0.22, 2.38);
    const n = Math.ceil((b - a) * 1.3);
    for (let i = 0; i < n; i++) {
      const x = a + ((i + 0.5) * (b - a)) / n;
      for (let j = 0; j < Math.min(depth - 1, 4); j++)
        land(
          rock,
          cave ? 0x305365 : level > 1 ? cliff : pick([0x794239, 0x683638, 0x4d2e37, 0x9d573c]),
          x,
          y - 0.76 - j,
          1,
          0.62,
          thin ? 0.46 : 0.74,
          0.32,
          rand(),
        );
      land(
        rock,
        cave ? 0x1d847f : level > 1 ? turf : pick([0x518d29, 0x398231, 0x658d27]),
        x,
        y - 0.29,
        1,
        0.59,
        0.18 + rand() * 0.22,
        0.39,
      );
      if (!cave && level < 2 && (!kind || x < b - 2.5)) {
        tuft(land, x, y, -0.88, 0.65, i % 3 === 0);
        if (rand() < 0.29) {
          land(pole, 0x265d2c, x + 0.058, y + 0.14, -0.9, 0.034, 0.36, 0.04);
          land(gem, 0xff5730, x, y + 0.43, -0.9, 0.134, 0.31, 0.17, 0.25);
        }
      }
    }
  }
  for (const x of camps) {
    land(pole, 0x63342a, x - 0.63, 1.12 + floorAt(trail, x), -0.66, 0.06, 2.4, 0.06);
    land(box, 0xff5521, x - 0.21, 2 + floorAt(trail, x), -0.66, 0.86, 0.55, 0.065, -0.08);
  }
  // The final stretch passes through a broken aqueduct.
  for (let i = 0; i < 10; i++) {
    const x = shrine - 2 + i * 4.7,
      h = 5 + (i % 3);
    for (let j = 0; j < h; j++) {
      back(box, j % 2 ? 0x70594a : 0x926748, x, j - 1, -3.9, 1.5, 0.96, 1.5);
      back(box, 0xd6a34d, x, j - 0.58, -3.9, 1.6, 0.08, 1.6);
    }
    back(box, 0x456a46, x, h - 1.22, -3.9, 2.1, 0.43, 2.1);
    tuft(back, x, h - 1, -3.9, 1.43);
    if (i % 2) back(box, 0x9e6746, x - 2.28, h - 1.82, -4, 4.73, 0.82, 1);
  }
  for (const x of shrine > finish ? [finish] : [shrine, finish]) {
    for (const sign of [-1, 1]) land(box, 0x36554a, x + sign * 1.65, 2, -0.9, 0.78, 4, 0.81);
    land(box, 0x94a079, x, 4, -0.9, 4.58, 0.75, 1.3);
    land(gem, 0xffbc25, x, 4, -0.2, 0.5, 0.59, 0.26);
  }
  land(pole, 0x32743b, gap - 2, 0.65, -0.75, 0.091, 1.37, 0.092);
  for (const side of [-1, 1])
    land(gem, 0x58b341, gap - 2 + side * 0.23, 0.45, -0.75, 0.16, 0.44, 0.15, -side * 0.9);
  land.done();

  back.done();
  far.done();
  const streams = batch(scene),
    cascade = group(scene),
    drops = batch(cascade);
  for (const x of falls) {
    for (let i = 0; i < 26; i++)
      drops(
        box,
        0xc6fff1,
        x + rand() * 3.2,
        rand() * 15 - 6,
        -8.77,
        0.04 + rand() * 0.055,
        0.25 + rand(),
        0.08,
        0,
        0,
        false,
      );
    for (let i = 0; i < 12; i++)
      streams(rock, 0xaff6e0, x + rand() * 3.2, -2.6 + rand() * 0.25, -8, 0.52, 0.4, 0.53);
  }
  streams.done();
  drops.done();
  // Macaws lift off from the ferns as the player approaches.
  const birds = (
    level < 2
      ? ground.filter(([a, b, y, k]) => y >= 0 && !k && b - a >= 5).map(([a, b]) => (a < 0 ? 7 : a + 2))
      : []
  ).map((x, i) => {
    const bird = group(scene, x, 0.65, -1.15),
      a = batch(bird);
    a(ball, 0xf04227, 0, 0, 0, 0.235, 0.32, 0.19, 0.31);
    a(ball, 0xff582b, 0.08, 0.23, 0, 0.211, 0.21, 0.216);
    a(ball, 0xfff2ad, 0.157, 0.23, 0.155, 0.111, 0.111, 0.071);
    a(ball, 0x1f1c27, 0.18, 0.239, 0.209, 0.047);
    a(gem, 0x262037, 0.307, 0.18, 0, 0.145, 0.132, 0.135, -0.35);
    a(gem, 0x047995, -0.276, -0.32, 0, 0.082, 0.358, 0.122, -0.58);
    a.done();
    const wing = group(bird, 0, 0.094, 0.19),
      w = batch(wing);
    w(gem, 0x006db6, -0.236, -0.214, 0, 0.167, 0.46, 0.069, -0.74);
    w(ball, 0xffcb12, -0.122, -0.099, 0.034, 0.104, 0.248, 0.058, -0.74);
    w.done();
    return { bird, wing, x, y: floorAt(trail, x) };
  });
  const renderShot = projectiles(scene, trail);
  const custom = trail.kingdom ? temple(scene, trail, face) : null;
  const animate = hero(scene, trail.coat),
    loot = items.map(({ x, y, relic, cache, power }) => {
      const m = group(scene, x, y, 0.1),
        a = batch(m);
      if (power === "feather") {
        for (let i = -3; i <= 3; i++)
          a(
            gem,
            i % 2 ? 0xb65bff : 0xfad9ff,
            i * 0.083,
            i * 0.146,
            0,
            0.26,
            0.11,
            0.16,
            0.1 + i * 0.12,
            0,
            false,
          );
        a(pole, 0xffeda5, 0, 0, 0, 0.033, 1.4, 0.033, -0.52);
      } else if (power === "guard") {
        a(gem, 0x22e8ea, 0, 0, 0, 0.5, 0.64, 0.36);
        for (const z of [-0.25, 0.25]) a(box, 0xfff1cb, 0, 0.05, z, 0.43, 0.13, 0.09);
      } else if (cache) {
        a(box, 0x5f2b30, 0, -0.32, 0, 0.97, 0.65, 0.69);
        a(box, 0xfbbb22, 0, -0.1, 0, 1.04, 0.12, 0.77);
        for (const d of [-1, 1]) a(box, 0xfbbb22, 0.33 * d, -0.32, 0.35, 0.11, 0.64, 0.08);
      } else if (relic) {
        a(gem, 0xffac07, 0, 0, 0, 0.52, 0.68, 0.35);
        a(gem, 0x17ffdf, 0, 0, 0.29, 0.25, 0.36, 0.19, 0, 0, false);
        a(gem, 0x17ffdf, 0, 0, -0.29, 0.25, 0.36, 0.19, 0, 0, false);
      } else {
        a(ball, 0xff9000, 0, 0, 0, 0.175, 0.21, 0.152);
        a(ball, 0xffed64, -0.04, 0.06, 0.09, 0.116, 0.131, 0.089, 0, 0, false);
      }
      a.done();
      return m;
    });
  const enemies = snakes.map((x) => {
    const m = group(scene, x, floorAt(trail, x), 0.1),
      a = batch(m);
    a(rock, 0x912151, 0, 0.153, 0, 0.47, 0.19, 0.29);
    const neck = group(m),
      n = batch(neck);
    m.neck = neck;
    n(pole, 0xff7232, -0.19, 0.37, 0, 0.124, 0.47, 0.13, 0.43);
    n(ball, 0xcc1746, -0.35, 0.62, 0, 0.279, 0.21, 0.22);
    n(ball, 0xfffbab, -0.4, 0.68, 0.19, 0.088, 0.091, 0.058, 0, 0, false);
    n.done();
    a(box, 0xfc4d40, -0.68, 0.578, 0, 0.244, 0.027, 0.05);
    a.done();
    return m;
  });
  const rope = group(scene, VINE, 6.3, 0),
    r = batch(rope);
  r(pole, 0x815122, 0, -2.85, 0, 0.074, 5.7, 0.074);
  for (let i = 0; i < 12; i++)
    r(gem, 0xa8d822, 0.095 * (i % 2 ? 1 : -1), -i * 0.39, 0, 0.124, 0.28, 0.12, i % 2 ? -0.93 : 0.93);
  r(ball, 0xffbd20, 0, -5.7, 0, 0.157);
  r.done();
  const limb = batch(scene);
  limb(pole, 0x512e25, VINE, 6.47, -0.25, 0.42, 12, 0.44, 1.57);
  for (const side of [-1, 1]) {
    limb(pole, 0x493538, VINE + side * 5.61, 3.26, -0.95, 0.42, 6.57, 0.42, -side * 0.11);
    tuft(limb, VINE + side * 4.91, 6.56, -0.35, 1.48);
  }
  limb.done();
  rope.visible = !trail.kingdom;
  const bloom = group(scene, gap, 0, 0),
    b = batch(bloom);
  for (const [l, h] of bridge) {
    b(box, 0x79cf32, (l + h) / 2, -0.12, 0, h - l, 0.24, 2.3);
    b(rock, 0x168c5d, (l + h) / 2, -0.45, 0, (h - l) * 0.67, 0.47, 1.13);
    for (let i = 0; i < 7; i++) b(gem, 0x88f84f, l + i * 0.33, -0.42, 1, 0.33, 0.48, 0.184, 0.76);
  }
  b.done();
  bloom.children.forEach((c) => (c.position.x = -gap));
  const flower = group(scene, gap - 2, 1.31, -0.75),
    f = batch(flower);
  for (let i = 0; i < 8; i++)
    f(gem, 0xff5991, 0.51 * Math.cos(i * 0.785), 0.51 * Math.sin(i * 0.785), 0, 0.49, 0.24, 0.249, i * 0.785);
  f(ball, 0xffdd34, 0, 0, 0.21, 0.41);
  f.done();
  const flood = group(scene),
    water = batch(flood);
  water(box, wave, -7, -1, 0, 14, 18, 3.4);
  for (let i = 0; i < 65; i++)
    water(rock, i % 3 ? foamColor : wave, -rand(), rand() * 10 - 3, rand() * 2, 0.4 + rand() * 0.67);
  water.done();
  const spray = group(scene),
    mist = batch(spray);
  for (let i = 0; i < 14; i++)
    mist(gem, i % 2 ? 0xffe47b : 0x85fff1, Math.cos(i * 2.4), Math.sin(i * 2.4), 0, 0.046, 0.117, 0.063, i);
  mist.done();
  let burst = -3;
  const plume = group(scene);
  const foam = Array.from({ length: 18 }, (_, i) => {
    const m = new T.Mesh(rock, glow);
    plume.add(m);
    m.scale.setScalar(0.055 + 0.016 * (i % 5));
    return m;
  });
  const canopy = group(scene),
    leaf = batch(canopy);
  for (let i = -3; i <= 3; i++)
    leaf(gem, i % 2 ? 0xa4ec20 : 0x55bd30, i * 0.26, -i * i * 0.035, 0, 0.47, 0.185, 0.57, -i * 0.19);
  leaf.done();
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 16),
    new T.MeshBasicMaterial({ color: 0x162226, transparent: true, opacity: 0.48 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.54, 0.31, 1);
  scene.add(shadow);
  const motes = new T.BufferGeometry(),
    dots = new Float32Array(360 * 3);
  for (let i = 0; i < dots.length; i += 3) {
    dots[i] = rand() * 190 - 12;
    dots[i + 1] = rand() * 9 - 1;
    dots[i + 2] = rand() * 5 - 3;
  }
  motes.setAttribute("position", new T.BufferAttribute(dots, 3));
  const sparks = new T.Points(
    motes,
    new T.PointsMaterial({ color: 0xfffe8f, size: 0.058, transparent: true, opacity: 0.93 }),
  );
  scene.add(sparks);
  const skyEffects = weather(scene, trail, rand);
  return {
    trail,
    release() {
      skyEffects?.release();
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
      });
      for (const m of [shadow, sparks]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
    draw(s, dt, title, reduce, width) {
      const t = reduce ? 0 : s.t;
      const turnBack =
        s.climbing?.left ||
        (s.y >= 3.5 && s.y < 6 && trail.props?.some((p) => p.left && Math.abs(p.x - s.x) < 7));
      const tx = title ? -0.8 : s.x + width * (turnBack ? -0.07 : s.escape ? 0.038 : 0.124),
        ty = title ? 2.32 : 2.02 + Math.max(-4.85, Math.min(level || trail.kingdom ? 5.6 : 1.23, s.y * 0.76));
      const snap = Math.abs(s.x - lastX) > 5 || title || dt === 0;
      lastX = s.x;
      X += (tx - X) * (snap ? 1 : 1 - Math.exp(-dt * 8));
      Y += (ty - Y) * (snap ? 1 : 1 - Math.exp(-dt * 7));
      camera.position.set(X, Y + 2.8, 15);
      camera.lookAt(X, Y, 0);
      for (const wheel of wheels) wheel.rotation.z = -t * 0.38;
      cascade.position.y = -((t * 5) % 2);
      farLayer.position.x = X * 0.29;

      birds.forEach(({ bird, wing, x, y }) => {
        const flight = reduce ? 0 : Math.min(1, Math.max(0, (s.x - x + 3.25) / 6));
        bird.position.set(
          x + flight * 5,
          0.61 + y + flight * flight * 7 + 0.042 * Math.sin(t * 4 + x),
          -1.15,
        );
        wing.rotation.z = flight ? -0.93 + 0.88 * Math.sin(t * 22) : 0;
      });
      for (const { platform, a, y } of cracks) {
        const age = s.t - (s.cracks.get(a) ?? s.t);
        platform.visible = age < (trail.crumble ?? 1.12) + 0.43;
        platform.position.y = y - 36 * Math.max(0, age - (trail.crumble ?? 1.12)) ** 2;
        platform.rotation.z = age && !reduce ? 0.042 * Math.sin(age * 35) : 0;
      }
      for (const { vane, i, y } of gusts) vane.position.y = y + 0.5 + ((t * 1.7 + i * 0.41) % 1.7);
      canopy.visible = !!s.gliding && !s.wait;
      canopy.position.set(s.x, s.y + 1.93, 0);
      animate(s, t);
      shadow.visible = s.standing && !s.wait;
      shadow.position.set(s.x, s.y + 0.023, 0);
      loot.forEach((m, i) => {
        if (m.visible && s.found.has(i) && !snap) {
          burst = t;
          spray.position.copy(m.position);
        }
        m.visible = !s.found.has(i);
        m.position.y = items[i].y + 0.094 * Math.sin(t * 3 + i);
        m.rotation.y = items[i].cache || items[i].power ? 0 : t * 2;
      });
      spray.visible = !reduce && t >= burst && t - burst < 0.32;
      spray.scale.setScalar(0.1 + (t - burst) * 3);
      spray.rotation.z = t * 4;
      enemies.forEach((m, i) => {
        m.visible = !s.out?.has(snakes[i]);
        m.neck.rotation.z = 0.34 * Math.sin(t * 6 + i);
        m.position.x = snakeX(snakes[i], s.t);
        m.scale.y = 1 + 0.12 * Math.sin(t * 5);
      });
      const arc = s.swing ? s.swingTime : s.lock > 0 ? s.releaseTime : -Math.PI / 3.44;
      rope.rotation.z =
        -1.08 + (1.08 + 1.08 * Math.sin(arc * 1.72)) * (s.swing ? 1 : Math.min(1, (s.lock || 0) * 1.54));
      flower.rotation.z = t * 0.4;
      renderShot(s);
      custom?.(s, t, X, rope.rotation.z, reduce);
      flower.visible = !trail.kingdom;
      bloom.visible = !trail.kingdom && s.awake;
      bloom.scale.x = reduce || !s.bloomAt ? 1 : Math.min(1, 0.12 + 3.7 * (t - s.bloomAt));
      flower.scale.setScalar(s.awake ? 0.68 : 1 + 0.08 * Math.sin(t * 5));
      plume.visible = s.escape && !reduce;
      if (plume.visible)
        foam.forEach((m, i) => {
          const age = (i * 0.23 + t * 1.4) % 1;
          m.position.set(s.wall + age * 1.77, 1 + (i % 3) - 4 * age * age, 1.2);
        });
      flood.visible = s.escape && (!custom || level === 1);
      flood.position.set(s.wall + 0.29 * Math.sin(t * 6), Math.sin(t * 5) * 0.5, 0);
      sparks.position.set(Math.sin(t * 0.77), 0.64 * Math.sin(t), 0);
      skyEffects?.draw(t, X, Y, width, camera.top * 2, reduce);
      renderer.render(scene, camera);
    },
  };
}
function projectiles(scene, trail) {
  const gold = 0xffbf32,
    white = 0xfff1cb;
  const shot = group(scene),
    seed = batch(shot);
  seed(ball, gold, 0, 0, 0, 0.19);
  seed(gem, white, -0.19, 0, 0, 0.34, 0.074, 0.071);
  seed.done();
  const impact = group(scene),
    flare = batch(impact);
  for (let i = 0; i < 10; i++)
    flare(
      gem,
      i % 2 ? white : gold,
      Math.cos(i * 0.628),
      Math.sin(i * 0.628),
      0,
      0.17,
      0.062,
      0.09,
      i * 0.628,
    );
  flare.done();
  return (s) => {
    shot.visible = !!s.shot;
    if (s.shot) {
      const { x, y, p, dir, t: start, duration } = s.shot;
      const u = (s.t - start) / duration;
      let endX = x + dir * 10,
        endY = y - 0.45;
      if (p) {
        const [dx, dy] = offset(p, s);
        endX = p.kind === "viper" ? snakeX(p.x, s.t) : p.x + dx;
        endY = dy || floorAt(trail, p.x) + 0.55;
      }
      shot.scale.x = dir;
      shot.position.set(x + (endX - x) * u, y + (endY - y) * u + u * (1 - u) * 2, 0.62);
    }
    impact.visible = !!s.hit && s.t - s.hit.t < 0.32;
    if (impact.visible) {
      impact.position.set(s.hit.x, s.hit.y, 0.62);
      impact.scale.setScalar(0.24 + 3 * (s.t - s.hit.t));
    }
  };
}

function temple(scene, trail, face) {
  const fixed = batch(scene),
    moving = [];
  const { world, props, stage, chapter, finish } = trail;
  const gold = 0xffbf32,
    jade = 0x23e9bc,
    bark = 0x653541,
    white = 0xfff1cb;
  const pack = [];
  function animal(parent, a, kind) {
    const pig = kind === "boar",
      bird = kind === "bird",
      monkey = kind === "monkey",
      beetle = kind === "beetle";
    const color = pig ? 0x873f2c : bird ? 0xc92651 : beetle ? 0x224259 : 0x9f5231;
    const limbGroups = [];
    a(ball, color, 0, 0, 0, 0.56, 0.36, 0.4);
    if (beetle) {
      a(rock, 0x158a9c, 0.09, 0.1, 0, 0.55, 0.36, 0.43);
      for (const n of [-1, 0, 1]) a(box, 0xffca35, n * 0.22, 0.13, 0.395, 0.065, 0.27, 0.06, -0.25);
      a(cone, white, -0.66, 0.26, 0, 0.12, 0.57, 0.13, 0.59);
    }
    const head = group(parent, -0.35, 0.13),
      h = batch(head);
    h(ball, color, 0, 0, 0, 0.36, 0.32, 0.35);
    if (!beetle) h(ball, monkey ? 0xffbe87 : bird ? gold : 0xe59067, -0.26, -0.06, 0, 0.24, 0.14, 0.285);
    for (const d of [-1, 1]) {
      h(ball, white, -0.16, 0.09, d * 0.265, 0.106);
      h(ball, 0x141125, -0.21, 0.09, d * 0.33, 0.065);
      if (!bird && !beetle) h(ball, color, 0.16, 0.28, d * 0.23, 0.14, 0.19, 0.14);
      if (pig) h(cone, white, -0.31, 0, d * 0.26, 0.085, 0.39, 0.09, 0.28);
      if (bird) {
        const wing = group(parent, 0, 0.13, d * 0.23),
          w = batch(wing);
        w(gem, 0x1b476f, 0.18, 0, d * 0.48, 0.52, 0.13, 0.64);
        for (let j = 0; j < 3; j++) w(gem, j === 1 ? gold : 0x149fc6, j * 0.2, 0, d * 0.85, 0.13, 0.08, 0.52);
        w.done();
        limbGroups.push({ pivot: wing, d });
      } else
        for (const fore of [-1, 1]) {
          const leg = group(parent, fore * 0.29, -0.14, d * 0.222),
            l = batch(leg);
          l(pole, color, 0, -0.135, 0, 0.084, 0.265, 0.096);
          l(ball, bark, -0.036, -0.29, 0, 0.126, 0.078, 0.096);
          l.done();
          limbGroups.push({ pivot: leg, d, fore });
        }
    }
    h.done();
    const tail = group(parent, 0.44, 0.02),
      curl = batch(tail);
    if (monkey)
      for (let i = 0; i < 9; i++)
        curl(ball, color, Math.sin(i * 0.44) * 0.34, 0.41 - Math.cos(i * 0.44) * 0.41, 0, 0.095);
    if (pig) curl(pole, bark, 0.11, 0.12, 0, 0.045, 0.32, 0.045, -0.82);
    curl.done();
    return (t, air = false) => {
      const phase = t * (bird ? 15 : beetle ? 23 : monkey ? 5 : 16);
      head.rotation.z = air ? 0.15 : 0.1 * Math.sin(phase * 2);
      tail.rotation.z = Math.sin(phase * 0.56) * 0.41;
      for (const { pivot, d, fore } of limbGroups) {
        if (bird) pivot.rotation.x = d * (Math.sin(phase) * 1.07 - 0.14);
        else pivot.rotation.z = air ? 0.94 * fore : Math.sin(phase + d * 1.52) * fore * 0.82;
      }
    };
  }
  function macaw(m) {
    const r = batch(m);
    r(ball, 0xff3f29, 0, 0, 0, 0.34, 0.37, 0.3);
    r(ball, 0xffc446, 0.24, 0.12, 0.08, 0.19, 0.13, 0.21);
    r(ball, 0x10232d, 0.12, 0.15, 0.27, 0.063);
    r(gem, 0x1972ed, -0.32, -0.24, 0, 0.38, 0.11, 0.14, 0.58);
    r.done();
    const wing = group(m, 0, 0, 0.23),
      w = batch(wing);
    w(gem, 0x21b7fa, -0.21, 0.1, 0, 0.38, 0.16, 0.093);
    w.done();
    return (t) => (wing.rotation.z = 0.95 * Math.sin(t * 17));
  }
  for (const [start, end, height, kind] of trail.ground) {
    if (kind === "rail")
      for (const z of [-0.77, 0.77]) {
        fixed(box, 0x595364, (start + end) / 2, 0.04, z, end - start, 0.12, 0.13);
        for (let n = start; n < end; n += 1.2) fixed(box, bark, n, 0, z, 0.34, 0.16, 0.58);
      }
    if (kind === "ferry") {
      const x = (start + end) / 2,
        m = group(scene, 0, height),
        deck = batch(m);
      fixed(box, bark, x, height - 0.67, -0.65, 12, 0.1, 0.1);
      for (const side of [-1, 1]) {
        fixed(box, 0xffc53e, x + side * 5.6, height - 0.52, -0.65, 0.25, 0.58, 0.23);
        deck(box, 0x136761, x + side * 1.3, -0.51, 0, 0.47, 0.6, 1.1);
        deck(box, 0x49ffda, x + side * 1.3, -0.48, 0.58, 0.23, 0.23, 0.09, 0.78, 0, false);
      }
      for (let j = 0; j < 8; j++)
        deck(box, j % 2 ? 0xd98537 : 0xf6b554, start + 0.25 + j * 0.5, -0.14, 0, 0.48, 0.28, 1.5);
      deck(box, 0x43f6d1, x, -0.23, 0.77, end - start, 0.1, 0.08, 0, 0, false);
      deck.done();
      moving.push({ m, p: { x: start, kind } });
    }
    if (kind === "croc") {
      const x = (start + end) / 2;
      const m = group(scene),
        croc = batch(m);
      croc(rock, 0x256049, x, -0.41, 0, 2.87, 0.51, 1.28);
      croc(box, 0x68a63a, x, -0.1, 0, 4.97, 0.22, 1.96);
      croc(rock, 0x226044, x, -0.32, 0.94, 2.9, 0.61, 0.46);
      for (let j = -2; j <= 2; j++) croc(cone, 0xa1c94d, x + j * 0.65, -0.03, 1.22, 0.29, 0.45, 0.3);
      croc(rock, 0x46984c, end - 0.52, -0.23, 1.29, 0.82, 0.57, 0.42);
      croc(ball, 0xffda36, end - 0.57, 0.05, 1.62, 0.15);
      croc(ball, bark, end - 0.52, 0.05, 1.74, 0.076);
      for (let j = 0; j < 4; j++)
        croc(cone, white, end - 0.17 + j * 0.18, -0.55, 1.65, 0.074, 0.22, 0.07, Math.PI);
      croc.done();
      moving.push({ m, p: { x: start, kind: "croc" } });
    }
  }
  for (const p of props) {
    const { x, kind: k } = p;
    if (k === "sluice") {
      fixed(box, 0x284153, x, 1.5, 0, 1.36, 3.9, 1.5);
      for (const sign of [-1, 1]) {
        fixed(box, 0x63fff5, x + sign * 0.23, 0.29, 0.81, 0.67, 0.19, 0.12, sign * 0.67, 0, false);
        fixed(cone, 0xe4814b, x + sign * 0.38, -0.76, 0, 0.31, 0.68, 0.55, Math.PI);
      }
    } else if (k === "shutter") {
      fixed(box, 0x433849, x, 3, -1.19, 1.7, 6, 0.58);
      fixed(box, 0x794039, x, 5.3, 0, 2.46, 0.96, 2.3);
      const m = group(scene, x),
        ram = batch(m);
      ram(box, 0x553643, 0, 3, 0, 1.42, 5, 1.8);
      for (let n = 0; n < 3; n++) {
        ram(cone, 0xff9c44, n * 0.53 - 0.53, 0.36, 0, 0.34, 0.72, 0.67, Math.PI);
        ram(box, 0xee643e, 0, 1 + n * 0.8, 0.93, 1.4, 0.23, 0.1, -0.36);
      }
      ram.done();
      const lamp = group(scene, x - 1.43, 2.8, 0.21);
      fixed(box, 0x241e34, x - 1.43, 2.8, -0.04, 0.8, 0.8, 0.32);
      for (const color of [0xff5341, 0x53ffd7, 0xffc53e]) {
        const bulb = group(lamp),
          light = batch(bulb);
        light(ball, color, 0, 0, 0, 0.31, 0.31, 0.17, 0, 0, false);
        light.done();
      }
      moving.push({ m, p, lamp });
    } else if (k === "ladder") {
      const h = p.y - p.base,
        steps = Math.round(h / 0.44);
      for (const side of [-1, 1]) {
        const rail = x + side * 0.54;
        fixed(box, 0xbb6427, rail, p.base + h / 2 + 0.25, -0.39, 0.16, h + 0.5, 0.18);
        for (const y of [p.base + 0.2, p.y + 0.33])
          fixed(box, 0x30ffd4, rail, y, -0.39, 0.22, 0.2, 0.23, 0, 0, false);
        const dir = p.left ? -1 : 1;
        fixed(
          box,
          0xffdb47,
          x + dir * 0.95,
          p.y + 0.94 + side * 0.13,
          -0.34,
          0.45,
          0.15,
          0.13,
          -dir * side * 0.72,
          0,
          false,
        );
      }
      for (let i = 1; i < steps; i++) {
        const y = p.base + (h * i) / steps;
        fixed(box, 0xffcc58, x, y, -0.29, 1.39, 0.14, 0.17);
        for (const side of [-1, 1]) fixed(box, bark, x + side * 0.54, y, -0.21, 0.12, 0.19, 0.09);
      }
    } else if (k === "bar") {
      // Support from behind the lane so the safe passage stays readable.
      fixed(box, bark, x, 1.4, -1.18, 0.23, 2.8, 0.23);
      fixed(box, 0x512633, x, 2.24, 0, 1.14, 1.07, 2.1);
      fixed(box, 0xd02827, x, 2.24, 1.07, 1.13, 0.92, 0.08, 0, 0, false);
      for (const side of [-1, 1]) {
        fixed(box, gold, x, 2.24 + side * 0.49, 1.13, 1.2, 0.09, 0.1);
        fixed(cone, 0xffe8b9, x + side * 0.58, 1.89, 0.89, 0.15, 0.44, 0.15, -side * 2.24);
      }
      for (let i = -1; i <= 1; i++)
        fixed(cone, 0xfff5d9, x + i * 0.38, 1.48, 0.96, 0.195, 0.5, 0.195, Math.PI);
      fixed(ball, white, x, 2.3, 1.14, 0.34, 0.29, 0.09, 0, 0, false);
      fixed(box, white, x, 2.07, 1.14, 0.34, 0.21, 0.09, 0, 0, false);
      for (const side of [-1, 1]) {
        fixed(ball, 0x291427, x + side * 0.135, 2.28, 1.23, 0.092, 0.1, 0.04);
        fixed(box, 0x291427, x + side * 0.056, 2, 1.2, 0.03, 0.1, 0.03);
      }
    } else if (k === "falls") {
      for (let i = 0; i < 10; i++)
        fixed(box, i % 3 ? 0x3ca9cc : 0xabffff, x + i * 0.41, 3.4, -2.1, 0.45, 14, 0.34);
      for (let j = 0; j < 8; j++) fixed(rock, white, x + j * 0.58, 0.1, -1.55, 0.59, 0.32, 0.43);
    } else if (k === "wall") {
      fixed(box, 0x385471, x, 2, -1, 1.02, 4, 0.8);
      for (let j = 0; j < 6; j++) fixed(box, gold, x, j * 0.65 + 0.2, -0.56, 0.96, 0.2, 0.15, 0.34);
    } else if (k === "pool") {
      fixed(box, 0x0c566b, x + 8.5, -1.97, -1.6, 17, 4, 1);
      for (let j = 0; j < 23; j++) {
        fixed(rock, 0x69fcee, x + j * 0.78, -0.1, -0.74, 0.61, 0.16, 0.52);
        fixed(gem, 0x59c3cc, x + j * 0.74, -3.4, -0.54, 0.27, 0.4 + (j % 4) * 0.23, 0.23, 0.29);
      }
    } else if (k === "flower" || k === "lever") {
      fixed(pole, 0x32743b, x, 0.66, -0.68, 0.087, 1.32, 0.09);
      if (k === "flower")
        for (let j = 0; j < 8; j++)
          fixed(
            gem,
            0xff3673,
            x + 0.5 * Math.cos(j * 0.785),
            1.3 + 0.5 * Math.sin(j * 0.785),
            -0.72,
            0.52,
            0.22,
            0.18,
            j * 0.785,
          );
      fixed(ball, gold, x, 1.3, -0.46, 0.39);
      fixed(box, jade, x + 6, -0.55, -1.68, 8, 0.07, 0.1);
    } else if (k === "fence") {
      fixed(box, 0xc02b28, x, 0.37, 0, 0.55, 0.84, 2.25);
      fixed(box, white, x, 0.41, 1.16, 0.5, 0.16, 0.08, -0.6);
    } else if (k === "hook") continue;
    else {
      const m = group(scene, x, 0, 0.09),
        a = batch(m);
      if (k === "cart") {
        a(box, 0x425d69, 0, 0.36, 0.59, 1.55, 0.65, 0.82);
        a(box, gold, 0, 0.68, 0.61, 1.69, 0.11, 0.91);
        for (const d of [-1, 1]) a(ball, bark, d * 0.51, 0.14, 0.97, 0.23, 0.23, 0.12);
      } else if (k === "stone") {
        a(rock, 0x604e56, 0, 0, 0, 0.83);
        for (let j = 0; j < 5; j++)
          a(
            box,
            gold,
            0.43 * Math.sin(j * 1.257),
            0.43 * Math.cos(j * 1.257),
            0.68,
            0.43,
            0.12,
            0.11,
            -j * 1.257,
          );
      } else if (k === "ring") {
        for (let j = 0; j < 20; j++)
          a(
            gem,
            j % 2 ? gold : 0xfff6a3,
            Math.cos(j * 0.314) * 1.27,
            Math.sin(j * 0.314) * 1.27,
            0,
            0.13,
            0.26,
            0.13,
            j * 0.314,
            0,
            false,
          );
      } else if (k === "cage") {
        for (const y of [-0.65, 0.66]) a(box, bark, 0, y, 0, 1.53, 0.14, 0.95);
        for (let i = -2; i <= 2; i++) a(pole, gold, i * 0.34, 0, 0.42, 0.032, 1.32, 0.032);
        const pet = group(m);
        m.pose = macaw(pet);
      } else {
        m.pose = animal(m, a, k);
        if (p.mark) for (let i = -1; i <= 1; i++) a(gem, gold, i * 0.16, 0.59, 0, 0.11, 0.23, 0.12);
      }
      a.done();
      moving.push({ m, p });
    }
  }
  const gates = trail.bridge.map(([x]) => {
    const m = group(scene, x, 0, 0),
      a = batch(m);
    for (let i = 0; i < 12; i++) {
      a(box, world >= 4 ? 0x935637 : 0x72cd36, ((i + 0.5) * 2) / 3, -0.14, 0, 0.63, 0.29, 2.32);
      a(box, gold, ((i + 0.5) * 2) / 3, -0.08, 1.15, 0.38, 0.13, 0.1);
    }
    a.done();
    return { x, m };
  });
  const vines = trail.ropes.map((x) => {
    const hook = props.some((p) => p.kind === "hook" && [p.x, p.x + 11].includes(x));
    const m = group(scene, x, 6.3),
      a = batch(m);
    fixed(pole, bark, x, 6.55, -0.52, 0.34, 12, 0.35, 1.57);
    for (const d of [-1, 1]) fixed(pole, bark, x + d * 5.52, 3.23, -1.32, 0.31, 6.55, 0.41, -d * 0.1);
    a(pole, hook ? gold : 0x926131, 0, -2.85, 0, 0.073, 5.7, 0.075);
    for (let i = 1; i < 12; i++)
      a(gem, hook ? gold : 0x91db2b, i % 2 ? 0.1 : -0.1, -i * 0.4, 0, 0.145, 0.3, 0.15, i % 2 ? 0.9 : -0.9);
    a(ball, gold, 0, -5.7, 0, 0.22);
    a.done();
    return { x, m };
  });
  if (world === 5 || (stage % 4 === 3 && chapter === 4)) face(fixed, finish - 6, -2.5, -6, 1.48);
  for (let x = 32; x < finish; x += 89) {
    for (let j = 0; j < 4; j++)
      fixed(box, world === 5 ? 0xe89c38 : 0x366066, x, -1.98 + j * 0.98, -4, 7 - j * 1.24, 0.99, 2);
    fixed(box, stage >= 4 ? jade : bark, x, 1.45, -2.98, 1.9, 0.1, 0.14);
  }
  fixed.done();
  const boss = group(scene),
    a = batch(boss);
  if (world === 0) {
    for (let j = 0; j < 11; j++)
      a(ball, j % 2 ? 0x188360 : 0x249954, -2.5 - j * 0.72, 1 + Math.sin(j) * 0.5, 0, 1.28, 1.51, 1);
    a(rock, 0x38ab60, -1.55, 1.89, 0, 1.84, 1.14, 1.34);
    a(rock, 0xec4541, -1.4, 1.39, 0.12, 1.81, 0.42, 1.38);
    a(ball, gold, -1.48, 2.29, 1.16, 0.4);
    a(gem, 0x142034, -1.43, 2.29, 1.54, 0.11, 0.28, 0.1);
    for (const x of [-0.49, -1.14]) a(cone, white, x, 1.21, 1.27, 0.14, 0.9, 0.12, Math.PI);
  } else if (world === 2) {
    for (let j = 0; j < 4; j++) {
      const herd = group(boss, -1 - j * 1.65, 0.6, j % 2),
        h = batch(herd);
      pack.push({ m: herd, pose: animal(herd, h, "boar") });
      h.done();
      herd.rotation.y = Math.PI;
      herd.scale.setScalar(1.65);
    }
  } else if (world === 3) {
    for (let j = 0; j < 34; j++)
      a(
        box,
        j % 3 ? 0xf8d389 : 0x694643,
        -1 - (j % 5) * 1.6,
        j * 0.38 - 3,
        Math.sin(j),
        1.45,
        1.15,
        1.5,
        Math.sin(j),
      );
  } else if (world >= 4) face(a, -2.75, -2, -1, 1);
  a.done();
  const guard = group(scene),
    shield = batch(guard),
    pet = group(scene),
    flap = macaw(pet);
  for (let i = 0; i < 12; i++)
    shield(
      gem,
      0x47f5fc,
      Math.cos(i * 0.524) * 1.04,
      Math.sin(i * 0.524) * 1.04,
      0,
      0.055,
      0.105,
      0.054,
      i * 0.524,
      0,
      false,
    );
  shield.done();
  return (s, t, X, angle, reduce) => {
    boss.visible = s.escape && world !== 1;
    boss.position.set(s.wall, world === 2 ? 0 : 0.17 * Math.sin(t * 12), 0);
    if (s.escape)
      for (const { m, pose } of pack) {
        const ground = pursuit(s, s.wall + m.position.x);
        m.visible = !!ground;
        if (!ground) continue;
        m.position.y = ground.y + 0.81;
        m.rotation.z = -ground.pitch;
        pose(
          t + m.position.x,
          !!ground.pitch ||
            !s.trail.ground.some(([a, b]) => s.wall + m.position.x >= a && s.wall + m.position.x <= b),
        );
      }
    guard.visible = (s.guard || s.immune > s.t) && !s.wait;
    guard.position.set(s.x, s.y + 0.89, 0.27);
    guard.rotation.z = t * 1.9;
    pet.visible = s.task && trail.mission === 0 && !s.wait;
    pet.position.set(s.x - s.face * 1.24, s.y + 1.69 + 0.22 * Math.sin(5 * t), 0.13);
    flap(t);
    for (const { x, m } of vines) m.rotation.z = x === s.anchor ? angle : -1.08;
    for (const { x, m } of gates) m.visible = s.open.has(x);
    for (const { p, m, lamp } of moving) {
      if (p.kind === "shutter") {
        const { lift, safe, closing } = piston(p, s.t);
        m.position.y = lift;
        lamp.children[0].visible = !safe && !closing;
        lamp.children[2].visible = closing;
        lamp.children[1].visible = safe;
        continue;
      }
      if (p.kind === "ring") {
        m.visible = !s.task;
        m.position.y = p.y;
        m.rotation.z = t;
        continue;
      }
      m.visible = !s.out.has(p.x);
      if (!m.visible) continue;
      const actor = p.bounds && s.enemies.get(p.x);
      if (p.bounds) {
        m.rotation.y = actor?.dir > 0 ? Math.PI : 0;
        m.rotation.z = actor?.mode === "windup" ? 0.26 : 0;
      }
      if (p.kind === "bird") m.rotation.y = s.x > p.x ? Math.PI : 0;
      m.pose?.(actor && !reduce ? actor.stride : t + p.x);
      if (p.kind === "cage") {
        m.position.y = 0.77;
        continue;
      }
      const [dx, y] = offset(p, s);
      if (p.kind === "croc" || p.kind === "ferry") {
        m.position.x = drift(p.kind, p.x, s.t);
        continue;
      }
      if (p.kind === "cart") {
        m.position.x = Math.min(p.x + 26, Math.max(s.x, p.x));
        continue;
      }
      m.position.set(p.x + dx, y, 0.06);
      if (p.kind === "stone") m.rotation.z = -dx / 0.79;
      if (p.kind === "monkey") m.visible = !s.stolen.has(p.x);
    }
  };
}
