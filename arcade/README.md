# Daemoncade launcher

The repo-root `index.html`, `arcade.css`, and `arcade.js` form the standalone
launcher. It runs directly under both `/Daemoncade/` on LAN and `/` on the public
arcade; game URLs and assets stay relative to that base. No build step, frontend
framework, CDN, telemetry, game iframe, or game simulation runs in the menu.

The featured stage is cover artwork, not a claim of live gameplay. Covers reuse
the project artwork and catalog icons. Selection does not launch a game; Play
does. Only real supported play actions appear. Public matchmaking/private-room
controls remain the separate Colyseus integration task.

## Navigation and saved preferences

- Alpha and beta games are hidden by default. Independent footer checkboxes
  persist explicit opt-ins and apply to the stage, shelf, search, favorites and
  recent games. Hidden favorites/history remain saved.
- Multiplayer sits alongside Discover, Favorites and Recent in the main navigation.
  It selects an exclusive collection view; switching views clears it. Real online games declare
  `multiplayer: { "online": true }` in the catalog; local two-player games do not
  count. Meddle is temporarily included as a clearly labeled multiplayer test
  listing, with an explicit notice that online play is not connected. Enable
  beta games to see it. This fixture does not alter or enable the game itself.

- Select a shelf tile to update the stage. Arrows wrap through the filtered list.
- Keyboard: Left/Right browse, Enter on the shelf plays, F toggles favorite,
  slash opens search. Native buttons/links retain their normal Tab/Enter behavior.
- Touch: native horizontal shelf scrolling, select then Play; no drag gesture
  captures the rest of the page. Search and settings are native modal dialogs.
- Standard gamepad: D-pad or left stick browse, A plays, Y favorites, B closes
  dialogs or returns to the full collection. Polling stops when hidden/unplugged.
- Optional procedural interface sounds are quiet and off by default. They are
  suspended on pagehide/backgrounding and never start a game's soundtrack.
- Favorites, last selection, sound preference, and the last12 actual launcher
  launches live only in `daemoncade.launcher.v1` localStorage. No game-save keys
  are read or changed. Recent does not pretend to know in-game progress.
- Unavailable storage falls back to in-memory preferences. Corrupt/unknown
  launcher data is validated against the current catalog. Empty collections have
  an explicit route back to all games.

Genre filters, search and saved lists are derived from `catalog.json`. No fake
online counts, ratings, achievements, or join buttons. The catalog is checked
for safe local slugs/icon paths before it becomes a launch target. UI metadata
is rendered through textContent, not HTML interpolation.

## Verification

`node --test arcade/model.test.mjs` checks catalog path safety, corrupt saves,
favorites, history ordering/limits, search/filter composition and carousel bounds.
Browser qualification uses the real LAN deployment; no loopback server is needed.
Check desktop and narrow mobile layout, long titles, favorites/reload, search,
keyboard launch/back/recent, sound/background behavior and empty/error states.
Reduced motion disables artwork/hover transitions. Physical controller behavior
needs a real controller test; do not report desktop emulation as hardware testing.

Root assets and the module import have matching `launcher-3` cache versions.
Bump all changed frontend/module asset versions for a production update. The
frontend can be promoted independently of game changes; do not merge a complete
shared dev history into main just to release the launcher.
