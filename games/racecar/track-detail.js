import * as THREE from "../vendor/three/three.module.min.js";
import { trackPoint, trackStrip } from "./world-track.js?v=39";

// Fixed race furniture in two batches, independent of camera and direction of travel.
export function raceFurniture(group, track, length) {
  const paint = [],
    colors = [],
    boards = [],
    signColors = [];
  const red = new THREE.Color(0xff492e),
    white = new THREE.Color(0xfff6df),
    black = new THREE.Color(0x151a21);
  function add(vertices, dest, palette, c) {
    dest.push(...vertices);
    for (let i = 0; i < vertices.length; i += 3) palette.push(c.r, c.g, c.b);
  }
  for (let s = 0; s < length; s += 2) {
    const turn = trackPoint(track, s + 10).heading - trackPoint(track, s - 10).heading;
    const bend = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(bend) < 0.055) continue;
    const side = Math.sign(bend);
    add(
      trackStrip(track, s, Math.min(length, s + 2), side * 7.04, side * 7.82, 0.045),
      paint,
      colors,
      s % 4 ? red : white,
    );
    if (s % 18 || Math.abs(bend) < 0.09) continue;
    const p = trackPoint(track, s, -side * 10.9);
    const point = (x, y, d) => [
      p.x - Math.sin(p.heading) * x * side - Math.cos(p.heading) * d,
      y,
      p.y + Math.cos(p.heading) * x * side - Math.sin(p.heading) * d,
    ];
    function quad(l, r, b, t, shift, depth, c) {
      const a = point(l, b, depth),
        bb = point(r, b, depth),
        cc = point(r + shift, t, depth),
        dd = point(l + shift, t, depth);
      add([...a, ...bb, ...cc, ...cc, ...dd, ...a], boards, signColors, c);
    }
    quad(-0.07, 0.07, 0, 1.2, 0, 0, black);
    quad(-1.15, 1.15, 1.2, 2.56, 0, 0, black);
    for (const x of [-0.96, -0.01]) {
      quad(x, x + 0.51, 1.3, 1.88, 0.46, 0.035, white);
      quad(x + 0.46, x + 0.97, 1.88, 2.46, -0.46, 0.035, white);
    }
  }
  for (const [vertices, palette] of [
    [paint, colors],
    [boards, signColors],
  ]) {
    if (!vertices.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(palette, 3));
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    );
    mesh.userData.owned = true;
    group.add(mesh);
  }
}

// A tapered trunk and two tiers of folded fronds. Shared mesh for the entire coastline.
export function palms(group, sites) {
  if (!sites.length) return;
  const vertices = [],
    colors = [];
  function quad(a, b, c, d, hex) {
    const color = new THREE.Color(hex);
    for (const p of [a, b, c, c, d, a]) {
      vertices.push(...p);
      colors.push(color.r, color.g, color.b);
    }
  }
  const trunk = (t, j) => [
    t * t * 0.72 + Math.cos((j * Math.PI) / 4) * (0.26 - 0.14 * t),
    t * 6.4,
    Math.sin((j * Math.PI) / 4) * (0.26 - 0.14 * t),
  ];
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 8; j++) {
      const t = i / 10,
        u = (i + 1) / 10;
      quad(trunk(t, j), trunk(u, j), trunk(u, j + 1), trunk(t, j + 1), i % 2 ? 0xa4774a : 0x805537);
    }
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4,
      c = Math.cos(a),
      s = Math.sin(a),
      upper = i >= 8;
    const point = (t, k) => {
      const w = k * (0.08 + 0.45 * Math.sin(t * Math.PI)),
        r = (upper ? 2.2 : 3.35) * t;
      return [
        0.72 + c * r - s * w,
        6.38 + (upper ? 3.5 : 2.4) * t - (upper ? 2.8 : 3.95) * t * t - Math.abs(w) * 0.55,
        s * r + c * w,
      ];
    };
    for (let n = 0; n < 6; n++)
      for (const k of [-1, 1]) {
        const t = n / 6,
          u = (n + 1) / 6;
        quad(
          point(t, 0),
          point(t + 0.05, k),
          point(u, k * 0.78),
          point(u, 0),
          upper ? (k < 0 ? 0x70b54b : 0x93ca48) : k < 0 ? 0x25804c : 0x48a045,
        );
      }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    sites.length,
  );
  const pose = new THREE.Object3D();
  sites.forEach(({ p, i }, n) => {
    pose.position.set(p.x, 0, p.y);
    pose.rotation.y = i * 2.399;
    pose.scale.set(0.85, 0.8 + ((i * 7) % 13) / 22, 0.85);
    pose.updateMatrix();
    mesh.setMatrixAt(n, pose.matrix);
  });
  mesh.userData.owned = true;
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
}
