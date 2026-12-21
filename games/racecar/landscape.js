import * as T from "../vendor/three/three.module.min.js";

// Build a single vertex-colored prototype per formation or plant. The same
// profile can follow a curved stem, a wind-cut ledge or a broken snow line.
class Shape {
  points = [];
  colors = [];
  tri(a, b, c, tint, light = 1) {
    this.points.push(...a, ...b, ...c);
    const color = new T.Color(tint).multiplyScalar(light);
    for (let i = 0; i < 3; i++) this.colors.push(color.r, color.g, color.b);
  }
  loft(rows, n, point, color) {
    let prev;
    for (const [j, row] of rows.entries()) {
      const ring = Array.from({ length: n }, (_, i) => point(row, i, (Math.PI * 2 * i) / n, j));
      if (prev)
        for (let i = 0; i < n; i++) {
          const next = (i + 1) % n,
            c = color(row, i, j);
          this.tri(prev[i], ring[i], prev[next], c);
          this.tri(ring[i], ring[next], prev[next], c);
        }
      prev = ring;
    }
    for (let i = 1; i < n - 1; i++)
      this.tri(prev[0], prev[i + 1], prev[i], color(rows.at(-1), i, rows.length - 1));
  }
  spire(x, z, rows, n = 8) {
    this.loft(
      rows,
      n,
      ([y, r], i, a) => [x + r * Math.cos(a), y, z + r * Math.sin(a)],
      (row, i) => (Array.isArray(row[2]) ? row[2][i % row[2].length] : row[2]),
    );
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.points, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.computeVertexNormals();
    return g;
  }
}
export function scatter(group, name, geometry, sites) {
  if (!sites.length) {
    geometry.dispose();
    return;
  }
  const mesh = new T.InstancedMesh(
    geometry,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    sites.length,
  );
  const pose = new T.Object3D();
  sites.forEach(({ x, z, y = 0, angle = 0, w = 1, h = w, d = w }, i) => {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.rotation.y = angle;
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
  });
  mesh.name = name;
  mesh.userData.trackside = true;
  mesh.userData.owned = true;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return mesh;
}

// Adjacent bands share their rim vertices, including the eroded gullies.
export function relief(alpine, seed) {
  const m = new Shape();
  const layers = alpine
    ? [
        [-0.08, 1],
        [0.19, 0.86, 0x555f58],
        [0.36, 0.67, 0x667169],
        [0.51, 0.54, 0x777a78],
        [0.63, 0.39, 0x8b9397],
        [0.78, 0.27, 0xbacbd4],
        [0.92, 0.105, 0xe2eff8],
        [1, 0.018, 0xfffaff],
      ]
    : [
        [-0.04, 1],
        [0.14, 0.87, 0xb76940],
        [0.22, 0.74, 0xd58b50],
        [0.255, 0.69, 0xefae69],
        [0.32, 0.67, 0x8f432e],
        [0.49, 0.63, 0xb85833],
        [0.53, 0.64, 0x843c2c],
        [0.56, 0.62, 0xda7542],
        [0.61, 0.56, 0xf5b371],
        [0.75, 0.53, 0xaa4d34],
        [0.87, 0.52, 0xbe5d37],
        [0.9, 0.49, 0x8b3d2b],
        [0.94, 0.52, 0xda8150],
        [0.99, 0.505, 0xd16d39],
        [1, 0.46, 0xfcbd78],
      ];
  m.loft(
    layers,
    alpine ? 21 : 32,
    ([y, r], i, a, j) => {
      const rib =
        0.87 + 0.08 * Math.sin(5 * a + seed) + 0.05 * Math.cos(11 * a + seed) + 0.045 * Math.sin(17 * a);
      const ridge = alpine
        ? Math.sin(Math.PI * y) * (0.095 * Math.sin(7 * a + seed) + 0.055 * Math.sin(13 * a + j))
        : 0.016 * Math.cos(3 * a + seed) + 0.024 * Math.sin(a);
      const radius = r * (rib + 0.022 * Math.sin(j * 1.4 + i));
      return [
        Math.cos(a) * radius + y * (alpine ? 0.23 : 0.055) * Math.sin(seed),
        y + ridge,
        Math.sin(a) * radius,
      ];
    },
    (row, i, j) =>
      new T.Color(row[2]).multiplyScalar(0.89 + 0.11 * Math.cos(i * 4 + seed) + 0.06 * Math.sin(j * 2 + i)),
  );
  return m.geometry();
}

