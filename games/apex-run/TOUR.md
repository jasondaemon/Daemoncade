# Apex Run 1.0.0

Open the game from the Racing category, or open the game directory directly. Choose a series and a course. Calendar rotates a course at UTC midnight and a second one each Monday. Those selections share personal bests with the corresponding tour courses. The garage unlocks cosmetics for clean finishes and achievements. All cars share one handling model.

## Driving

- W or up accelerates. A and D or left and right steer. S or down brakes. Release and press again at a stop to reverse.
- Space slides the rear wheels. In flight it damps rotation. R retries. Backspace recovers at a gate and invalidates the time. Escape opens settings. G cycles available ghosts. M mutes.
- On a phone rotate to landscape. Tap Fullscreen before starting or use the corner icon beside Settings during a run. Apex requests a landscape lock when supported. If fullscreen is unavailable, open the game from the Home Screen. Touch driving uses a fixed field of view and reserves two-finger gestures for the controls. Hold the arrows and gas with separate thumbs. Brake, drift and retry have independent buttons. Settings offers auto gas, tilt on supported devices, three cameras and gate recovery.
- On a standard gamepad use the stick or D-pad, right trigger or A for gas, left trigger or B to brake, X to drift, Y to restart, left bumper for recovery and Start for settings. Use touch or mouse for menus.
- Green strips accelerate, yellow adds grip, brown reduces it, ice blue is slippery and red cuts power. Grass slows you down.
- Practice runs sectors in order and never awards medals. A timed run must cross all gates in order without recovery or interruption. Retrying starts a fresh attempt.
- The pace car is a scripted physics run saved at 10 Hz. It is never eligible for personal records. From the game directory, regenerate a tour recording with `node benchmark.mjs tour-1 69` (substitute tour-1 through tour-21).

## Rival Cups

Seven three-race solo cups cover the full tour. Pick a cup and chase three non-contact cars with a rolling head start. Each follows a physics recording at a different pace. The favourite rotates every race. The gap shows your estimated time against the closest rival at your location. A positive gap means you are behind.

Clean finishes score 10, 6, 4 or 2 points. Total elapsed time breaks points ties. A recovery or interrupted run requires a retry to score. The cup list resumes your next race on this browser. Replaying an earlier race replaces that result and clears later rounds in the current attempt. Your best completed score remains. Three wins earn a perfect cup.

Win the overall standings of different cups to collect the three team cars. One title unlocks Lynx #17, three unlock Nova #35 and all seven unlock Bolt #82. Repeating a cup retains the title and only counts once. A perfect score is optional. The cars use the same handling as the Formula. Preview them in the garage and equip them after winning. Your cup records and rewards stay in this browser.

## Practice and controls

Choose a starting sector before selecting Sequential practice. R retries that sector from its recovery point. Cross the gate to move on. These attempts never enter the standings. Slide your thumb across the steering arrows without lifting. Sticks and tilt use a progressive response, triggers support partial pressure, and braking overrides auto gas. Tap drift to adjust your line or hold for a longer slide. Gears and the rev strip follow speed automatically.

## Full Tour

The 21 full routes have independent records and ghosts from the earlier layouts and the short Sprints. Start with Slipstream for two jumps, a loop and a wall ride. Helix climbs twice around the same tower. Night Shift puts two loops back to back. Overdrive combines five jumps, three loops and three unguarded bends.

Air rings replace selected ground gates. Line up before the ramp and steer in flight to send the center of the car through the opening. Cyan rings award a checkpoint. The gold checkered ring on Sidewinder, Crosswind and Night Shift stops the timer in flight. Missing a ring resets you before the ramp and makes a timed run ineligible for a record. After a successful pass, recovery starts on the landing deck.

From Sidewinder onward, look for red sections on the map and red and white curbs. Ease off before the rail ends and aim through the bend. Gold grip lanes can help you stay on the deck. A fall costs your clean run. Use Sequential practice to repeat the sector.

## Private rooms

Choose a car in the garage first. Host or join through the arcade, share the invite and approve guests. Choose one course or a cup of three consecutive courses with one, three or five minutes per race. Pick longer sessions for advanced courses. Drivers share the clock but may restart independently. Opponents appear as non-contact cars in their assigned colors. Cars fade at close range for visibility. The fastest clean finish per driver counts. Each finisher earns one point plus one per other driver tied or beaten. A DNF earns zero. Total points decide cups with the last race as tiebreaker. Guests choose Rematch before the host starts another match.

The host controls the clock and standings. The relay associates messages with seats. The host checks pose bounds, checkpoint order and elapsed time but cannot authenticate a client simulation. Use for friendly play only. Keep the host tab open. This version has no public ranking service.

## Verification

Run `node --test --test-concurrency=3 *.test.mjs` here. From the repository root run `node scripts/test-apex-tour.cjs http://127.0.0.1:4174/` against a local server. Live dev tests are explicit. Run `node tools/rooms/apex-run.cjs 8` for a full grid and `APEX_CUP=1 node tools/rooms/apex-run.cjs 2` for a cup.

Chrome on Apple Silicon was used for the desktop and touch emulation checks. The menu was measured at 320×568, 390×844, 430×932 and 768×1024 in both orientations. Driving, interrupted multi-touch, rotation, resume and retry used 844×390 and 390×844. Physical phone thermal performance, motion sensors, system gestures and real controller hardware remain unverified. Keep the mobile-ready flag off until hardware checks are complete.
