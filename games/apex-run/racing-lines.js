// Use the same road cross-sections for the painted lanes and tyre effects.
// A narrow strip down the middle keeps the regular road available.
export function racingLines(event, road, at) {
  if (!event) return { paint: () => null, surface: () => "" };
  const { route, loops, jumps } = event.definition,
    launch = route[2],
    zones = [];
  if (!event.short) {
    for (const [i, k] of jumps.entries()) {
      const first = at(k, 55),
        end = at(k, 80);
      zones.push({ first, end, p: road[at(k, 68)], side: i % 2 ? 1 : -1, landing: true });
    }
    let side = event.tier % 2 ? -1 : 1,
      last = 1;
    for (let k = 5; k < route.length - 2; k++) {
      if (
        event.definition.walls.some((w) => w === k || w + 1 === k) ||
        k - last < 4 ||
        loops.includes(k) ||
        jumps.includes(k)
      )
        continue;
      const first = at(k, 16),
        end = at(k, 50);
      const p = road[(first + end) / 2];
      zones.push({ first, end, p, side });
      last = k;
      side *= -1;
    }
  }
  const opening = (p) => Math.abs(p.x - launch.x) < 18 && Math.abs(p.z - launch.z) < 19 && Math.abs(p.y - launch.y) < 12;
  return {
    paint(i) {
      if (opening(road[i])) return [event.effect, event.effect];
      const zone = zones.find((z) => i >= z.first && i <= z.end);
      const other = zone?.landing ? null : "grip";
      return zone ? (zone.side === 1 ? [other, "boost"] : ["boost", other]) : null;
    },
    surface(p) {
      if (opening(p)) return event.effect;
      for (const { first, end, side, p: center, landing } of zones) {
        if (Math.abs(p.x - center.x) > 68 || Math.abs(p.z - center.z) > 68) continue;
        let closest = Infinity,
          index;
        for (let i = first - 1; i <= end + 1; i++) {
          const a = road[i],
            d = (p.x - a.x) ** 2 + (p.y - a.y) ** 2 + (p.z - a.z) ** 2;
          if (d < closest) {
            closest = d;
            index = i;
          }
        }
        // A banked cross-section can project one sample past a stripe on
        // steep climbs. Check the actual boundary plane at the stripe end.
        if (!Number.isFinite(closest)) continue;
        if (index < first || index > end) {
          const edge = road[index < first ? first : end];
          const beyond = road[index];
          const along = (p.x-edge.x)*(beyond.x-edge.x) + (p.z-edge.z)*(beyond.z-edge.z);
          if (along > .5 * ((beyond.x-edge.x)**2 + (beyond.z-edge.z)**2)) continue;
          index = index < first ? first : end;
        }
        const a = road[index],
          left = a.left;
        const lane =
          (2 * ((p.x - a.x) * (left.x - a.x) + (p.y - a.y) * (left.y - a.y) + (p.z - a.z) * (left.z - a.z))) /
          a.width;
        if (Math.abs(lane) < 0.35 || Math.abs(lane) > a.width / 2 - 1.45 || closest > (a.width / 2) ** 2)
          continue;
        return lane * side > 0 ? "boost" : landing ? "" : "grip";
      }
      return "";
    },
  };
}

// Advance only on fixed physics ticks. A landing bonus lasts through the
// run-out, and a grip lane helps with the bend following the painted section.
export function laneBonus(enabled) {
  let remaining = 0,
    current = "";
  function reset() {
    remaining = 0;
    current = "";
  }
  return {
    reset,
    get active() {
      return remaining > 0 ? current : "";
    },
    step(effect, dt) {
      if (!enabled) return effect;
      if (effect === "boost" || effect === "grip") {
        current = effect;
        remaining = effect === "boost" ? 1.05 : 1.6;
      } else if (effect) reset();
      else remaining = Math.max(0, remaining - dt);
      return effect || this.active;
    },
  };
}
