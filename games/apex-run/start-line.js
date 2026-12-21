// Local +X is down the track. The lights face the driver on the grid.
export function startLine(T, scene, samples, spawn, pose) {
  const gate = new T.Group();
  let i = spawn;
  const origin = new T.Vector3().copy(samples[spawn]);
  while (origin.distanceTo(samples[i]) < 12) i++;
  const sample = samples[i],
    w = sample.width + 1.6;
  gate.position.copy(sample);
  gate.quaternion.copy(pose(sample, 0).rotation);
  gate.userData.cameraBounds = { halfWidth: w / 2, height: 6.4, thickness: 1 };
  const material = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
  const black = material(0x091321),
    cyan = material(0x38edff),
    steel = material(0x263c53);
  const box = (x, y, z, d, h, b, m) => {
    const part = new T.Mesh(new T.BoxGeometry(d, h, b), m);
    part.position.set(x, y, z);
    gate.add(part);
  };
  box(0, 6, 0, 1.35, 2, w + 1.4, black);
  box(0, 7, 0, 1.4, 0.12, w + 1.4, cyan);
  for (const s of [-1, 1]) {
    box(0, 2.5, (s * w) / 2, 1.35, 5, 1.4, steel);
    box(-0.7, 2.5, (s * w) / 2, 0.1, 5, 0.26, cyan);
    box(0, 0.6, (s * w) / 2, 2, 1.2, 1.6, black);
  }
  function print(width, height, paint) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    paint(c.getContext("2d"));
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return new T.MeshBasicMaterial({ map, toneMapped: false });
  }
  const banner = print(2048, 192, (g) => {
    g.fillStyle = "#091321";
    g.fillRect(0, 0, 2048, 192);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.font = "italic 1000 158px system-ui";
    g.fillText("START", 1024, 151);
    for (const side of [-1, 1])
      for (let k = 0; k < 6; k++) {
        const x = 1024 + side * (420 + k * 93);
        g.fillStyle = k < 3 ? "#40efff" : "#236075";
        g.beginPath();
        g.moveTo(x, 22);
        g.lineTo(x - 60 * side, 96);
        g.lineTo(x, 170);
        g.lineTo(x + 54 * side, 170);
        g.lineTo(x - 6 * side, 96);
        g.lineTo(x + 54 * side, 22);
        g.fill();
      }
  });
  const face = new T.Mesh(new T.PlaneGeometry(Math.min(w, 22), 1.92), banner);
  face.rotation.y = -Math.PI / 2;
  face.position.set(-0.7, 6, 0);
  gate.add(face);
  const lamps = [];
  box(0, 4.54, 0, 1, 1, 6, black);
  for (let k = -1; k <= 1; k++) {
    const lamp = material(0x3b2631);
    lamps.push(lamp);
    box(-0.54, 4.54, k * 1.9, 0.12, 0.64, 1.57, lamp);
  }
  const tiles = print(1024, 64, (g) => {
    for (let u = 0; u < 32; u++)
      for (let v = 0; v < 2; v++) {
        g.fillStyle = (u + v) % 2 ? "#101623" : "#ffffff";
        g.fillRect(u * 32, v * 32, 32, 32);
      }
  });
  const stripe = new T.Mesh(new T.PlaneGeometry(w - 2, 1.25), tiles);
  stripe.rotation.x = -Math.PI / 2;
  stripe.rotateZ(Math.PI / 2);
  stripe.position.y = 0.105;
  gate.add(stripe);
  scene.add(gate);
  return {
    gate,
    signal(race) {
      const go = race.state === "racing";
      lamps.forEach((lamp, i) =>
        lamp.color.setHex(
          go ? 0x44ff82 : race.state === "countdown" && race.countdown <= 3 - i ? 0xff2638 : 0x382637,
        ),
      );
    },
  };
}
