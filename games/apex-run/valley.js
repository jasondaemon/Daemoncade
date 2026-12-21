import { terrainHeightAt } from "./venue-terrain.js?v=0.5.0-alpha138-skyline-atmosphere";

function generator(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const themes = {
  fir: [0x21533f, 0x337056, 0x426d38, 0x699944],
  autumn: [0x944329, 0xc45c25, 0xe39a2f, 0x7a8939],
  frost: [0x30616b, 0x2f535a, 0x47857d, 0x4b6867],
  meadow: [0x456826, 0x7e9933, 0x507635, 0x89ad42],
  city: [0x172f46, 0x18413d, 0x284258, 0x244950],
};
const climates =
  "meadow fir fir frost autumn fir meadow frost autumn autumn autumn fir meadow fir frost city city city city city fir".split(
    " ",
  );

// Work in horizontal space so both loop decks, the runway below a jump and
// the chase camera's approach are all kept free of trees and buildings.
export function plantingPlan(samples, event, quality) {
  const id = Number(event.id.slice(5)),
    theme = climates[id - 1],
    random = generator(id * 7919);
  const grid = new Map(),
    key = (x, z) => x * 10000 + z;
  function reserve(x, z, r) {
    for (let u = Math.floor((x - r) / 32); u <= Math.floor((x + r) / 32); u++)
      for (let v = Math.floor((z - r) / 32); v <= Math.floor((z + r) / 32); v++) {
        const index = key(u, v);
        if (!grid.has(index)) grid.set(index, []);
        grid.get(index).push({ x, z, r });
      }
  }
  for (let i = 0; i < samples.length; i += 3) {
    const a = samples[i];
    reserve(a.x, a.z, a.width / 2 + 15);
  }
  const end = samples.at(-1),
    before = samples.at(-2);
  const angle = Math.atan2(end.z - before.z, end.x - before.x);
  for (let i = 0; i <= 130; i += 10)
    reserve(end.x + i * Math.cos(angle), end.z + i * Math.sin(angle), 34);
  const items = [];
  function plant(x, z, kind, size, radius) {
    if (Math.abs(x) > event.half - 12 || Math.abs(z) > event.depth - 12) return;
    const obstacles = grid.get(key(Math.floor(x / 32), Math.floor(z / 32)));
    if (obstacles?.some((o) => (x - o.x) ** 2 + (z - o.z) ** 2 < o.r ** 2)) return;
    items.push({ x, z, kind, size, yaw: random() * 6.28, tint: random() });
    reserve(x, z, radius);
  }
  // Each stand has a shared canopy colour and a broken edge. Build the
  // landmarks first so the same ones remain on lower graphics settings.
  let distance = 0,
    next = 16;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i],
      b = samples[i - 1];
    distance += Math.hypot(a.x - b.x, a.z - b.z);
    if (distance < next || a.phase === "loop") continue;
    next = distance + 19 + random() * 19;
    for (const sign of [-1, 1]) {
      const dir = Math.atan2(a.left.z - a.right.z, a.left.x - a.right.x);
      const dist = sign * (a.width / 2 + 24 + random() * 68);
      const x = a.x + dist * Math.cos(dir),
        z = a.z + dist * Math.sin(dir);
      if (theme === "city" && Math.abs(dist) > 62) plant(x, z, "tower", 24 + random() * 60, 18);
      else if (random() < 0.13) plant(x, z, "lodge", 6 + random() * 4, 15);
    }
  }
  const passes = quality === "low" ? 1 : quality === "medium" ? 2 : 3;
  for (let pass = 0; pass < passes; pass++) {
    let step = 0;
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i],
        b = samples[i - 1];
      step -= Math.hypot(a.x - b.x, a.z - b.z);
      if (step > 0 || a.phase === "loop") continue;
      step = 23 + random() * 24;
      for (const sign of [-1, 1]) {
        const angle = Math.atan2(a.left.z - a.right.z, a.left.x - a.right.x);
        const radius = sign * (a.width / 2 + 13 + random() ** 2 * 104);
        const cx = a.x + radius * Math.cos(angle),
          cz = a.z + radius * Math.sin(angle);
        const deciduous = random() < (theme === "meadow" || theme === "autumn" ? 0.72 : 0.16);
        const h = 7 + random() * 13;
        for (let k = 0; k < 9; k++) {
          const x = cx + random() * 42 - 21,
            z = cz + random() * 42 - 21;
          const size = h * (0.46 + random() * 0.73);
          plant(x, z, k === 0 ? "rock" : deciduous ? "oak" : "pine", size, size * 0.37);
        }
      }
    }
  }
  return { theme, items };
}

