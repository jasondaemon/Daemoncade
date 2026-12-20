# Standalone arcade hosting

The same Daemoncade repo now serves the standalone arcade at
**https://arcade.jasondaemon.net/**. Keep the arcade frontend in this repo,
alongside the shared catalog and `/games/` directories.

- `index.html`, `arcade.js`, `arcade.css`: current arcade frontend. Replace or
  extend these for the solo/create-room/join-room experience.
- `catalog.json`: shared game catalog; regenerate it using the existing catalog
  builder when game metadata changes.
- `games/<slug>/`: game pages/assets. Use relative or same-origin paths.
- Future multiplayer endpoint: current origin plus `/ws`. The public endpoint
  remains disabled pending separate relay activation; the working LAN Colyseus
  SDK base is `https://dev.jasondaemon.net/ws`.

## Git workflow

Develop on a `codex/` feature branch and integrate into `codex/dev` for LAN testing
at https://dev.jasondaemon.net/Daemoncade/. That publisher checks every minute.
After owner approval, promote only the intended reviewed changes to `main`.
The new public arcade publisher checks main every five minutes, validates root
files/catalog, stages a complete snapshot and atomically activates it. No editing
or pushing from a live web container. Developers pull and push this existing Git
repository normally; the server consumes committed snapshots with read-only content.

The existing https://www.jasondaemon.net/games/ publisher also follows main, but
keeps its existing flattened game layout. Root frontend changes do not change
that website's Games-page shell. Avoid merging unrelated shared-dev experiments
into main as part of a frontend release.

Published commit: https://arcade.jasondaemon.net/_arcade-build.json.
Root frontend/catalog files are served no-store. Bump the menu's CSS/JS version
query when changing them; preserve game asset versioning because Cloudflare may
cache other asset types under the existing zone policy. Browser saves are scoped
to the new origin and do not automatically migrate from the old website.

Infrastructure, TLS renewal, rollout/rollback and smoke tests are in the private
k8s-platform repo under `apps/arcade-web/`. Public game implementation files
remain here. Individual game multiplayer and the lobby UI are separate integration
work; the hosting change does not add those controls by itself.
