import {tourSky} from "./tour-sky.js?v=1";
import { racingLines } from "./racing-lines.js?v=7";
import { plantValley } from "./valley.js?v=2";
// One instanced batch per geometry per district. Coordinates follow the physical road bank.
export function dress(T, scene, samples, event, id, car, quality, gaps = [], ground, at, bends = []) {
  const color = { boost: 0x56ffa9, grip: 0xffca36, dirt: 0xc17641, ice: 0x7cd6ff, cut: 0xff3765 };
  const skyline = id === "skyline-gauntlet" || event?.tier === 3,
    coast = id === "harbor-run",
    accent = skyline ? 0xff3984 : coast ? 0xff8131 : 0xffbc32;
  const cube = new T.BoxGeometry(),
    rock = ridge(T),
    stone = new T.MeshStandardMaterial({ flatShading: true, vertexColors: true }),
    mat = new T.MeshStandardMaterial({ roughness: 0.74, flatShading: true }),
    lit = new T.MeshBasicMaterial({ toneMapped: false });
  const dummy = new T.Object3D(),
    batches = new Map(),
    districts = [];
  function part(geo, x, y, z, w, h, d, c, glow = false, r = null) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, 0, 0);
    if (r) dummy.quaternion.copy(r);
    dummy.updateMatrix();
    const key = glow ? lit : geo;
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push([dummy.matrix.clone(), c]);
  }
  function flush() {
    for (const [key, arr] of batches) {
      const mesh = new T.InstancedMesh(
        key === lit ? cube : key,
        key === lit ? lit : key === rock ? stone : mat,
        arr.length,
      );
      arr.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, new T.Color(c));
      });
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      scene.add(mesh);
      districts.push(mesh);
    }
    batches.clear();
  }
  const vec = (a) => new T.Vector3(a.x, a.y, a.z);
  let remaining = 0,
    dist = 0,
    next = 220;
  const lines = racingLines(event, samples, at);
  for (let i = 1; i < samples.length - 1; i++) {
    const a = samples[i],
      p = vec(a),
      f = vec(samples[i + 1]).sub(p),
      len = f.length();
    f.normalize();
    remaining -= len;
    dist += len;
    if (gaps.some((g) => i > g.start && i < g.end)) continue;
    if (remaining > 0 || len > 6) continue;
    remaining = 3.2;
    const side = vec(a.left).sub(vec(a.right)).normalize(),
      up = side.clone().cross(f).normalize();
    if (a.phase !== "loop" && up.y < 0) {
      side.negate();
      up.negate();
    }
    const rot = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(f, up, side));
    if (!a.phase && !a.wall && !a.jump && event && event.tier > 0 && i > 30 && i < samples.length - 15) {
      const arch = dist % 350 < 4,
        tunnel = event.tier >= 2 && dist % 650 > 390 && dist % 650 < 495;
      if (arch || tunnel) {
        const width = a.width + 4;
        for (const sign of [-1, 1]) {
          const v = p
            .clone()
            .addScaledVector(side, (sign * width) / 2)
            .addScaledVector(up, 4.5);
          part(cube, v.x, v.y, v.z, tunnel ? 2.94 : 0.85, 10, 0.68, 0x27394e, false, rot);
        }
        const v = p.clone().addScaledVector(up, 9);
        part(cube, v.x, v.y, v.z, tunnel ? 2.94 : 1.15, 0.9, width + 1, 0x344657, false, rot);
        if (arch || dist % 14 < 4) {
          v.addScaledVector(up, -0.5);
          part(cube, v.x, v.y, v.z, 0.6, 0.12, width - 1, accent, true, rot);
        }
      }
    }
    const strip = (s, h, w, d, c, glow) => {
      const v = p.clone().addScaledVector(side, s).addScaledVector(up, h);
      part(cube, v.x, v.y, v.z, d, 0.065, w, c, glow, rot);
    };
    // Red and white curbs continue beyond the last guardrail.
    const bend = bends.find(b => i >= b.start - 32 && i <= b.end);
    if (bend) {
      for (const sign of [-1, 1]) {
        const edge = sign * (a.width / 2 - .55);
        strip(edge, .1, .95, 3.25, dist % 12 < 6 ? 0xff253c : 0xfff6dc, true);
        if (i < bend.start && dist % 12 < 4) strip(edge, 1.45, .32, .8, 0xff253c, true);
      }
    }
    // Paired amber runway bars mark launch, green bars mark the far deck.
    const span = gaps.find((g) => i >= g.start - 13 && i <= g.end + 10);
    if (span) {
      const takeoff = i <= span.start;
      for (const sign of [-1, 1]) {
        strip(sign * (a.width / 2 - 2), 0.11, 1.1, 2.15, takeoff ? 0xff9126 : 0x33ffbf, true);
        if (Math.abs(i - (takeoff ? span.start : span.end)) < 2)
          strip(sign * (a.width / 2 + 0.3), 1.85, 0.35, 0.4, takeoff ? 0xff9126 : 0x33ffbf, true);
      }
    }
    for (const sign of [-1, 1]) {
      if (!bend && Math.floor(dist) % 24 < 3) strip(sign * (a.width / 2 - 0.15), 0.74, 0.12, 2, accent, true);
    }
    const paint = lines.paint(i);
    if (paint)
      for (const sign of [-1, 1]) {
        if (!paint[sign < 0 ? 0 : 1]) continue;
        const width = a.width / 2 - 1.8;
        strip(sign * (width / 2 + 0.35), 0.14, width, 1.8, color[paint[sign < 0 ? 0 : 1]], true);
      }
    if (dist > next) {
      flush();
      next += 220;
    }
  }
  flush();
  if (event) plantValley(T, scene, samples, event, ground, quality);
  const n = event ? 0 : quality === "low" ? 30 : 74;
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n,
      u = (1 + Math.sin(i * 731)) / 2,
      x = Math.cos(a) * (coast ? 890 : skyline ? 1270 : id === "summit-circuit" ? 870 : 280);
    const z = Math.sin(a) * (coast ? 650 : skyline ? 785 : id === "summit-circuit" ? 600 : 275);
    if (skyline) {
      const height = 40 + 145 * u;
      part(cube, x, height / 2, z, 24, height, 24, 0x18304f);
      part(cube, x, height, z, 24.5, 1.8, 24.5, i % 2 ? accent : 0x39f8fe, true);
      for (let k = 6; k < height; k += 7) part(cube, x, k, z, 24.2, 0.8, 24.2, 0x6684cc, true);
    } else if (coast) {
      // Alternating dockyards and headlands leave open water between them.
      if (i % 7 < 3) {
        const h = 58 + u * 118;
        part(rock, x, h * 0.16, z, 113, h, 88, 0x93af93);
      } else {
        const h = 18 + u * 24;
        part(cube, x, h / 2, z, 43, h, 26, 0x405670);
        part(cube, x, h + 1.5, z, 44, 3, 27, accent);
        if (i % 3 === 0) {
          part(cube, x, h + 28, z, 7, 56, 7, 0xc5c3ab);
          part(cube, x, h + 48, z, 7.5, 7, 7.5, 0xc83926);
          part(cube, x, h + 57, z, 3, 2, 3, 0xff5031, true);
        }
      }
    } else {
      const h = 90 + 100 * u,
        r = 55 + 27 * u;
      part(
        rock,
        x,
        h * 0.28,
        z,
        r,
        h,
        r,
        [0xcedde4, 0xaccbdc, 0xfef5ee][i % 3],
        false,
        new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), i * 1.7),
      );
    }
  }
  flush();
  const sun = new T.HemisphereLight(skyline ? 0x939bff : 0xfff6e1, 0x60769c, skyline ? 0.7 : 1.04);
  scene.add(sun);
  if (skyline) {
    scene.traverse((m) => {
      const u = m.material?.uniforms;
      if (u?.top && u?.horizon && u?.ground) {
        u.top.value.set(0x090b25);
        u.horizon.value.set(0x513769);
        u.ground.value.set(0x192035);
      }
    });
    scene.fog = new T.FogExp2(0x394671, 0.00145);
    scene.background = new T.Color(0x172044);
  }
  if(event)tourSky(T,scene,event);
  const light = new T.Mesh(
    new T.BoxGeometry(0.11, 0.14, 0.46),
    new T.MeshBasicMaterial({ color: 0xff2332, toneMapped: false }),
  );
  light.position.set(-1.87, 0.12, 0);
  car.add(light);
  let last = 0;
  return {
    surface: lines.surface,
    step(p, braking) {
      light.visible = braking;
      if (performance.now() - last < 230) return;
      last = performance.now();
      for (const m of districts) {
        const s = m.boundingSphere;
        m.visible = s.center.distanceTo(p) - s.radius < (quality === "low" ? 170 : 390);
      }
    },
  };
}

