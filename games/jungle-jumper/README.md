# Jungle Jumper — Emerald Wilds

This solo alpha contains one complete trail. Expedition saves the most recent
flag and collected items locally. Arcade starts fresh with three lives and
110 seconds. Both modes finish beyond the flood at the second stone arch.
Three optional relics reward exploration. Follow the crystal path under
the canopy for the Tide relic.

Move with A/D or left/right. Hold Space to jump high and grab the vine.
Release on the right side of the swing. Use E beside the flower to grow
a bridge. Escape pauses. Touch uses the on-screen controls in landscape.
Standard gamepads can use the stick or D-pad, A, X and Start during play.

The fixed-step simulation lives in wilds.js. The scene uses the repository's
vendored Three.js, procedural models and synthesized sound. No external assets
or network services are required. WebGL 2 is required.

## Verification

From the repository root run `node --test games/jungle-jumper/wilds.test.mjs`.
Serve with `./scripts/serve.sh 4174`, then run
`node scripts/test-jungle-jumper.mjs` with Playwright and Chromium available.
The latter supports JUNGLE_URL, PLAYWRIGHT_MODULE and CHROME_PATH overrides.

Chrome emulation covered 320×568, 390×844, 430×932 and 768×1024 in both
orientations. The opening scene at 844×390 measured 16.4 ms median and
18.7 ms p95 across 125 animation intervals on the development machine.
Six menu returns retained a single canvas. Physical phone thermals, browser
edge gestures, installed mode and gamepad hardware remain unverified.