export function saguaro(variant) {
  const m = new Shape();
  function stem(side, base, reach, top, r) {
    // Each elbow has its own cross section perpendicular to the growth direction.
    const rows = side
      ? [
          [0, base, 0, r],
          [reach * 0.42, base, 0, r],
          [reach * 0.72, base + 0.055, 0.4, r],
          [reach * 0.93, base + 0.2, 1, r],
          [reach, base + 0.42, Math.PI / 2, r],
        ]
      : [
          [0, -0.12, Math.PI / 2, r],
          [0, 0.35, Math.PI / 2, r * 1.08],
        ];
    for (const [dy, k] of [
      [-0.3, 1],
      [-0.11, 0.91],
      [-0.035, 0.62],
      [0, 0.23],
    ])
      rows.push([reach, top + dy, Math.PI / 2, r * k]);
    m.loft(
      rows,
      16,
      ([x, y, bend, r], i, a) => {
        const rib = r * (i % 2 ? 0.84 : 1);
        return [
          (side || 1) * (x + Math.sin(bend) * Math.cos(a) * rib),
          y - Math.cos(bend) * Math.cos(a) * rib,
          Math.sin(a) * rib,
        ];
      },
      (_, i, j) => (j >= rows.length - 2 ? 0x88b945 : i % 2 ? 0x347045 : 0x62a34e),
    );
    if (side > 0 || variant === 1)
      for (let k = 0; k < 3; k++) {
        const x = side * reach + 0.084 * Math.cos(k * 2.1),
          z = 0.084 * Math.sin(k * 2.1);
        m.spire(
          x,
          z,
          [
            [top - 0.06, 0.04],
            [top + 0.03, 0.084, 0xd53342],
            [top + 0.105, 0.049, 0xff7355],
            [top + 0.128, 0.022, 0xffcd40],
          ],
          5,
        );
      }
  }
  stem(0, 0, 0, 5.6, 0.325);
  stem(-1, 1.65, 0.94, 3.7 + variant * 0.42, 0.22);
  if (variant !== 2) stem(1, 2.72, 1.08, 4.73, 0.235);
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4,
      x = 0.92 + variant * 0.13,
      z = 0.35,
      h = 0.4 + 0.21 * Math.sin(4 * a);
    const point = (r, y, w) => [
      x + Math.cos(a) * r - Math.sin(a) * w,
      y,
      z + Math.sin(a) * r + Math.cos(a) * w,
    ];
    const tip = point(0.71, h, 0),
      base = point(0, 0, 0);
    for (const k of [-1, 1]) m.tri(base, point(0.28, 0.16, k * 0.125), tip, k < 0 ? 0x719256 : 0xacbb69);
  }
  return m.geometry();
}

