// Both the guide and the checkpoint use the same smoothed flight path.
export function flightArc(points, low, high) {
  const a = points[low], b = points[high];
  const height = Math.min(12, Math.max(5, Math.hypot(b.x-a.x, b.y-a.y, b.z-a.z) * .095));
  const y = points.map((p, i) => {
    if (i <= low || i >= high) return p.y;
    const t = (i - low) / (high - low);
    return Math.max(p.y, a.y + (b.y - a.y) * t + 4 * t * (1 - t) * height);
  });
  const arc = y.slice();
  for (let i = low - 3; i <= high + 3; i++) {
    let sum = 0;
    for (let j = -3; j <= 3; j++) sum += y[i+j] * (4 - Math.abs(j));
    arc[i] = Math.max(points[i].y, sum / 16);
  }
  return arc;
}

// Compile distance-indexed lines once. Only the marked stunts get extra grip.
// The driver carries entry speed and lane position, and can steer across the line.
export function stuntDrive(T, road, gaps, alpine, takeoff) {
  const vec = (p) => new T.Vector3(p.x, p.y, p.z);
  const clamp = T.MathUtils.clamp;
  const lines = [];
  function build(first, last, lip, land) {
    const wall = !!road[first].wall,
      loop = lip == null;
    const points = road.slice(first, last + 1).map(vec);
    const low = lip - first,
      high = land - first;
    if (!loop) {
      const arc = flightArc(points, low, high);
      for (let i = low - 3; i <= high + 3; i++) points[i].y = arc[i];
    }
    let length = 0;
    const frames = points.map((p, i) => {
      const sample = road[first + i];
      if (i) length += p.distanceTo(points[i - 1]);
      const f = points[Math.min(i + 1, points.length - 1)]
        .clone()
        .sub(points[Math.max(i - 1, 0)])
        .normalize();
      const side = vec(sample.left).sub(sample.right).normalize();
      const up = side.clone().cross(f).normalize();
      const q = new T.Quaternion().setFromRotationMatrix(
        new T.Matrix4().makeBasis(f, up, side.crossVectors(f, up)),
      );
      return { p, q, length, width: sample.width, air: p.y - sample.y > 0.16 };
    });
    lines.push({
      frames,
      wall,
      first,
      length,
      loop,
      origin: points[0],
      forward: new T.Vector3(1, 0, 0).applyQuaternion(frames[0].q),
    });
  }
  for (const gap of gaps) build(gap.start - 23, gap.end + 44, gap.start - 7, gap.end + 16);
  if (alpine) build(takeoff - 29, takeoff + 44, takeoff - 5, takeoff + 27);
  for (let i = 0; i < road.length; i++) {
    if (road[i].wall) {
      const start = i;
      while (road[i + 1]?.wall) i++;
      build(start, i);
      continue;
    }
    if (road[i].phase !== "loop") continue;
    const first = i;
    while (road[i + 1]?.phase === "loop") i++;
    build(first - 76, i + 76);
  }
  let run = null;
  const axis = (q, x, y, z) => new T.Vector3(x, y, z).applyQuaternion(q);
  return {
    reset() {
      run = null;
    },
    get active() {
      return !!run;
    },
    get loopMix() {
      return run?.line.loop ? T.MathUtils.smoothstep(Math.min(run.d, run.line.length - run.d), 0, 31) : 0;
    },
    step(body, input, dt, grounded, surface = "") {
      if (!run) {
        if (!grounded) return;
        const p = body.translation();
        for (const line of lines) {
          if (line.origin.distanceToSquared(p) > 225) continue;
          const offset = vec(p).sub(line.origin),
            d = offset.dot(line.forward);
          if (d < 0 || d > 2) continue;
          const { q, width } = line.frames[0],
            side = axis(q, 0, 0, 1),
            lane = offset.dot(side);
          const v = vec(body.linvel()),
            speed = v.dot(line.forward),
            lift = offset.dot(axis(q, 0, 1, 0));
          if (
            speed < (line.wall ? 8 : 23) ||
            lift < 0.25 ||
            lift > 1.6 ||
            Math.abs(lane) > width / 2 - 0.65 ||
            Math.abs(v.dot(side)) > speed * 0.45
          )
            continue;
          run = {
            line,
            d: d - speed * dt,
            speed,
            lane,
            slide: v.dot(side),
            index: 0,
            lift,
            rotation: new T.Quaternion().copy(body.rotation()),
          };
          break;
        }
        if (!run) return;
      }
      const r = run,
        { line, rotation } = r,
        { frames, length, loop } = line;
      const brake = input.reverse || input.handbrake;
      const acceleration = brake ? -19 * (input.handbrake ? 1 : input.braking ?? 1) : input.forward ? (surface === "boost" ? 21 : 6) * (input.throttle ?? 1) : -2;
      const slope = axis(rotation, 1, 0, 0).y;
      r.speed = Math.max(
        line.wall ? 12 : loop ? 30 : 18,
        r.speed +
          (acceleration - 10 * slope - Math.max(0, r.speed - (loop && !line.wall ? 59 : 71)) * 1.8) * dt,
      );
      // The tighter line through a banked corner covers less ground.
      const inside = line.wall
        ? -Math.sign(road[line.first + Math.floor(frames.length / 2)].bank) * r.lane
        : 0;
      const pace = line.wall ? 1 + inside * 0.009 : 1;
      r.d = Math.min(length, r.d + r.speed * dt * pace);
      while (r.index < frames.length - 2 && frames[r.index + 1].length < r.d) r.index++;
      const a = frames[r.index],
        b = frames[r.index + 1],
        t = (r.d - a.length) / (b.length - a.length);
      rotation.slerp(a.q.clone().slerp(b.q, t), T.MathUtils.smoothstep(r.d, 0, 8));
      const side = axis(rotation, 0, 0, 1),
        up = axis(rotation, 0, 1, 0),
        forward = axis(rotation, 1, 0, 0);
      const steer = -(input.steer ?? (Number(!!input.left)-Number(!!input.right)));
      r.slide = T.MathUtils.damp(r.slide, steer * (a.air ? 3 : 6), 7, dt);
      const limit = Math.max(0.5, a.width / 2 - 1.12);
      r.lane = clamp(r.lane + r.slide * dt, -limit, limit);
      if (Math.abs(r.lane) >= limit) r.slide = 0;
      r.lift = T.MathUtils.damp(r.lift, 0.79, 9, dt);
      const p = a.p.clone().lerp(b.p, t).addScaledVector(side, r.lane).addScaledVector(up, r.lift);
      body.setTranslation(p, true);
      body.setRotation(rotation, true);
      body.setLinvel(forward.multiplyScalar(r.speed).addScaledVector(side, r.slide), true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      if (r.d >= length) run = null;
      return !a.air;
    },
  };
}