// A continuous ring of foothills and higher broken ridges closes the horizon
// even on courses that reverse direction or start facing a short valley end.
function mountains(T, scene, event, theme) {
  const random = generator(5701 + Number(event.id.slice(5))),
    verts = [],
    colors = [],
    indices = [];
  const xSteps = Math.ceil(event.half / 19),
    zSteps = Math.ceil(event.depth / 19);
  const n = 2 * (xSteps + zSteps),
    night = theme === "city";
  const palette = (
    night
      ? [0x203346, 0x273650, 0x384565, 0x48557e, 0x7786af]
      : [0x526d46, 0x355f49, 0x486b62, 0x677985, 0xf2f7ff]
  ).map((c) => new T.Color(c));
  for (let i = 0; i < n; i++) {
    let u, v;
    if (i < xSteps) {
      u = (2 * i) / xSteps - 1;
      v = -1;
    } else if (i < xSteps + zSteps) {
      u = 1;
      v = (2 * (i - xSteps)) / zSteps - 1;
    } else if (i < 2 * xSteps + zSteps) {
      u = 1 - (2 * (i - xSteps - zSteps)) / xSteps;
      v = 1;
    } else {
      u = -1;
      v = 1 - (2 * (i - 2 * xSteps - zSteps)) / zSteps;
    }
    const peak = 145 + Math.sin(i * 0.39) * 55 + Math.cos(i * 0.17) * 37 + random() * 58;
    const snow = theme === "frost" ? 0.52 : 0.78;
    const line = Math.min(peak - 2, Math.max(peak * 0.54, 205 * snow + random() * 32));
    const levels = [-16, 12 + random() * 14, peak * 0.35, peak * 0.51, line, line + 1, peak];
    for (let j = 0; j < levels.length; j++) {
      const spread = [-46, 22, 78, 135, 188, 192, 240][j] + random() * (j === 4 || j === 5 ? 3 : 24);
      verts.push(u * (event.half + spread), levels[j], v * (event.depth + spread));
      const color = palette[j === 4 ? 3 : Math.min(4, j)].clone();
      if (j >= 5 && peak < 205 * snow) color.copy(palette[3]);
      color.multiplyScalar(0.78 + random() * 0.35).toArray(colors, colors.length);
      if (j === 0) continue;
      const a = i * levels.length + j,
        b = ((i + 1) % n) * levels.length + j;
      indices.push(a - 1, a, b - 1, b - 1, a, b);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  scene.add(
    new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        side: T.DoubleSide,
        roughness: 1,
      }),
    ),
  );
}

