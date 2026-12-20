import { RenderPacer } from "./pacing.js?v=perf17";

// Drop shadows and pixel density before reducing frame rate. Count animation
// callbacks, never skipped draws, and never slow the simulation clock.
export function adaptive(renderer, prefs) {
  const pace = new RenderPacer(prefs.fps === 30 ? 30 : 60);
  let prev = 0,
    start = 0,
    frames = 0,
    slow = 0;
  return (now) => {
    if (!start || now < prev || now - prev > 500) {
      start = now;
      frames = slow = 0;
      pace.reset();
    }
    if (prev && now - prev > 23) slow++;
    prev = now;
    frames++;
    if (!prefs.fps && frames >= 90) {
      if (slow > frames * 0.25) {
        if (!renderer.low) renderer.quality(true);
        else if (pace.rate !== 30) pace.setRate(30);
      } else if (slow < 3 && now - start < 1750 && pace.rate !== 60) pace.setRate(60);
      slow = frames = 0;
      start = now;
    }
    return pace.take(now);
  };
}
