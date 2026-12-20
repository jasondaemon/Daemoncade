import * as T from "../vendor/three/three.module.min.js";
import { trackPoint } from "./world-track.js?v=39";

// One instanced batch for seating, spectators, bridge, tunnel liner and lights.
export function landmarks(group, track, route) {
  const boxes = [],
    pose = new T.Object3D();
  function box(s, x, y, w, h, d, color) {
    const p = trackPoint(track, s, x);
    pose.position.set(p.x, y, p.y);
    pose.rotation.y = -p.heading;
    pose.scale.set(d, h, w);
    pose.updateMatrix();
    boxes.push([pose.matrix.clone(), color]);
  }
  const dark = 0x202838,
    cream = 0xe9e5ce,
    red = 0xff4a28;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const s = 12 + i * 5;
      for (let j = 0; j < 4; j++) {
        const x = (13 + j) * side,
          y = 1 + j * 0.68;
        box(s, x, y / 2, 1.15, y, 5.1, dark);
        for (let k = 0; k < 6; k++) {
          const at = s + k * 0.78 - 2;
          box(
            at,
            x,
            y + 0.3,
            0.42,
            0.6,
            0.46,
            [red, cream, 0x0b97cb, 0xf6ae32, 0x503067][(i * 3 + j * 7 + k) % 5],
          );
          box(at, x, y + 0.74, 0.28, 0.3, 0.28, (i + j + k) % 2 ? 0x875036 : 0xe4b085);
        }
      }
      box(s, side * 16.7, 3, 0.28, 6, 0.25, dark);
      box(s, side * 14.5, 6, 5.6, 0.25, 5.1, cream);
      box(s, side * 11.7, 5.8, 0.16, 0.45, 5.1, red);
    }
  }
  const bridge = route.length * 0.68;
  for (const side of [-1, 1]) box(bridge, side * 11, 7, 1, 14, 5, dark);
  box(bridge, 0, 14, 35, 1, 6, dark);
  box(bridge, 0, 15, 35, 1, 6, cream);
  const sign = document.createElement("canvas");
  sign.width = 1024;
  sign.height = 96;
  const ctx = sign.getContext("2d");
  ctx.fillStyle = "#101925";
  ctx.fillRect(0, 0, 1024, 96);
  ctx.fillStyle = "#ff512e";
  for (let i = 0; i < 16; i++) ctx.fillRect((i % 8) * 26 + (i < 8 ? 0 : 814), 0, 14, 96);
  ctx.fillStyle = "#fff6da";
  ctx.textAlign = "center";
  ctx.font = "italic 1000 74px system-ui";
  ctx.fillText("DAEMONCADE", 512, 75);
  const map = new T.CanvasTexture(sign);
  map.colorSpace = T.SRGBColorSpace;
  const banner = new T.Mesh(new T.PlaneGeometry(21, 2), new T.MeshBasicMaterial({ map }));
  const p = trackPoint(track, bridge - 3.1);
  banner.position.set(p.x, 14.5, p.y);
  banner.rotation.y = -p.heading - Math.PI / 2;
  banner.userData.owned = banner.userData.ownedTexture = true;
  group.add(banner);
  if (["mountain", "city"].includes(route.environment)) {
    for (let i = 0; i < 24; i++) {
      const s = route.length * 0.36 + i * 4;
      for (const side of [-1, 1]) {
        box(s, side * 11.8, 7.5, 1, 15, 5.3, dark);
        box(s, side * 11.24, 2, 0.2, 0.4, 5, i % 2 ? red : cream);
        box(s, side * 10.95, 5, 0.4, 0.3, 2.8, 0xffedaa);
      }
      box(s, 0, 15, 24, 0.6, 5.3, dark);
    }
  }
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshLambertMaterial(), boxes.length);
  boxes.forEach(([m, c], i) => {
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, new T.Color(c));
  });
  mesh.userData.owned = true;
  group.add(mesh);
}
export function climate(scene, weather) {
  const colors = {
    night: [0x08132f, 0x414779, 0x889cfa, 0.55, 0.83],
    sunset: [0x644591, 0xff9763, 0xff9961, 2.45, 1.18],
    rain: [0x44546b, 0x97abbc, 0xc6deff, 1.12, 1.1],
  }[weather];
  if (!colors) return;
  const [sky, haze, sun, power, fill] = colors;
  const u = scene.backdrop.material.uniforms;
  if (u?.sky?.value?.isColor) {
    u.sky.value.set(sky);
    u.haze.value.set(haze);
    u.ridge.value.lerp(u.sky.value, 0.6);
    u.cloudTone.value.set(weather === "night" ? 0x202c50 : weather === "rain" ? 0xb2bcc4 : 0xffc59a);
  }
  scene.scene.fog.color.set(haze);
  scene.scene.fog.far = weather === "rain" ? 315 : 590;
  scene.scene.fog.near = weather === "rain" ? 45 : 110;
  scene.sun.color.set(sun);
  scene.sun.intensity = power;
  scene.ambientLight.intensity = fill;
  if (weather === "rain") {
    const coords = [];
    for (let i = 0; i < 340; i++) {
      const x = Math.random() * 48 - 24,
        y = Math.random() * 24,
        z = Math.random() * 48 - 24;
      coords.push(x, y, z, x - 0.08, y + 0.65, z);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
    const drops = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({ color: 0xb9d9ff, opacity: 0.34, transparent: true, depthWrite: false }),
    );
    drops.userData.owned = true;
    scene.static.add(drops);
    return drops;
  }
}