function boulders(sand) {
  const m = new Shape();
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      r = i ? 1.2 : 0,
      w = i ? 0.22 + 0.26 * Math.sin(i) ** 2 : 1;
    const x = r * Math.cos(a),
      z = r * Math.sin(a);
    const bands = sand ? [0x884c38, 0xae6040, 0xd2834c, 0xf0af71] : [0x384450, 0x485563, 0x758389, 0x9aa3a1];
    m.loft(
      [
        [-0.25, 0.93],
        [0.22, 1],
        [0.37, 0.89],
        [0.48, 0.87],
        [0.69, 0.59],
        [0.74, 0.36],
      ],
      9,
      ([y, k], j, t) => {
        const rad = k * w * (0.93 + 0.12 * Math.sin(j * 9 + i));
        return [
          x + rad * Math.cos(t) + 0.22 * y * w,
          (y + 0.075 * Math.sin(2 * t + i)) * w,
          z + rad * 0.78 * Math.sin(t),
        ];
      },
      (_, j, k) => bands[Math.min(3, k - 1)],
    );
  }
  return m.geometry();
}
function firs() {
  const m = new Shape();
  for (const [x, z, h] of [
    [0, 0, 8],
    [-1.55, 0.82, 4.4],
    [1.22, -1.43, 5.6],
  ]) {
    m.spire(
      x,
      z,
      [
        [0, 0.19],
        [h * 0.87, 0.08, 0x614331],
      ],
      6,
    );
    for (let j = 0; j < 6; j++) {
      const y = h * (0.15 + 0.125 * j),
        r = h * (0.211 - 0.022 * j);
      m.loft(
        [
          [0, 1],
          [0.28, 0.78],
          [0.54, 0.51],
          [1, 0.035],
        ],
        14,
        ([f, radius], i, a) => {
          const w = r * radius * (i % 2 ? 1 : 0.65);
          return [x + w * Math.cos(a), y + h * (0.26 * f + (i % 2 ? 0 : 0.042)), z + w * Math.sin(a)];
        },
        (_, i, k) => (k === 3 && j > 2 ? 0xd9e8e5 : i % 2 ? 0x286054 : 0x16423d),
      );
    }
  }
  return m.geometry();
}
function parasol(color) {
  const m = new Shape();
  m.spire(
    0,
    0,
    [
      [0, 0.067],
      [3.07, 0.053, 0xe3cd99],
    ],
    6,
  );
  m.spire(
    0,
    0,
    [
      [2.18, 1.82],
      [2.36, 1.82, [color, 0xffedc9]],
      [2.87, 0.78, [color, 0xffedc9]],
      [3, 0.12, [color, 0xffedc9]],
    ],
    14,
  );
  // Two striped loungers with a raised back and low timber feet.
  for (const side of [-1, 1]) {
    const x = side * 0.77;
    for (const z of [-0.63, 0.64])
      for (const dx of [-0.33, 0.33])
        m.spire(
          x + dx,
          z,
          [
            [0, 0.045],
            [0.31, 0.045, 0x966338],
          ],
          4,
        );
    for (let i = 0; i < 7; i++) {
      const left = x - 0.42 + i * 0.12,
        right = left + 0.12;
      for (const [z, y, end, top] of [
        [-1, 0.93, -0.45, 0.33],
        [-0.45, 0.33, 1.17, 0.33],
      ]) {
        const a = [left, y, z],
          b = [right, y, z],
          c = [right, top, end],
          d = [left, top, end],
          tint = i % 2 ? color : 0xfff5da;
        m.tri(a, d, b, tint);
        m.tri(b, d, c, tint);
      }
    }
  }
  return m.geometry();
}
function lighthouse() {
  const m = new Shape(),
    white = 0xfff4d7,
    red = 0xcf3821,
    iron = 0x253042;
  m.spire(
    0,
    0,
    [
      [-1, 4.5],
      [1.2, 4.1, iron],
      [1.5, 3.8, white],
      [5.5, 3.4, white],
      [8.9, 3.05, red],
      [12.6, 2.72, white],
      [16.1, 2.39, red],
      [19.4, 2.12, white],
      [20, 3.3, iron],
      [20.38, 3.3, white],
      [20.4, 1.87, iron],
      [23.6, 1.86, [0xffd474, 0xfffbd9]],
      [23.7, 2.46, iron],
      [25.5, 0.22, red],
      [26.8, 0.09, iron],
    ],
    16,
  );
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    for (const r of [1.86, 3.15])
      m.spire(
        r * Math.cos(a),
        r * Math.sin(a),
        [
          [20.36, 0.067],
          [r < 2 ? 23.74 : 21.44, 0.07, iron],
        ],
        5,
      );
  }
  m.spire(
    0,
    0,
    [
      [21.38, 3.2],
      [21.47, 3.2, iron],
    ],
    16,
  );
  return m.geometry();
}
export function offshore(group, track) {
  const p = track.points.reduce((a, b) => (a.x < b.x ? a : b));
  const x = p.x - 91,
    z = p.y;
  scatter(group, "Pacific beacon", lighthouse(), [{ x, z, y: 4.1 }]);
  const rocks = [{ x, z, w: 16, h: 7, d: 15 }];
  for (let i = -6; i <= 6; i++)
    if (i)
      rocks.push({
        x: x - 8 - 16 * Math.cos(i),
        z: z + i * 29,
        w: 11 + (i % 3),
        h: 6 + 3 * Math.sin(i * 3.7),
        angle: i * 1.9,
      });
  scatter(group, "Sea stacks", boulders(false), rocks);
}

export function roadside(group, props, id) {
  const positions = (every, offset, scale) =>
    props.flatMap(({ p, clearance }, i) => {
      if (i % every !== offset || clearance < 12.5) return [];
      const w = scale * (0.79 + 0.29 * Math.sin(7.39 * i) ** 2);
      return [{ x: p.x, z: p.y, angle: -p.heading + Math.sin(1.77 * i), w }];
    });
  const patches = [];
  props.forEach(({ p, clearance }, i) => {
    if (clearance < 12) return;
    for (let j = 0; j < 3; j++) {
      const angle = i * 2.39 + j * 1.91,
        r = Math.min(clearance - 11, 2 + j * 2.7);
      patches.push({
        x: p.x + r * Math.cos(angle),
        z: p.y + r * Math.sin(angle),
        angle,
        w: 0.69 + 0.44 * Math.sin(i + j) ** 2,
      });
    }
  });
  scatter(group, "Roadside scrub", scrub(id), patches);
  if (id === "coast") scatter(group, "Coastal cypress", cypress(), positions(4, 0, 0.95));
  if (id === "mountain") scatter(group, "Silver firs", firs(), positions(2, 0, 1.1));
  if (id === "desert") scatter(group, "Sandstone scree", boulders(true), positions(2, 1, 1.42));
  if (id === "beach")
    for (let k = 0; k < 3; k++)
      scatter(group, "Beach club", parasol([0xf14932, 0x00a9c0, 0xffad16][k]), positions(12, k * 4 + 3, 1));
}

