import * as THREE from "../vendor/three/three.module.min.js";
import { relief, scatter } from "./landscape.js?v=54";
import { detailSurface } from "./surfaces.js?v=39";
export function canyonBounds(track) {
  if (track.route.name !== "Canyon Run") return null;
  const xs = track.points.map((p) => p.x),
    zs = track.points.map((p) => p.y);
  return {
    edge: Math.max(...xs) + 19,
    far: Math.max(...xs) + 319,
    start: Math.min(...zs) - 1500,
    end: Math.max(...zs) + 1500,
  };
}
export function inCanyon(c, x, z, r = 0) {
  return !!c && x + r > c.edge && x - r < c.far + 80 && z + r > c.start && z - r < c.end;
}
export function canyonTerrain(track, color) {
  const c = canyonBounds(track),
    shape = new THREE.Shape();
  shape.moveTo(-3000, -3000);
  shape.lineTo(3000, -3000);
  shape.lineTo(3000, 3000);
  shape.lineTo(-3000, 3000);
  shape.closePath();
  const rim = (side, z) =>
    side
      ? c.far + Math.sin(z * 0.006) * 65 + Math.sin(z * 0.017) * 12 + Math.sin(z * 0.09) * 6
      : c.edge + Math.sin(z * 0.008) ** 2 * 14;
  const samples = [];
  for (let z = c.start; z < c.end; z += 12) samples.push(z);
  samples.push(c.end);
  const hole = new THREE.Path();
  hole.moveTo(rim(0, c.start), -c.start);
  for (const z of samples) hole.lineTo(rim(1, z), -z);
  for (const z of [...samples].reverse()) hole.lineTo(rim(0, z), -z);
  hole.closePath();
  shape.holes.push(hole);
  const group = new THREE.Group();
  const land = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshLambertMaterial({ color }));
  land.rotation.x = -Math.PI / 2;
  land.position.y = -0.12;
  land.userData.owned = true;
  land.receiveShadow = true;
  group.add(land);
  // Reuse the exact sampled outline for the lip. Alternating steep faces,
  // talus and undercuts continue down to a meandering river.
  const strata = [
    [0, 0],
    [-2, 1, 0xf0ae68],
    [-5, 0.6, 0xae5435],
    [-9, 2, 0xc3653e],
    [-10, 4, 0xf4b574],
    [-21, 6, 0xae4d2c],
    [-27, 9, 0x953c29],
    [-29, 14, 0xe39861],
    [-34, 16, 0xb3623a],
    [-42, 17, 0x904730],
    [-45, 20, 0xe6a571],
    [-57, 24, 0xad5134],
    [-62, 25, 0x733427],
    [-65, 29, 0xd58352],
    [-82, 33, 0x854333],
    [-99, 47, 0xb07851],
  ];
  function strip(name, vertices, colors) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    );
    mesh.name = name;
    mesh.userData.owned = true;
    mesh.userData.surface = true;
    group.add(mesh);
  }
  for (const side of [0, 1]) {
    const vertices = [],
      colors = [];
    const wall = (j, z) => {
      const [y, setback] = strata[j],
        wave = Math.sin(0.021 * z) + 0.4 * Math.sin(0.08 * z);
      const depth = setback * (1 + 0.15 * wave) + Math.min(j, 4) * Math.sin(z * 0.145) * 0.65;
      return [rim(side, z) + (side ? -1 : 1) * depth, y - 0.12 + Math.min(j, 5) * wave * 0.36, z];
    };
    for (let j = 1; j < strata.length; j++)
      for (let i = 1; i < samples.length; i++) {
        const z = samples[i - 1],
          next = samples[i];
        const a = wall(j - 1, z),
          b = wall(j - 1, next),
          d = wall(j, z),
          e = wall(j, next);
        vertices.push(...a, ...b, ...d, ...b, ...e, ...d);
        const tint = new THREE.Color(strata[j][2]).multiplyScalar(
          0.86 + 0.12 * Math.sin(i * 2.37) - j * 0.019,
        );
        for (let k = 0; k < 6; k++) colors.push(tint.r, tint.g, tint.b);
      }
    strip("Canyon strata", vertices, colors);
  }
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(c.far - c.edge + 160, c.end - c.start),
    new THREE.MeshLambertMaterial({ color: 0x78513b }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set((c.edge + c.far) / 2, -97, (c.start + c.end) / 2);
  floor.userData.owned = true;
  floor.userData.surface = true;
  group.add(floor);
  const water = [],
    tones = [];
  function river(z, offset) {
    return [
      (rim(0, z) + rim(1, z)) / 2 + Math.sin(z * 0.018) * 22 + offset * (1 + 0.17 * Math.cos(z * 0.04)),
      -96.7,
      z,
    ];
  }
  for (const [left, right, color] of [
    [-23, -14, 0xc88e57],
    [-14, -10, 0x589b90],
    [-10, 10, 0x227381],
    [10, 14, 0x589b90],
    [14, 23, 0xd39b65],
  ]) {
    for (let i = 1; i < samples.length; i++) {
      const z = samples[i - 1],
        next = samples[i];
      const a = river(z, left),
        b = river(next, left),
        d = river(z, right),
        e = river(next, right);
      water.push(...a, ...b, ...d, ...b, ...e, ...d);
      const tint = new THREE.Color(color);
      for (let n = 0; n < 6; n++) tones.push(tint.r, tint.g, tint.b);
    }
  }
  strip("Canyon river", water, tones);
  detailSurface(land.material);
  detailSurface(floor.material);
  const towers = [];
  for (let z = c.start + 950; z < c.end - 950; z += 64) {
    const w = 29 + 10 * Math.cos(z * 0.021);
    towers.push({
      x: rim(1, z) + w * 0.62,
      z,
      w,
      h: 56 + 36 * Math.sin(z * 0.027),
      d: w * 1.3,
      angle: z * 0.032,
    });
  }
  scatter(group, "Far rim spires", relief(false, 3), towers);
  return group;
}
