# Daemoncade mobile readiness standard

**“Optimize for mobile” means implement and verify the full player experience.**
Apply this standard by default to new games, to every game marked
`mobile_ready: true` in `games/<slug>/game.json`, and whenever mobile support
is requested. Cover every supported mode from first launch through replay.
Use the checks below for solo games, pass-and-play, and private rooms.

## 1. Fit the game to the player

- [ ] Start with a small phone. Use a device-width viewport, dynamic viewport
  units and safe-area insets. Keep controls clear of notches, home indicators,
  browser bars and edge-swipe areas. Respect the launcher's available space.
- [ ] Design portrait and landscape layouts. Keep the playfield, turn or
  objective, essential controls and immediate feedback visible together.
  Move secondary tools into reachable panels. Allow scrolling in help, lobbies
  and long menus. Avoid horizontal page overflow and nested scroll traps.
- [ ] Rotate mid-turn and resize with the keyboard open. Recalculate the canvas,
  camera and hit regions together. Preserve scores, positions, selections and
  completed strokes. Keep the active field, submit action and dismissal reachable.
- [ ] Aim for at least 44 × 44 CSS pixels per primary control with clear spacing.
  For dense boards, enlarge hit regions without overlap, offer zoom or alternate
  selection and test the outermost cells. Keep frequent actions within thumb
  reach and separate them from restart, leave and destructive actions.
- [ ] Use legible text, strong contrast and labeled controls. Aim for 16 CSS
  pixels or larger in text fields. Show selection, ownership and turn through
  text, shapes or icons as well as color. Support reduced motion, visible
  keyboard focus, mouse, pen and touch. Provide an alternative to hover.

## 2. Assign gestures deliberately

Reuse [play-input.css](../games/shared/play-input.css) and
[play-input.js](../games/shared/play-input.js) in the game document where
applicable. A custom engine must deliver equivalent behavior. Mark the
interactive region precisely. Keep text fields and saveable images outside it.

```html
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="stylesheet" href="../shared/play-input.css?v=1">
<script defer src="../shared/play-input.js?v=1"></script>
<div id="board" data-play="board"></div>
```

| Surface | Expected interaction |
| --- | --- |
| Buttons and simple controls | One tap activates once. Use `touch-action: manipulation` to suppress double-tap zoom. |
| `data-play="board"` or `"map"` | Allow vertical scrolling and pinch zoom. Reject swipes that end as clicks. Preserve panning on a `.zoomed` board. |
| Draggable pieces and dots | Reserve the drag on eligible targets before contact. Support tap-to-select where practical. |
| `data-play="draw"` with `.paint` or `data-play="world"` | Reserve gestures for active drawing or camera control with `touch-action: none`. Restore normal interaction for spectators where applicable. |
| Names, guesses, codes, links and saved art | Preserve native editing, paste, selection, sharing and image saving. |

- [ ] Suppress long-press callouts, context menus, text selection and native
  dragging on play surfaces. Keep page zoom available. Avoid global touch
  cancellation, viewport zoom locks and history traps.
- [ ] Contain scroll chaining, pull-to-refresh and swipe navigation where the
  browser permits. OS and browser edge gestures can still win. Make interrupted
  actions safe and support recovery.
- [ ] Use Pointer Events. Track each active pointer by ID, capture drags and
  release them on completion. Ignore stray touches on single-pointer surfaces.
  For simultaneous controls, such as steering and throttle, release each
  independently. Map coordinates through current bounds, scaling and camera.
- [ ] Commit each action once. Avoid duplicate pointer and click handlers.
  Distinguish taps from drags, scrolling and pinching. Guard accidental repeat
  submissions at the action level. Preserve rapid distinct moves, intentional
  double taps, held controls, and keyboard activation.
- [ ] Handle `pointercancel`, lost capture, blur, hidden tabs, page exit and
  rotation. Subscribe to the shared surface's `playcancel` event to clear
  game-specific held inputs, drag previews, timers and pending confirmations.
  Handle resize in the game. Cancel unfinished moves, preserve valid drawing
  samples and verify the next gesture works. The shared helper cannot reset
  engine state on its own.

## 3. Keep play responsive and recoverable

- [ ] Show immediate press, move or pending feedback. Measure startup, input
  response and frame times under the busiest realistic scene on a phone.
  Aim for smooth 60 Hz active animation where feasible. Compare before and
  after on the same workload. Check sustained play and repeated restarts for
  memory growth, accumulating listeners, excess heat and battery drain.
- [ ] Scale rendering cost to the device. Limit excessive canvas resolution,
  avoid layout work in pointer loops, defer optional assets and stop idle
  rendering. Reduce visual effects before compromising input or simulation.
- [ ] Start audio through a player gesture, honor mute, and suspend unnecessary
  sound and rendering in the background. Preserve solo progress and pause
  time-sensitive solo play safely. Resume without a large simulation jump.
- [ ] In shared-device games, make handoff clear. Protect hidden information
  and ensure a second tap cannot play the next person's turn.
- [ ] In online games, test host and guest separately. Cover names, room creation,
  link sharing, code paste, approval, ready, play, result, rematch and leave.
  Test app switching, network interruption, accidental Back and reload. Restore
  the right seat, turn and synchronized state without duplicate actions or
  scores. Follow the [room recovery rules](../tools/rooms/README.md#returning-after-accidental-navigation)
  for the current grace period and explicit exit. Keep private room data out
  of test output. Preserve the room's authority over clocks and pause.

## 4. Verify before marking ready

| Check | Minimum coverage |
| --- | --- |
| Layout | 320 × 568, 390 × 844, 430 × 932 and 768 × 1024 CSS pixels, each in both orientations. Include long names, large scores, dialogs and keyboard. |
| Interactions | Tap boundaries, hold, double tap, rapid distinct taps, drag off-target, add a second finger, release outside, interrupt, rotate and play again. Check intentional gestures too. |
| Complete loop | Launch directly and through the arcade. Play through results and restart in each applicable mode. Check [Home Screen](HOME-SCREEN.md) and fullscreen when supported. Smoke-test desktop controls. |
| Devices | Check iPhone Safari and Android Chrome with gesture navigation, including edge swipes, callouts, keyboard, safe areas and app switching. Record which checks used emulation and which used hardware. |

Run the affected game's tests. Add a repeatable touch regression for new
interactions and reproduced bugs. From the repository root, use two terminals
with Playwright and Chrome available for the shared suites.

```sh
# Terminal 1
./scripts/serve.sh 4174

# Terminal 2
node tools/rooms/mobile-input.cjs http://127.0.0.1:4174/
node tools/rooms/duel-mobile.cjs http://127.0.0.1:4174/
```

The first suite covers gesture examples in seven games. The second checks
four board games across phone and tablet layouts. Both use Chrome emulation
without a relay. Extend coverage for the game at hand. Use separate clients
on dev for [live room checks](../tools/rooms/README.md).

**Completion record** — List the game, modes, browsers, viewport sizes,
physical devices, tests, performance observations, fixes and remaining gaps.
Distinguish untested hardware from verified results. Fix known blockers to
completing a round before claiming readiness. When newly qualifying a game,
set `mobile_ready` in its `game.json` and run `./scripts/build-catalog.py`.
Review the generated changes and follow the [asset versioning rules](../CONTRIBUTING.md#cache-safe-releases).