// Keep the original instance transforms immutable. One low-poly stand-in batch
// replaces the distant cliff and rock sets across all four route quadrants.
export function sceneryRange(T, scene, quality) {
  const clusters = [],
    barriers = [];
  if (quality === "high")
    scene.traverse((m) => {
      if (m.isMesh && m.name.startsWith("concrete_road_barrier")) {
        m.updateWorldMatrix(true, false);
        barriers.push([m, m.getWorldPosition(new T.Vector3())]);
      }
    });
  scene.traverse((m) => {
    if (!m.userData.landscapeAssetShadowRole) return;
    const transforms = [];
    m.geometry.computeBoundingBox();
    const box = m.geometry.boundingBox;
    for (let i = 0; i < m.count; i++) {
      const matrix = new T.Matrix4();
      m.getMatrixAt(i, matrix);
      const center = box.getCenter(new T.Vector3()).applyMatrix4(matrix);
      const proxyMatrix = new T.Matrix4().compose(
        center,
        new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(matrix)),
        box.getSize(new T.Vector3()).multiplyScalar(0.55 * matrix.getMaxScaleOnAxis()),
      );
      transforms.push({ matrix, center, proxyMatrix });
    }
    m.computeBoundingSphere();
    clusters.push({ m, transforms });
  });
  const proxy = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshStandardMaterial({ color: 0x696b61, flatShading: true }),
    clusters.reduce((n, c) => n + c.transforms.length, 0),
  );
  proxy.frustumCulled = false;
  scene.add(proxy);
  let prior = new T.Vector3(1e5, 0, 0);
  return (pos) => {
    if (prior.distanceToSquared(pos) < 64) return;
    prior.copy(pos);
    let distant = 0;
    for (const [mesh, p] of barriers) mesh.visible = pos.distanceTo(p) < 85;
    for (const { m, transforms } of clusters) {
      let close = 0;
      for (const { matrix, center, proxyMatrix } of transforms) {
        const d = pos.distanceTo(center);
        if (d < (quality === "high" ? 95 : 60)) m.setMatrixAt(close++, matrix);
        else if (d < 400) proxy.setMatrixAt(distant++, proxyMatrix);
      }
      m.count = close;
      m.visible = !!close;
      m.instanceMatrix.needsUpdate = true;
    }
    proxy.count = distant;
    proxy.visible = !!distant;
    proxy.instanceMatrix.needsUpdate = true;
  };
}

