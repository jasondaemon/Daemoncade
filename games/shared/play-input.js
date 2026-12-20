// Only game surfaces own gestures. Do not intercept navigation, keyboard
// activation, text selection in fields, or long-press saving in the gallery.
(() => {
  const controls = "[data-play], button, summary, [role=button]";
  const surfaces = document.querySelectorAll("[data-play]");
  for (const type of ["contextmenu", "dragstart", "selectstart"]) {
    document.addEventListener(
      type,
      (event) => {
        const target = event.target;
        if (!target.closest?.(controls) || target.closest("a, input, textarea, select, [contenteditable]"))
          return;
        event.preventDefault();
      },
      true,
    );
  }

  for (const surface of surfaces) {
    const board = surface.dataset.play === "board";
    let touch, previous;
    function interrupt() {
      if (touch) touch.cancelled = true;
      previous = null;
      surface.dispatchEvent(new Event("playcancel"));
    }
    window.addEventListener("blur", interrupt);
    window.addEventListener("pagehide", interrupt);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) interrupt();
    });
    window.addEventListener("orientationchange", interrupt);
    if (!board && surface.dataset.play !== "map") continue;

    // Native scrolling, a pinch or a cancelled drag must not turn into a
    // synthetic square click. Drag games commit separately on pointerup.
    surface.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType !== "touch") {
          touch = previous = null;
          return;
        }
        if (!event.isPrimary) {
          touch ??= { id: event.pointerId };
          interrupt();
          return;
        }
        touch = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
      },
      true,
    );
    function track(event) {
      if (event.pointerId !== touch?.id) return;
      if (Math.hypot(event.clientX - touch.x, event.clientY - touch.y) > 12) touch.cancelled = true;
    }
    surface.addEventListener("pointermove", track, true);
    surface.addEventListener("pointerup", track, true);
    surface.addEventListener("pointercancel", interrupt, true);
    surface.addEventListener(
      "click",
      (event) => {
        if (!event.detail || (event.pointerType && event.pointerType !== "touch")) return;
        if (!touch) return;
        const tap = touch;
        if (!tap.cancelled) touch = null;
        // A second tap on the identical spot can otherwise drop the next
        // player's disc in pass-and-play. Meddle confirmations use pointerup.
        // A falling disc can move under the finger between taps.
        const column = event.target.closest("[data-column]")?.dataset.column;
        if (
          tap.cancelled ||
          (column !== undefined &&
            previous?.column === column &&
            !document.body.classList.contains("online") &&
            document.getElementById("mode")?.value === "local" &&
            tap.time - previous.time < 260 &&
            Math.hypot(tap.x - previous.x, tap.y - previous.y) < 12)
        ) {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        previous = { ...tap, column };
      },
      true,
    );
  }
})();
