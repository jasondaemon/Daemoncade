# Jungle Jumper · The Lost Kingdom

Recover the five pieces of a sun idol, then cross the hidden sixth region
to restore daylight. Each of the first five regions has four trails. Every
fourth trail ends with a guardian escape. The final trail combines all five
regions' techniques.

## Trail progression

The 106 Adventure gates range from three to seven crossings. Each trail
introduces a new sequence. Later gates mix earlier techniques and change
the rhythm. On the railway, for example, the early duck, jump, duck
sequence reverses to jump, duck, jump. Amber stone breaks sooner, slide
windows shorten and guardians gain speed deeper in the kingdom.

Dive beneath the turquoise arrows at river sluices. At a piston, wait
close to the lamp and run when it turns green. Amber signals that the
gate is about to close.

Saves from the previous layout finish their current gate on the old route.
Beyond that arch the new routes take over. Restarting a trail uses the new
layout from the beginning.

## Choose a run

- **Adventure** saves at flags and arches and allows unlimited retries.
  Follow the gold, jump before gaps and cross each arch to advance.
  There is one seal per section, 106 in all. Camp tracks best scores,
  flawless clears and seals across visits. Finish the trail to bank them.
- **Arcade** remixes five increasingly long routes. Start with three lives.
  Each route has its own 110-second clock. Reaching the next route with
  the seal earns one extra life, capped at five.
- **Challenges → Daily Expedition** offers two seeded routes per UTC date.
  Both share 160 seconds and three lives. Retry to beat your local record.
- **Challenges → Treasure Rush** gives 60 seconds, unlimited falls and
  randomized terrain. Keep collecting through the arches.
- **Classic** retains the original Expedition journal, five-trail Arcade,
  practice scores and Sun Crown. Its progress is independent of Adventure.

All modes are solo. Scores and unlocks are local to the current browser.
There is no shared leaderboard or room service.

## Field guide

Use Left/Right or A/D, Space to jump, X to shoot, C to slide or dive,
and E to interact. Gamepad A jumps, X shoots, B slides and Y interacts.
Touch controls and the gamepad use the same commands. Hold Jump for
distance. Release on the upswing and hold again for the next vine.
Use Action at flowers and levers. Slide under spikes and birds.
Face the danger and tap Slide once. Momentum carries you through the
opening. Jump to cancel before reaching the spikes or after clearing them.
Hold Up or Down (W/S, D-pad, stick or ▲/▼) to catch a ladder even in
midair. Release to hang or jump away from any rung. Follow the gold
arrow at the top. A left arrow means jump back to the higher ladder.
Wait for the moving deck to approach, jump on, then stop running.
Ride it right and leap to the other side. Amber landings crumble quickly.
The river charm lets you swim automatically. Dive with C or the Dive button and jump
to surface. Ride the blue lily without jumping, run across amber stone
before it breaks and leap over the red barriers on a cart.

Camp → Gear shows unlocked gear and outfits. Gloves help with short
landings, boots allow a second jump at striped walls, the mantle glides
on wind and the grapple connects to gold rings. Return with new gear
to find 500-point chests. Camp → Gear → Artifacts shows the idol.

## Optional challenges in Emerald Wilds

Shoot fires forward and aims at the nearest target ahead if present. Three gold replace
one shot, up to five. The cyan guard blocks one contact hit. A purple
feather gives a second Jump in midair until the next arch. Press Jump again
near the apex. Bounce on beetles to gain height without spending a shot.

Boars lower their heads before charging. Jump as they approach and keep
moving. If you linger, they can turn and charge again. Climb to a higher
ledge to lose them. Beetles and monkeys give chase at close range.

Each of the first three Adventure trails offers a task in each of its five
sections. Complete three distinct sections of a task and finish the trail
to earn a permanent Adventure benefit. Camp tracks credit across clears.

| Trail | Task | Reward |
| --- | --- | --- |
| The sleeping face | Throw at cages to free macaws | Start each trail shielded |
| Under the falls | Reach the five sky rings | Keep the double jump |
| Treetop thieves | Hit crowned monkeys after the slide | Start with five shots |

## Classic · The Five Trails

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
the bridge. E also works. Escape pauses. Touch uses landscape.
Standard gamepads use the stick or D-pad, A, B, X, Y and Start during play.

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

The Kingdom tests also traverse the campaign from each checkpoint, restore
the save between gates and verify all seals. The browser suite checks
Slide and Dive using touch input. Long playthroughs use an instrumented
30 Hz clock and automated controls, rendering at gates and result screens
to limit the cost of software WebGL. This is a reachability check. Use
hardware playtesting to judge pacing and difficulty.

## World music and weather

Each world has a 64-bar original score synthesized in the browser. Gates
and retries in the same world keep the phrase moving. Escapes add drums
and speed up the current tune. The sound toggle controls music and effects.

| World | Theme | Lead | BPM |
| --- | --- | --- | --- |
| Emerald Wilds | Mango Relay | Wooden mallets | 116 |
| Sunken Gardens | Lotus Ferry | Reed | 98 |
| Echo Grotto | Understone | Echoing bells | 104 |
| Cloudspire | Kites Aloft | Pipe | 124 |
| Ember Vault | Furnace Feet | Brass | 132 |
| Lost Kingdom | Daybreak Parade | Chimes | 120 |

Rain and embers are cosmetic. Reduced motion hides both. Weather uses
three depth layers and shares a buffer per layer, including splashes.