export function detailCar(T, car, wheels, paint, number) {
  if (!wheels.length) return;
  const tyre = new T.MeshStandardMaterial({ color: 0x171d24, roughness: 0.93 });
  const alloy = new T.MeshStandardMaterial({ color: 0xadbacb, metalness: 0.78, roughness: 0.26 });
  const ring = new T.TorusGeometry(0.257, 0.021, 6, 32),
    tread = new T.TorusGeometry(0.411, 0.011, 5, 36);
  const rim = new T.CylinderGeometry(0.18, 0.18, 0.025, 24);
  rim.rotateX(Math.PI / 2);
  const spoke = new T.BoxGeometry(0.48, 0.036, 0.027);
  for (const [i, w] of wheels.entries()) {
    const side = i % 2 ? -1 : 1;
    const hub = new T.Group();
    hub.position.z = side * 0.235;
    w.roll.add(hub);
    hub.add(new T.Mesh(ring, alloy), new T.Mesh(rim, tyre));
    for (let j = 0; j < 3; j++) {
      const bar = new T.Mesh(spoke, alloy);
      bar.rotation.z = (Math.PI * j) / 3;
      hub.add(bar);
    }
    for (const offset of [-0.1, 0, 0.1]) {
      const band = new T.Mesh(tread, tyre);
      band.position.z = offset;
      w.roll.add(band);
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#101821";
  ctx.fillRect(0, 0, 384, 64);
  ctx.fillStyle = paint.primary;
  ctx.fillRect(0, 0, 70, 64);
  ctx.fillRect(314, 0, 70, 64);
  ctx.fillStyle = "white";
  ctx.font = "italic 1000 48px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("APEX  " + String(number).padStart(2, "0"), 192, 49);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  const aero = new T.Mesh(new T.BoxGeometry(0.12, 0.24, 1.88), new T.MeshBasicMaterial({ map: texture }));
  aero.position.set(-2.08, 0.44, 0);
  car.add(aero);
  for (const sign of [-1, 1]) {
    const strut = new T.Mesh(new T.BoxGeometry(0.16, 0.53, 0.055), tyre);
    strut.position.set(-2, 0.14, sign * 0.51);
    strut.rotation.z = 0.18;
    car.add(strut);
  }
}

// Rock and snow share vertices at a ragged snow line. Keep the same silhouette
// from each side of the course and let directional light pick out the facets.
function ridge(T) {
  const positions = [],
    colors = [],
    outline = [],
    facets = 19;
  const noise = (i, k) => Math.sin(31 * i + 13 * k) * 0.12 + Math.sin(7 * i + 23 * k) * 0.085;
  for (let k = 0; k < 5; k++) {
    const ring = [];
    for (let i = 0; i < facets; i++) {
      const a = (i * Math.PI * 2) / facets,
        r = [1.06, 0.82, 0.46, 0.235, 0][k] * (1 + noise(i, 1) + noise(i, k));
      const y = [-0.5, -0.17, 0.13, 0.295, 0.5][k] + (k === 4 ? 0 : noise(i, k) * 0.45);
      ring.push([r * Math.cos(a) + 0.22 * y, y, r * Math.sin(a) - 0.19 * y]);
    }
    outline.push(ring);
  }
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < facets; i++) {
      const j = (i + 1) % facets,
        a = outline[k],
        b = outline[k + 1],
        c = k === 3 ? [0.88, 0.95, 1] : [0.133 + k * 0.029, 0.21 + k * 0.024, 0.25 + k * 0.043];
      const points = [a[i], b[i], a[j]];
      if (k !== 3) points.push(a[j], b[i], b[j]);
      for (const v of points) {
        positions.push(...v);
        colors.push(...c);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
