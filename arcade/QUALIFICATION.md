# Launcher dev qualification

Reviewed on the real `dev.jasondaemon.net/Daemoncade/` deployment. Production
remains unchanged; this is a frontend candidate for owner review.

- Six Node model tests pass: local-path safety/duplicates, corrupt and stale
  launcher state, favorites, real launch history/limits, filtering/search and
  carousel wrapping. No game-save storage is read or modified.
- Native browser verified: select updates artwork/title/action; keyboard Right
  browses; search finds Connect Four; Enter launches the correct game; browser
  Back returns to the launcher; Recent contains the actual launched game.
- Favorite added, Favorites view filtered to it, full reload retained it,
  unfavorite produced the intentional empty state, Explore restored all games.
- Adventure filter selected the long title The Names We Own; its full control
  block remained inside the stage. All/genre counts reflect the catalog.
- Settings opens/closes as a native modal; Escape restores browsing. Interface
  sound switch toggles, then was restored off. No automatic music or video.
- Desktop1280×720 and phone-sized390×844 layouts visually inspected. Phone width
  remained390px with no horizontal page overflow. Selection was verified to keep
  document scrollY0 before/after while moving only the shelf. Main play and
  favorite controls stay visible; the phone page can scroll naturally.
- Read-only DOM inspection checked stage/copy bounds. Browser error/warning logs
  were empty in the tested launcher flows. Root CSS/JS/model responses were
  compared with source hashes after deployment.
- Reduced-motion styles remove artwork and hover transitions. No game renderer,
  WebGL context, or background game soundtrack runs in the launcher.

Limits: phone checks use viewport emulation, not a physical iPhone/Android test.
Standard gamepad handling is implemented but has not been tested with physical
controller hardware. No claim of public multiplayer integration: that remains
the Colyseus/game SDK task, and the public relay is still disabled.

Promote only the isolated launcher release branch, not the shared dev history.
The launcher-owned copy of Meddle artwork permits promotion independently of
the game's current dev changes. Catalog and game implementation files are not
part of this release change.
