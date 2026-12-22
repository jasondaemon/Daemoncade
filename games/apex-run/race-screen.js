// Only the driver document owns these controls. Keep room standings, exit and
// the Home Screen wrapper in the fullscreen document across heat changes.
(() => {
  if (!new URLSearchParams(location.search).has("track")) return;
  const game = document.querySelector("#game");
  const touch = matchMedia("(pointer: coarse)");
  let host = window;
  while (host.frameElement?.matches("#world, #app-game")) host = host.parent;
  const doc = host.document;
  const root = doc.documentElement;
  const current = () => doc.fullscreenElement || doc.webkitFullscreenElement;
  const notice = document.querySelector("#screen-notice");
  const buttons = game.querySelectorAll("[data-fullscreen]");
  const orientation = host.screen.orientation;
  let timer;
  function explain() {
    notice.hidden = false;
    notice.textContent = "Fullscreen unavailable. Rotate sideways or use Share → Add to Home Screen.";
    clearTimeout(timer);
    timer = setTimeout(() => (notice.hidden = true), 5500);
  }
  async function landscape() {
    if (!touch.matches) return;
    try {
      await orientation?.lock?.("landscape");
    } catch {
      // The portrait curtain remains active wherever a lock is denied.
    }
  }
  function sync() {
    const active = !!current();
    const label = active ? "Exit fullscreen" : "Fullscreen";
    for (const button of buttons) {
      button.title = label;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(active));
      if (!button.classList.contains("expand")) button.textContent = label;
    }
    if (active) {
      notice.hidden = true;
      landscape();
    }
  }
  async function toggle() {
    try {
      if (current()) {
        await (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
      } else {
        const enter = root.requestFullscreen || root.webkitRequestFullscreen;
        if (!enter || (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled) === false) return explain();
        await enter.call(root);
      }
    } catch {
      explain();
    }
  }
  for (const button of buttons) button.addEventListener("click", toggle);
  for (const type of ["fullscreenchange", "webkitfullscreenchange"]) {
    doc.addEventListener(type, sync);
    if (doc !== document) {
      window.addEventListener("pagehide", () => doc.removeEventListener(type, sync));
      window.addEventListener("pageshow", () => doc.addEventListener(type, sync));
    }
  }
  sync();
  if (!current()) landscape();
  for (const id of ["start-race", "start-practice", "resume", "again"]) {
    document.getElementById(id).addEventListener("click", landscape);
  }

  // Safari can start a native pinch with one finger on the HUD and the
  // other on a pedal. Keep native zoom and scrolling available in menus.
  function driving() {
    return (
      !document.body.matches(".ready, .finished") &&
      document.getElementById("loading").hidden &&
      document.getElementById("pause-card").hidden
    );
  }
  function guard(event) {
    if (event.cancelable && driving() && (!event.touches || event.touches.length > 1)) event.preventDefault();
  }
  for (const type of ["gesturestart", "gesturechange", "touchstart", "touchmove"])
    game.addEventListener(type, guard, { capture: true, passive: false });
})();
