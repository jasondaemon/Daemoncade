export function inputs(keys, reset, recover, pause, audio) {
  const pads = document.querySelector("#pads"),
    pointers = new Map(),
    held = new Set();
  function release(e) {
    pointers.delete(e.pointerId);
    if (![...pointers.values()].includes(e.target.dataset.key)) e.target.classList.remove("held");
  }
  function clear() {
    pads.querySelectorAll(".held").forEach((b) => b.classList.remove("held"));
    pointers.clear();
    held.clear();
    keys.clear();
  }
  pads.addEventListener("pointerdown", (e) => {
    const key = e.target.dataset.key;
    if (!key) return;
    e.preventDefault();
    audio();
    e.target.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, key);
    e.target.classList.add("held");
  });
  for (const type of ["lostpointercapture", "pointerup", "pointercancel"])
    pads.addEventListener(type, release);
  for (const type of ["playcancel", "blur", "pagehide", "orientationchange", "resize", "visibilitychange"])
    window.addEventListener(type, clear, true);
  const portrait = matchMedia("(pointer:coarse) and (orientation:portrait)");
  portrait.onchange = () => {
    clear();
    if (portrait.matches) pause();
  };
  let auto = false,
    tilt = false,
    angle = 0,
    prior = [];
  const actions = document.createElement("div");
  document.querySelector("#pause-card").append(actions);
  function option(text, click) {
    const b = document.createElement("button");
    b.className = "driveLink";
    b.type = "button";
    b.textContent = text;
    b.onclick = () => click(b);
    actions.append(b);
  }
  option("Auto gas · off", (b) => {
    auto = !auto;
    b.textContent = "Auto gas · " + (auto ? "on" : "off");
  });
  if (window.DeviceOrientationEvent)
    option("Tilt · off", async (b) => {
      try {
        if (
          !tilt &&
          DeviceOrientationEvent.requestPermission &&
          (await DeviceOrientationEvent.requestPermission()) !== "granted"
        )
          throw Error();
        tilt = !tilt;
        b.textContent = "Tilt · " + (tilt ? "on" : "off");
      } catch {
        b.textContent = "Tilt unavailable";
      }
    });
  window.addEventListener("deviceorientation", (e) => {
    angle =
      (e.beta || 0) *
      ((screen.orientation?.angle ?? window.orientation) === 270 || window.orientation === -90 ? -1 : 1);
  });
  return {
    option,
    has: (key) => keys.has(key) || held.has(key),
    poll(active) {
      held.clear();
      if (!active) return;
      for (const key of pointers.values()) held.add(key);
      const pad = navigator.getGamepads?.()[0],
        button = (i) => pad?.buttons[i]?.pressed;
      const axis = tilt ? angle / 18 : pad?.axes[0] || 0;
      if (axis < -0.22 || button(14)) held.add("KeyA");
      if (axis > 0.22 || button(15)) held.add("KeyD");
      if (button(6) || button(1)) held.add("KeyS");
      if (
        button(7) ||
        button(0) ||
        (auto && !held.has("KeyS") && !keys.has("KeyS") && !keys.has("ArrowDown"))
      )
        held.add("KeyW");
      if (button(2)) held.add("Space");
      for (const [i, fn] of [
        [3, reset],
        [4, recover],
        [9, pause],
      ]) {
        if (button(i) && !prior[i]) fn();
        prior[i] = button(i);
      }
    },
  };
}

// Partition static indexed meshes without copying their vertex buffers.
export function cameraCells(T, meshes) {
  const cells = new Map(),
    size = 45;
  for (const m of meshes) {
    if (!m.geometry.index || m.isInstancedMesh || m.geometry.index.count < 750) continue;
    m.updateWorldMatrix(true, false);
    const buckets = new Map(),
      p = new T.Vector3(),
      g = m.geometry,
      idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) {
      const bounds = new T.Box3();
      for (let j = 0; j < 3; j++)
        bounds.expandByPoint(
          p.fromBufferAttribute(g.attributes.position, idx[i + j]).applyMatrix4(m.matrixWorld),
        );
      for (let x = Math.floor(bounds.min.x / size); x <= Math.floor(bounds.max.x / size); x++)
        for (let z = Math.floor(bounds.min.z / size); z <= Math.floor(bounds.max.z / size); z++) {
          const k = x * 10000 + z;
          if (!buckets.has(k)) buckets.set(k, []);
          buckets.get(k).push(idx[i], idx[i + 1], idx[i + 2]);
        }
    }
    for (const [k, ids] of buckets) {
      const part = new T.BufferGeometry();
      part.setAttribute("position", g.attributes.position);
      part.setIndex(ids);
      part.boundingSphere = g.boundingSphere || new T.Sphere(new T.Vector3(), Infinity);
      const proxy = new T.Mesh(part, m.material);
      proxy.matrixWorld.copy(m.matrixWorld);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(proxy);
    }
  }
  const rest = meshes.filter((m) => !m.geometry.index || m.isInstancedMesh || m.geometry.index.count < 750);
  return (a, b) => {
    const list = rest.slice();
    for (let x = Math.floor(Math.min(a.x, b.x) / size); x <= Math.floor(Math.max(a.x, b.x) / size); x++)
      for (let z = Math.floor(Math.min(a.z, b.z) / size); z <= Math.floor(Math.max(a.z, b.z) / size); z++)
        list.push(...(cells.get(x * 10000 + z) || []));
    return list;
  };
}
export function drivers(T, scene, ghost, seat) {
  const cars = new Map();
  return {
    receive(poses, paints) {
      poses.forEach((a, i) => {
        if (i === seat || !a) return;
        if (!cars.has(i)) {
          const model = ghost.clone(true);
          const mat = new T.MeshBasicMaterial({
            color: paints[i],
            transparent: true,
            opacity: 0.56,
            depthWrite: false,
          });
          model.traverse((m) => {
            if (m.isMesh) m.material = mat;
          });
          scene.add(model);
          cars.set(i, { model, p: new T.Vector3(), q: new T.Quaternion() });
        }
        const { model, p, q } = cars.get(i);
        p.fromArray(a);
        q.fromArray(a, 3).normalize();
        if (model.position.distanceTo(p) > 18) {
          model.position.copy(p);
          model.quaternion.copy(q);
        }
      });
    },
    step(dt, pos) {
      const f = 1 - Math.exp(-18 * dt);
      for (const { model, p, q } of cars.values()) {
        model.position.lerp(p, f);
        model.quaternion.slerp(q, f);
        const d = pos.distanceTo(model.position);
        model.visible = d > 2 && d < 260;
      }
    },
  };
}
