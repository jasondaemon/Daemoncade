# Jungle Jumper · The Five Trails

Expedition unlocks each trail in sequence. Use the trail map to resume or
replay unlocked trails. Each trail has three relics, a best score and a star
for finishing without falling. Relics count across completions. Returning
all 15 earns the wearable Sun Crown. After the finale, the map suggests
missing relics first, then trails that still need a flawless clear.

Arcade starts at Emerald Wilds with three lives for all five trails. Score
and lives carry forward. Each trail gets a fresh 110 seconds. Collect all
three relics before leaving a trail for an extra life on the next one
(up to five). Running out of time or lives ends the run. Arcade has its
own best score and leaves Expedition saves alone.

Choose Timed practice on the trail map for a single unlocked trail with
three lives and 110 seconds. Practice tracks a separate best per trail.

| Trail | Traversal |
| --- | --- |
| Emerald Wilds | Catch the vine and look below the canopy for the crystal path. |
| Sunken Gardens | Run across a blue lily without jumping. |
| Echo Grotto | Jump before the amber shelves crumble. |
| Cloudspire | Hold Jump from a windy edge to spread the glider. |
| Ember Vault | Combine the earlier techniques to outrun the lava. |

Move with A/D or the arrow keys. Hold Space to leap and grab the vine.
Release near the far bank. At a pink flower, tap or click **Action** to grow
the bridge. E, X and Down also work. Escape pauses. Touch uses landscape.
Standard gamepads use the stick or D-pad, A, X and Start during play.

The fixed-step simulation in wilds.js shares trail data with forest.js.
Graphics use the repository's Three.js and require WebGL 2. Progress is
stored locally in emerald2.journal. Existing preview checkpoints migrate
when the first expedition journal is saved.

## Verification

From the repository root run `node --test games/jungle-jumper/*.test.mjs`.
Serve with `./scripts/serve.sh 4174`, then run
`node scripts/test-jungle-jumper.mjs` with Playwright and Chromium available.
The latter supports JUNGLE_URL, PLAYWRIGHT_MODULE and CHROME_PATH overrides.

The Chrome suite covers four phone and tablet sizes in both orientations,
a touch-only bridge crossing, interruption, retry, desktop respawns, a
controlled-clock five-trail expedition and reloading the completed journal.
Physical phone thermals, edge gestures, installed mode and gamepad hardware
remain unverified.