// A bent trunk with layered, wind-swept crowns.
function cypress() {
  const m = new Shape();
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      x = i ? 2.15 * Math.cos(a) : 0,
      z = i ? 2.15 * Math.sin(a) : 0,
      y = i ? 4.8 + 0.8 * Math.sin(a) : 6.6;
    m.loft(
      [
        [0, i ? 0.2 : 0.43],
        [0.5, i ? 0.12 : 0.28],
        [1, 0.09],
      ],
      7,
      ([t, r], j, b) => [
        (i ? (1 - t) * (2.5 / 6.6) : 0) + t * (1 + x) + r * Math.cos(b),
        i ? 2.5 + t * (y - 2.5) : t * y,
        t * z + r * Math.sin(b),
      ],
      () => 0x694831,
    );
    m.spire(
      x + 1,
      z,
      [
        [y - 0.55, 0.38],
        [y, 1.92, 0x20422e],
        [y + 0.7, 1.55, 0x366840],
        [y + 1, 0.84, 0x58813d],
      ],
      9,
    );
  }
  return m.geometry();
}

function scrub(id) {
  const m = new Shape(),
    dry = id === "desert" || id === "beach";
  const colors = dry ? [0xbba052, 0x8b853f, 0xddbd77] : [0x476735, 0x829946, 0x527940];
  for (let j = 0; j < 5; j++) {
    const x = 0.37 * j * Math.cos(2.4 * j),
      z = 0.37 * j * Math.sin(2.4 * j);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + j,
        h = 0.48 + 0.29 * Math.sin(i * 7 + j),
        u = Math.cos(a),
        v = Math.sin(a);
      m.tri(
        [x - 0.16 * v, -0.07, z + 0.16 * u],
        [x + 0.43 * u, h, z + 0.43 * v],
        [x + 0.16 * v, -0.07, z - 0.16 * u],
        colors[(i + j) % 3],
      );
    }
    if (j % 2)
      m.spire(
        x,
        z,
        [
          [-0.1, 0.44],
          [0.22, 0.35, dry ? 0x99613c : 0x6f7464],
          [0.34, 0.18, dry ? 0xdb995b : 0x949483],
        ],
        6,
      );
  }
  return m.geometry();
}

// Keep full batches for the entire course on the CPU. Upload a compact prefix
// near the camera, with enough margin for shadows and turns between updates.
export function sceneryWindow(group) {
  const batches = [];
  group.traverse((mesh) => {
    if (!mesh.userData.trackside || mesh.count < 24) return;
    mesh.computeBoundingSphere();
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const bounds = [],
      matrix = new T.Matrix4();
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      bounds.push(mesh.geometry.boundingSphere.clone().applyMatrix4(matrix));
    }
    batches.push({ mesh, bounds, source: mesh.instanceMatrix.array.slice() });
  });
  const last = new T.Vector3(Infinity, 0, 0),
    facing = new T.Vector3(),
    forward = new T.Vector3();
  return (camera, far) => {
    camera.getWorldDirection(forward);
    if (last.distanceToSquared(camera.position) < 64 && facing.dot(forward) > 0.995) return;
    last.copy(camera.position);
    facing.copy(forward);
    for (const { mesh, bounds, source } of batches) {
      const target = mesh.instanceMatrix;
      let n = 0;
      for (let i = 0; i < bounds.length; i++) {
        const { center, radius } = bounds[i];
        if (center.distanceToSquared(last) > (far + radius + 20) ** 2) continue;
        if ((center.x - last.x) * forward.x + (center.z - last.z) * forward.z < -radius - 65) continue;
        for (let k = 0; k < 16; k++) target.array[n * 16 + k] = source[i * 16 + k];
        n++;
      }
      mesh.count = n;
      if (n) {
        target.clearUpdateRanges();
        target.addUpdateRange(0, n * 16);
        target.needsUpdate = true;
      }
    }
  };
}
