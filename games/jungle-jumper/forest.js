import * as T from "../vendor/three/three.module.min.js";
import { snakeX } from "./wilds.js?v=4";
import { floorAt } from "./trails.js?v=4";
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
function hero(scene) {
  const avatar = group(scene),
    root = group(avatar),
    body = group(root, 0, 0.6),
    a = batch(body);
  // Canvas jacket, harness, field pack and a wide brimmed expedition hat.
  a(pole, 0xffad35, 0, 0.22, 0, 0.245, 0.49, 0.21);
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
      l(pole, arm ? 0xffae33 : 0x194653, 0, -0.16, 0, 0.106, 0.325, 0.11);
      l(ball, arm ? 0xf19a55 : 0x473039, 0.02, -0.37, 0, 0.103, 0.185, 0.106);
      if (!arm) l(box, 0x3a2930, 0.085, -0.528, 0, 0.32, 0.154, 0.205);
      else l(ball, 0x522833, 0.032, -0.512, 0, 0.106, 0.106, 0.115);
      l.done();
      limbs.push({ limb, arm, side });
    }
  return (s, t) => {
    crest.visible = !!s.crowned;
    avatar.position.set(s.x, s.y, 0);
    root.rotation.y = s.face === 1 ? -0.25 : Math.PI + 0.25;
    const speed = Math.abs(s.vx) / 5.8,
      phase = Math.sin(t * 16) * speed;
    body.position.y = 0.6 + (s.standing ? 0.045 * Math.abs(phase) : 0) + 0.013 * Math.sin(4 * t);
    body.rotation.z = -0.13 * speed;
    for (const { limb, arm, side } of limbs)
      limb.rotation.z =
        s.swing || s.gliding
          ? arm
            ? Math.PI - 0.1 * side
            : side * 0.4
          : s.standing
            ? phase * side * (arm ? -1 : 1) + 0.05
            : side * (arm ? -1.8 : 1.05) + 0.25;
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
      world = makeWorld(renderer, camera, s.trail, s.level);
    }
    world.draw(s, dt, title, reduce, width);
  };
}

function makeWorld(renderer, camera, trail, level) {
  const { ground, bridge, items, camps, snakes, vine: VINE, bloom: gap, finish, shrine } = trail;
  const [sky, haze, light, turf, cliff, foamColor, wave] = [
    [0xffefbb, 0x9de5cf, 0xffe7a6, 0x80bd24, 0x573240, 0xc7fff8, 0x06939b],
    [0xffdfac, 0xffb598, 0xffdbb5, 0x8bd866, 0x54315a, 0xffedef, 0x0a87a3],
    [0x0b1431, 0x204679, 0xbabaff, 0x56c9bd, 0x242347, 0xa78dc3, 0x453452],
    [0xfff4b6, 0xb5e2ff, 0xfff2cc, 0xe0ecad, 0x535675, 0xecfdff, 0x708db7],
    [0x401533, 0xa53b38, 0xffb65c, 0xe89640, 0x302033, 0xffdc43, 0xd3350a],
  ][level];
  const scene = new T.Scene();
  scene.background = color(sky);
  scene.fog = new T.FogExp2(haze, level === 0 ? 0.022 : 0.027);
  const sun = new T.DirectionalLight(light, 2.22);
  sun.position.set(-6, 11, 5);
  scene.add(new T.HemisphereLight(0xfff9e3, 0x80a2bb, 1.91), sun);
  let X = 5,
    Y = 2,
    lastX = -40;
  let seed = 3261 + level * 971;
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
  const falls = level === 0 ? [10, 39, 76, 114, 155] : level === 1 ? [9, 48, 78, 124, 157] : [];
  for (let x = -25; x < finish + 24; x += 4) {
    const h = 10 + rand() * 19;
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
  if (!level) face(back, 6, -3.2, -6, 1.74);
  if (level === 1)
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
  if (level === 2)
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
  if (level === 3)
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
  if (level === 4)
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
  for (const x of falls) {
    for (let i = 0; i < 9; i++)
      back(box, i % 2 ? 0x6ddfcf : 0x9feee7, x + i * 0.4, 1, -9, 0.43, 16 + rand(), 0.22);
    back(rock, 0x1c7853, x + 1, 9, -9, 4, 1.1, 2.8);
  }
  if (!level) {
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
      thin = !level && a >= 53 && b <= 75 && !cave;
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
  for (const x of [shrine, finish]) {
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
  const animate = hero(scene),
    loot = items.map(({ x, y, relic }) => {
      const m = group(scene, x, y, 0.1),
        a = batch(m);
      if (relic) {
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
    a(pole, 0xff7232, -0.19, 0.37, 0, 0.124, 0.47, 0.13, 0.43);
    a(ball, 0xcc1746, -0.35, 0.62, 0, 0.279, 0.21, 0.22);
    a(ball, 0xfffbab, -0.4, 0.68, 0.19, 0.088, 0.091, 0.058, 0, 0, false);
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
  return {
    trail,
    release() {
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
      const tx = title ? -0.8 : s.x + width * 0.124,
        ty = title ? 2.32 : 2.02 + Math.max(-4.85, Math.min(level ? 4.5 : 1.23, s.y * 0.76));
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
        platform.visible = age < 1.55;
        platform.position.y = y - 36 * Math.max(0, age - 1.12) ** 2;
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
        m.rotation.y = t * 2;
      });
      spray.visible = !reduce && t >= burst && t - burst < 0.32;
      spray.scale.setScalar(0.1 + (t - burst) * 3);
      spray.rotation.z = t * 4;
      enemies.forEach((m, i) => {
        m.position.x = snakeX(snakes[i], s.t);
        m.scale.y = 1 + 0.12 * Math.sin(t * 5);
      });
      const arc = s.swing ? s.swingTime : s.lock > 0 ? s.releaseTime : -Math.PI / 3.44;
      rope.rotation.z =
        -1.08 + (1.08 + 1.08 * Math.sin(arc * 1.72)) * (s.swing ? 1 : Math.min(1, (s.lock || 0) * 1.54));
      flower.rotation.z = t * 0.4;
      bloom.visible = s.awake;
      bloom.scale.x = reduce || !s.bloomAt ? 1 : Math.min(1, 0.12 + 3.7 * (t - s.bloomAt));
      flower.scale.setScalar(s.awake ? 0.68 : 1 + 0.08 * Math.sin(t * 5));
      plume.visible = s.escape && !reduce;
      if (plume.visible)
        foam.forEach((m, i) => {
          const age = (i * 0.23 + t * 1.4) % 1;
          m.position.set(s.wall + age * 1.77, 1 + (i % 3) - 4 * age * age, 1.2);
        });
      flood.visible = s.escape;
      flood.position.set(s.wall + 0.29 * Math.sin(t * 6), Math.sin(t * 5) * 0.5, 0);
      sparks.position.set(Math.sin(t * 0.77), 0.64 * Math.sin(t), 0);
      renderer.render(scene, camera);
    },
  };
}