// Combine each model's coloured parts into one geometry, then instance it.
function model(T, kind) {
  const positions = [],
    colors = [];
  function piece(geometry, x, y, z, w, h, d, color, turn = 0) {
    geometry.scale(w, h, d).rotateY(turn).translate(x, y, z);
    const p = geometry.attributes.position,
      idx = geometry.index,
      paint = new T.Color(color);
    for (let i = 0; i < (idx?.count ?? p.count); i++) {
      const k = idx ? idx.getX(i) : i;
      positions.push(p.getX(k), p.getY(k), p.getZ(k));
      paint.toArray(colors, colors.length);
    }
    geometry.dispose();
  }
  const box = (...args) => piece(new T.BoxGeometry(), ...args);
  if (kind === "pine" || kind === "oak") {
    piece(new T.CylinderGeometry(0.023, 0.053, 0.69, 5), 0, 0.24, 0, 1, 1, 1, 0x925f43);
    if (kind === "pine") {
      for (let j = 0; j < 3; j++) {
        const r = 0.24 - j * 0.046;
        piece(
          new T.ConeGeometry(r, 0.48, 7),
          0,
          0.43 + 0.166 * j,
          0,
          1,
          1,
          1,
          [0x939893, 0xcbd7c3, 0xffffff][j],
          j * 0.42,
        );
      }
    } else {
      for (const [x, y, z, r] of [
        [-0.14, 0.58, 0.05, 0.23],
        [0.14, 0.62, -0.05, 0.24],
        [0, 0.79, 0, 0.24],
      ])
        piece(
          new T.IcosahedronGeometry(1, 0),
          x,
          y,
          z,
          r,
          r * 1.14,
          r,
          y > 0.7 ? 0xffffff : 0xcdcbbb,
          y * 5,
        );
    }
  } else if (kind === "rock") {
    piece(new T.IcosahedronGeometry(1, 0), 0, 0.02, 0, 0.36, 0.18, 0.24, 0x777973);
  } else if (kind === "tower") {
    box(0, 0.45, 0, 0.26, 1.1, 0.24, 0x25344e);
    box(0, 1.015, 0, 0.27, 0.025, 0.25, 0x64f1ff);
    for (let k = 1; k < 10; k++) box(0, k * 0.098, 0, 0.267, 0.021, 0.247, k % 3 ? 0x4e7297 : 0xe0ab75);
  } else {
    box(0, 0.24, 0, 1.32, 0.72, 0.94, 0xf3d5a3);
    piece(new T.CylinderGeometry(0, 1, 0.52, 4), 0, 0.82, 0, 1.14, 1, 0.89, 0x993e2e, Math.PI / 4);
    box(0.36, 0.86, 0.1, 0.14, 0.54, 0.14, 0x58463b);
    for (const side of [-1, 1]) {
      for (const x of [-0.43, 0, 0.43]) box(x, 0.34, side * 0.48, 0.23, 0.24, 0.05, 0x274455);
      box(side * 0.67, 0.34, 0, 0.045, 0.25, 0.5, 0x274455);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

export function plantValley(T, scene, samples, event, ground, quality) {
  const { items, theme } = plantingPlan(samples, event, quality);
  mountains(T, scene, event, theme);
  const venue = { centerX: 0, centerZ: 0, halfX: event.half, halfZ: event.depth };
  const basic = new T.MeshBasicMaterial({ vertexColors: true });
  const material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 });
  // Bake broad canopy shade into the terrain. No extra coplanar shadow planes.
  const { color, position } = ground.attributes;
  const { x: nx, z: nz } = ground.userData.budget;
  const coverage = new Uint8Array(color.count);
  for (const { x, z, kind, size } of items) {
    if (kind === "rock") continue;
    const u = Math.round(((x / event.half + 1) * nx) / 2),
      v = Math.round(((z / event.depth + 1) * nz) / 2);
    for (let row = Math.max(0, v - 2); row <= Math.min(nz, v + 2); row++)
      for (let col = Math.max(0, u - 2); col <= Math.min(nx, u + 2); col++) {
        const i = row * (nx + 1) + col;
        const d = Math.hypot(position.getX(i) - x, position.getZ(i) - z);
        coverage[i] = Math.max(coverage[i], 100 * (1 - d / (size * 0.55 + 7)));
      }
  }
  const tint = new T.Color(
    theme === "autumn"
      ? 0xffc476
      : theme === "city"
        ? 0x7885a6
        : theme === "frost"
          ? 0xc3e7ff
          : 0xffffff,
  );
  const c = new T.Color(),
    snow = new T.Color(0xdde7f1);
  for (let i = 0; i < color.count; i++) {
    c.fromBufferAttribute(color, i).multiply(tint);
    if (theme === "frost") c.lerp(snow, 0.65);
    c.multiplyScalar(1 - coverage[i] * 0.005);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  color.needsUpdate = true;
  const dummy = new T.Object3D(),
    palette = themes[theme];
  const models = new Map(),
    batches = new Map();
  const cell = quality==="low"?Math.max(480,event.half/1.5,event.depth/1.5):480;
  for (const item of items) {
    const { x, z, kind } = item;
    const key = kind + ":" + Math.floor((x+cell/2) / cell) + ":" + Math.floor((z+cell/2) / cell);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(item);
  }
  for (const batch of batches.values()) {
    const kind = batch[0].kind;
    if (!models.has(kind)) models.set(kind, model(T, kind));
    const mesh = new T.InstancedMesh(
      models.get(kind),
      kind === "tower" ? basic : material,
      batch.length,
    );
    batch.forEach(({ x, z, size, yaw, tint }, i) => {
      dummy.position.set(x, terrainHeightAt(ground, venue, x, z), z);
      dummy.rotation.y = kind === "tower" ? 0 : yaw;
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const leaf = kind === "oak" || kind === "pine";
      const color = new T.Color(leaf ? palette[Math.floor(tint * palette.length)] : 0xffffff);
      mesh.setColorAt(i, color.multiplyScalar(0.79 + tint * 0.28));
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}
